/**
 * Browser-Client für den Echtzeit-Sprachmodus über Google Gemini Live.
 *
 * - Holt ein kurzlebiges Token von /api/voice-token (der API-Key bleibt auf
 *   dem Server; Modell, System-Prompt und Sicherheitsregeln sind im Token
 *   festgeschrieben).
 * - Mikrofon → 16-kHz-PCM16 → Live-Session; Antwort-Audio (24 kHz PCM16)
 *   wird lückenlos abgespielt; bei Unterbrechung (Barge-in) sofort gestoppt.
 * - Das Wissens-Tool "wissen_suchen" wird über /api/voice-knowledge bedient.
 */

import { getLocale, localize, type Locale } from "@/lib/locale";

type LiveSession = {
  sendRealtimeInput: (
    p: { audio: { data: string; mimeType: string } } | { audioStreamEnd: true },
  ) => void;
  sendToolResponse: (p: {
    functionResponses: { id?: string; name?: string; response: Record<string, unknown> }[];
  }) => void;
  sendClientContent: (p: {
    turns: { role: string; parts: { text: string }[] }[];
    turnComplete: boolean;
  }) => void;
  close: () => void;
};

export type LiveStatus = "connecting" | "listening" | "speaking" | "closed";

export type LiveCallbacks = {
  onStatus?: (s: LiveStatus) => void;
  onUserText?: (t: string) => void;
  onModelText?: (t: string) => void;
  onError?: (msg: string) => void;
};

const IN_RATE = 16_000;
const OUT_RATE = 24_000;

/** SDK vorladen, sobald der Sprachdialog aufgeht — spart Wartezeit beim Start. */
export function prefetchGeminiLiveSdk() {
  void import("@google/genai");
}

function bytesToB64(bytes: Uint8Array): string {
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

function b64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** Float32 (beliebige Rate) → PCM16 mit 16 kHz (einfaches Mittelwert-Downsampling). */
function toPcm16(input: Float32Array, inRate: number): Uint8Array {
  const ratio = inRate / IN_RATE;
  const outLen = Math.floor(input.length / ratio);
  const out = new Int16Array(outLen);
  for (let i = 0; i < outLen; i++) {
    const start = Math.floor(i * ratio);
    const end = Math.min(input.length, Math.floor((i + 1) * ratio));
    let sum = 0;
    for (let j = start; j < end; j++) sum += input[j];
    const v = Math.max(-1, Math.min(1, sum / Math.max(1, end - start)));
    out[i] = v < 0 ? v * 0x8000 : v * 0x7fff;
  }
  return new Uint8Array(out.buffer);
}

export class GeminiLiveVoice {
  private session: LiveSession | null = null;
  private micStream: MediaStream | null = null;
  private inCtx: AudioContext | null = null;
  private processor: ScriptProcessorNode | null = null;
  private outCtx: AudioContext | null = null;
  private playHead = 0;
  private sources = new Set<AudioBufferSourceNode>();
  private closed = false;
  private micMuted = false;
  private userBuf = "";
  /** Watchdog: Person hat gesprochen, aber keine Antwort kommt → Verbindung gilt als tot. */
  private awaitingSince = 0;
  private watchdog: number | null = null;
  private modelBuf = "";
  model = "";

  constructor(
    private readonly cb: LiveCallbacks = {},
    private readonly language: Locale = getLocale(),
  ) {}

  /** Mutes input only; the session and response playback stay active. */
  setMicMuted(muted: boolean) {
    const changed = this.micMuted !== muted;
    this.micMuted = muted;
    this.micStream?.getAudioTracks().forEach((track) => {
      track.enabled = !muted;
    });
    if (changed && muted && this.session && !this.closed) {
      try {
        // Flush the current input turn without closing the live session.
        this.session.sendRealtimeInput({ audioStreamEnd: true });
      } catch {
        /* connection already closed */
      }
    }
  }

  /** Verbindet mit Modell `attempt` der Kette; wirft bei Fehlschlag. */
  async connect(stream: MediaStream, attempt = 0): Promise<void> {
    this.cb.onStatus?.("connecting");
    const tokenReq = fetch("/api/voice-token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ attempt, language: this.language }),
    });
    const sdkReq = import("@google/genai");
    const [res, sdk] = await Promise.all([tokenReq, sdkReq]);
    if (!res.ok) throw Object.assign(new Error("token"), { status: res.status });
    const { token, model } = (await res.json()) as { token: string; model: string };
    this.model = model;

    const { GoogleGenAI, Modality } = sdk;
    const ai = new GoogleGenAI({ apiKey: token, httpOptions: { apiVersion: "v1alpha" } });

    // AudioContexts im Klick-Kontext anlegen (Autoplay-Regeln).
    const Ctx: typeof AudioContext =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.outCtx = new Ctx({ sampleRate: OUT_RATE });
    await this.outCtx.resume().catch(() => {});

    let setupDone: (ok: boolean, why?: string) => void = () => {};
    const ready = new Promise<void>((resolve, reject) => {
      setupDone = (ok, why) => (ok ? resolve() : reject(new Error(why || "setup failed")));
    });
    const timer = setTimeout(() => setupDone(false, "timeout"), 10_000);

    this.session = (await ai.live.connect({
      model,
      config: { responseModalities: [Modality.AUDIO] },
      callbacks: {
        onopen: () => {},
        onmessage: (m: unknown) => this.onMessage(m, () => setupDone(true)),
        onerror: (e: { message?: string }) => {
          setupDone(false, e?.message);
          if (!this.closed)
            this.cb.onError?.(
              localize(
                "Verbindung zur Sprach-KI unterbrochen.",
                "Connection to the voice assistant was interrupted.",
                this.language,
              ),
            );
        },
        onclose: (e: { code?: number; reason?: string }) => {
          setupDone(false, `close ${e?.code ?? ""} ${e?.reason ?? ""}`);
          if (!this.closed) {
            this.closed = true;
            this.cb.onStatus?.("closed");
            if (e?.code && e.code !== 1000) {
              this.cb.onError?.(
                /quota|limit|exhaust/i.test(e.reason ?? "")
                  ? localize(
                      "Das kostenlose Sprach-Kontingent ist gerade erschöpft.",
                      "The free voice quota is currently exhausted.",
                      this.language,
                    )
                  : localize(
                      "Die Sprachverbindung wurde beendet.",
                      "The voice connection has ended.",
                      this.language,
                    ),
              );
            }
          }
        },
      },
    })) as unknown as LiveSession;

    try {
      await ready;
    } finally {
      clearTimeout(timer);
    }
    this.startMic(stream);
    this.watchdog = window.setInterval(() => {
      if (this.closed || !this.awaitingSince) return;
      if (Date.now() - this.awaitingSince > 15_000) this.drop();
    }, 2000);
    this.cb.onStatus?.("listening");
  }

  /** Verbindung als abgebrochen behandeln (Client fällt automatisch zurück). */
  private drop() {
    if (this.closed) return;
    this.closed = true;
    try {
      this.session?.close();
    } catch {
      /* ignore */
    }
    this.cb.onStatus?.("closed");
  }

  private startMic(stream: MediaStream) {
    const Ctx: typeof AudioContext =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.micStream = stream;
    this.setMicMuted(this.micMuted);
    this.inCtx = new Ctx();
    const src = this.inCtx.createMediaStreamSource(stream);
    // ScriptProcessor: funktioniert überall und braucht keine Worklet-Datei.
    this.processor = this.inCtx.createScriptProcessor(4096, 1, 1);
    const rate = this.inCtx.sampleRate;
    this.processor.onaudioprocess = (ev) => {
      if (this.closed || this.micMuted || !this.session) return;
      const pcm = toPcm16(ev.inputBuffer.getChannelData(0), rate);
      try {
        this.session.sendRealtimeInput({
          audio: { data: bytesToB64(pcm), mimeType: `audio/pcm;rate=${IN_RATE}` },
        });
      } catch {
        /* Verbindung zu */
      }
    };
    const mute = this.inCtx.createGain();
    mute.gain.value = 0;
    src.connect(this.processor);
    this.processor.connect(mute);
    mute.connect(this.inCtx.destination);
  }

  private onMessage(raw: unknown, onSetup: () => void) {
    const m = raw as {
      setupComplete?: unknown;
      toolCall?: { functionCalls?: { id?: string; name?: string; args?: { frage?: string } }[] };
      serverContent?: {
        modelTurn?: { parts?: { inlineData?: { data?: string } }[] };
        interrupted?: boolean;
        turnComplete?: boolean;
        inputTranscription?: { text?: string };
        outputTranscription?: { text?: string };
      };
    };
    if (m.setupComplete) onSetup();
    if (m.toolCall?.functionCalls?.length) {
      this.awaitingSince = 0;
      void this.handleTools(m.toolCall.functionCalls);
    }
    const sc = m.serverContent;
    if (!sc) return;
    if (sc.modelTurn || sc.outputTranscription || sc.turnComplete || sc.interrupted) {
      this.awaitingSince = 0;
    } else if (sc.inputTranscription?.text) {
      this.awaitingSince = Date.now();
    }
    if (sc.interrupted) this.stopPlayback();
    for (const p of sc.modelTurn?.parts ?? []) {
      if (p.inlineData?.data) this.play(b64ToBytes(p.inlineData.data));
    }
    if (sc.inputTranscription?.text) {
      this.userBuf += sc.inputTranscription.text;
      this.cb.onUserText?.(this.userBuf.trim());
    }
    if (sc.outputTranscription?.text) {
      this.modelBuf += sc.outputTranscription.text;
      this.cb.onModelText?.(this.modelBuf.trim());
    }
    if (sc.turnComplete) {
      this.userBuf = "";
      this.modelBuf = "";
    }
  }

  private async handleTools(calls: { id?: string; name?: string; args?: { frage?: string } }[]) {
    const functionResponses = await Promise.all(
      calls.map(async (fc) => {
        let ergebnis = "";
        try {
          const r = await fetch("/api/voice-knowledge", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ q: String(fc.args?.frage ?? ""), language: this.language }),
          });
          ergebnis = r.ok ? (((await r.json()) as { ergebnis?: string }).ergebnis ?? "") : "";
        } catch {
          /* ignore */
        }
        return {
          id: fc.id,
          name: fc.name,
          response: {
            ergebnis:
              ergebnis ||
              localize("Keine Daten verfügbar.", "No information available.", this.language),
          },
        };
      }),
    );
    try {
      this.session?.sendToolResponse({ functionResponses });
    } catch {
      /* ignore */
    }
  }

  private play(pcm: Uint8Array) {
    const ctx = this.outCtx;
    if (!ctx || this.closed) return;
    const samples = new Int16Array(pcm.buffer, pcm.byteOffset, Math.floor(pcm.byteLength / 2));
    const buf = ctx.createBuffer(1, samples.length, OUT_RATE);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < samples.length; i++) ch[i] = samples[i] / 0x8000;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(ctx.destination);
    const start = Math.max(ctx.currentTime + 0.02, this.playHead);
    src.start(start);
    this.playHead = start + buf.duration;
    this.sources.add(src);
    this.cb.onStatus?.("speaking");
    src.onended = () => {
      this.sources.delete(src);
      if (this.sources.size === 0 && !this.closed) this.cb.onStatus?.("listening");
    };
  }

  private stopPlayback() {
    for (const s of this.sources) {
      try {
        s.stop();
      } catch {
        /* ignore */
      }
    }
    this.sources.clear();
    this.playHead = 0;
    if (!this.closed) this.cb.onStatus?.("listening");
  }

  /** Beendet die Session. `releaseMic = false` lässt den Mikrofon-Stream offen (Fallback). */
  close(releaseMic = true) {
    this.closed = true;
    if (this.watchdog) window.clearInterval(this.watchdog);
    this.watchdog = null;
    this.stopPlayback();
    try {
      this.session?.close();
    } catch {
      /* ignore */
    }
    this.session = null;
    try {
      this.processor?.disconnect();
    } catch {
      /* ignore */
    }
    if (releaseMic) this.micStream?.getTracks().forEach((t) => t.stop());
    void this.inCtx?.close().catch(() => {});
    void this.outCtx?.close().catch(() => {});
    this.inCtx = this.outCtx = null;
    this.cb.onStatus?.("closed");
  }
}
