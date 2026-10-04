import { useCallback, useEffect, useRef, useState } from "react";
import { Mic, MicOff, PhoneOff, Loader2, AlertCircle, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SpeechQueue, SentenceSplitter, speakable } from "@/lib/voiceSpeech";
import type { GeminiLiveVoice, LiveStatus } from "@/lib/geminiLiveClient";
import { localize, useLocale, type Locale } from "@/lib/locale";

interface VoiceModeProps {
  open: boolean;
  onClose: () => void;
}

/**
 * live    = Echtzeit-Gespräch über Google Gemini Live (kostenlos)
 * ptt     = Push-to-Talk: Aufnahme → /api/stt (Groq Whisper) → Marleen → /api/tts
 * browser = Browser-Spracherkennung (Web Speech API) → Marleen → /api/tts
 */
type VoiceEngine = "live" | "ptt" | "browser";
type Phase = "idle" | "listening" | "thinking" | "speaking";

type ChatMsg = { role: "user" | "assistant"; parts: { type: "text"; text: string }[] };

/**
 * Streamt /api/chat und meldet jeden fertigen Satz sofort zurück,
 * damit die Sprachausgabe parallel zur Generierung startet.
 */
async function streamChatReply(
  history: ChatMsg[],
  signal: AbortSignal,
  onSentence: (sentence: string) => void,
  language: Locale,
): Promise<string> {
  const res = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages: history.slice(-12), voice: true, language }),
    signal,
  });
  if (!res.ok || !res.body)
    throw new Error(
      localize(
        "Marleen ist gerade nicht erreichbar.",
        "Marleen is currently unavailable.",
        language,
      ),
    );

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  const splitter = new SentenceSplitter();
  let buffer = "";
  let full = "";
  // Erster Satz sofort (geringe Latenz), danach Sätze bündeln: weniger
  // TTS-Anfragen schonen das kostenlose Gemini-Limit.
  let sentCount = 0;
  let pending = "";
  const emit = (clean: string) => {
    if (sentCount === 0) {
      sentCount++;
      onSentence(clean);
      return;
    }
    pending = pending ? `${pending} ${clean}` : clean;
    if (pending.length >= 240) {
      sentCount++;
      onSentence(pending);
      pending = "";
    }
  };

  const handleLine = (line: string) => {
    const trimmed = line.trim();
    if (!trimmed.startsWith("data:")) return;
    const payload = trimmed.slice(5).trim();
    if (!payload || payload === "[DONE]") return;
    try {
      const evt = JSON.parse(payload) as { type?: string; delta?: string };
      if (evt.type === "text-delta" && typeof evt.delta === "string") {
        full += evt.delta;
        for (const sentence of splitter.feed(evt.delta)) {
          const clean = speakable(sentence);
          if (clean) emit(clean);
        }
      }
    } catch {
      /* unvollständige Zeile ignorieren */
    }
  };

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) handleLine(line);
  }
  handleLine(buffer);

  const rest = splitter.flush();
  if (rest) {
    const clean = speakable(rest);
    if (clean) emit(clean);
  }
  if (pending) onSentence(pending);

  const cleanFull = speakable(full);
  if (!cleanFull)
    throw new Error(localize("Keine Antwort erhalten.", "No response received.", language));
  return cleanFull;
}

export function VoiceMode({ open, onClose }: VoiceModeProps) {
  if (!open) return null;
  return <VoiceModeDialog onClose={onClose} />;
}

function pickRecorderMime(): string {
  const MR = (window as unknown as { MediaRecorder?: typeof MediaRecorder }).MediaRecorder;
  if (!MR) return "";
  for (const t of ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"]) {
    try {
      if (MR.isTypeSupported(t)) return t;
    } catch {
      /* ignore */
    }
  }
  return "";
}

function VoiceModeDialog({ onClose }: Pick<VoiceModeProps, "onClose">) {
  const language = useLocale();
  const tr = useCallback((de: string, en: string) => localize(de, en, language), [language]);
  const [error, setError] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [engine, setEngine] = useState<VoiceEngine | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [lastHeard, setLastHeard] = useState<string | null>(null);

  const [micMuted, setMicMuted] = useState(false);
  const micMutedRef = useRef(false);
  const [recording, setRecording] = useState(false);
  const [lastReply, setLastReply] = useState<string | null>(null);

  // --- Echtzeit (Gemini Live) ---
  const liveRef = useRef<GeminiLiveVoice | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  // --- Push-to-Talk ---
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  // --- Freihändige Spracherkennung (Pegel-Erkennung → Whisper) ---
  const vadRef = useRef<{ ctx: AudioContext; timer: number } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // --- Browser-Engine (Refs, damit Recognition-Callbacks aktuell bleiben) ---
  const recogRef = useRef<any>(null);
  const activeRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const historyRef = useRef<ChatMsg[]>([]);
  const queueRef = useRef<SpeechQueue | null>(null);
  const busyRef = useRef(false);
  const phaseRef = useRef<Phase>("idle");
  phaseRef.current = phase;
  /** Wörter, die Marleen selbst gerade sagt → Echo-Erkennung. */
  const spokenWordsRef = useRef<Set<string>>(new Set());
  /** Zeitpunkt, an dem die Sprachausgabe endete (Nachhall-Fenster). */
  const speechEndedAtRef = useRef(0);
  /** Bereits generierter Antworttext, damit nichts verloren geht. */
  const partialReplyRef = useRef("");

  const normalizeWords = (text: string) =>
    text
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, " ")
      .split(/\s+/)
      .filter((w) => w.length > 3);

  /** Ist der Transkript-Text sehr wahrscheinlich Marleens eigene Stimme? */
  const looksLikeEcho = useCallback((text: string) => {
    const words = normalizeWords(text);
    if (words.length === 0) return true;
    const known = spokenWordsRef.current;
    if (known.size === 0) return false;
    const hits = words.filter((w) => known.has(w)).length;
    return hits / words.length >= 0.5;
  }, []);

  const stopSpeaking = useCallback(() => {
    queueRef.current?.stop();
    queueRef.current = null;
    speechEndedAtRef.current = Date.now();
  }, []);

  const stopBrowser = useCallback(() => {
    activeRef.current = false;
    busyRef.current = false;
    abortRef.current?.abort();
    stopSpeaking();
    try {
      recogRef.current?.stop();
    } catch {
      /* ignore */
    }
    recogRef.current = null;
    setPhase("idle");
  }, [stopSpeaking]);

  /** Eine Nutzeräußerung verarbeiten: streamen + satzweise sprechen. */
  const handleUtterance = useCallback(
    async (text: string) => {
      if (!activeRef.current || micMutedRef.current || busyRef.current) return;
      busyRef.current = true;
      setLastHeard(text);
      setPhase("thinking");
      historyRef.current.push({ role: "user", parts: [{ type: "text", text }] });
      spokenWordsRef.current = new Set();
      partialReplyRef.current = "";

      const queue = new SpeechQueue((speaking) => {
        if (!activeRef.current) return;
        if (!speaking) speechEndedAtRef.current = Date.now();
        setPhase(speaking ? "speaking" : "listening");
      }, language);
      queueRef.current = queue;

      try {
        abortRef.current = new AbortController();
        const reply = await streamChatReply(
          historyRef.current,
          abortRef.current.signal,
          (sentence) => {
            partialReplyRef.current += (partialReplyRef.current ? " " : "") + sentence;
            for (const w of normalizeWords(sentence)) spokenWordsRef.current.add(w);
            queue.push(sentence);
          },
          language,
        );
        historyRef.current.push({ role: "assistant", parts: [{ type: "text", text: reply }] });
        setLastReply(reply);
        await queue.waitUntilDone();
      } catch (e: any) {
        if (e?.name === "AbortError") {
          // Nutzer hat unterbrochen: bereits Gesagtes im Verlauf behalten.
          const partial = partialReplyRef.current.trim();
          if (partial) {
            historyRef.current.push({
              role: "assistant",
              parts: [{ type: "text", text: partial }],
            });
          }
        } else if (activeRef.current) {
          setError(e?.message || "Antwort fehlgeschlagen");
        }
      } finally {
        busyRef.current = false;
        if (queueRef.current === queue) queueRef.current = null;
        speechEndedAtRef.current = Date.now();
        if (activeRef.current) setPhase("listening");
      }
    },
    [language],
  );

  const startListening = useCallback(() => {
    if (!activeRef.current || micMutedRef.current) return;
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) {
      setError(
        tr(
          "Spracherkennung wird von diesem Browser nicht unterstützt.",
          "Speech recognition is not supported by this browser.",
        ),
      );
      stopBrowser();
      return;
    }
    const recog = new SR();
    recog.lang = language === "en" ? "en-US" : "de-DE";
    // Dauerlauf + Zwischenergebnisse: erlaubt Barge-in und spart Neustart-Zeit.
    recog.interimResults = true;
    recog.continuous = true;
    recogRef.current = recog;

    recog.onresult = (event: any) => {
      if (!activeRef.current || micMutedRef.current) return;
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const transcript = (result[0]?.transcript ?? "").trim();
        if (!transcript) continue;

        if (phaseRef.current === "speaking") {
          // Nur klare, eigenständige Äußerungen gelten als Unterbrechung —
          // Marleens eigene Stimme aus dem Lautsprecher wird ignoriert.
          if (!result.isFinal) continue;
          if (transcript.length < 8) continue;
          if (looksLikeEcho(transcript)) continue;
          stopSpeaking();
          abortRef.current?.abort();
          busyRef.current = false;
          setPhase("listening");
          void handleUtterance(transcript);
          continue;
        }

        if (!result.isFinal) continue;
        // Nachhall-Fenster direkt nach der Sprachausgabe: Echo verwerfen.
        const sinceSpeech = Date.now() - speechEndedAtRef.current;
        if (sinceSpeech < 1200 && looksLikeEcho(transcript)) continue;
        void handleUtterance(transcript);
      }
    };

    recog.onerror = (event: any) => {
      if (!activeRef.current) return;
      if (event?.error === "not-allowed" || event?.error === "service-not-allowed") {
        setError(
          tr(
            "Mikrofon-Zugriff verweigert. Bitte im Browser erlauben.",
            "Microphone access was denied. Please allow it in your browser.",
          ),
        );
        stopBrowser();
      }
      // "no-speech"/"aborted" → onend startet neu
    };

    recog.onend = () => {
      if (activeRef.current && !micMutedRef.current && recogRef.current === recog) {
        try {
          recog.start();
        } catch {
          /* already started */
        }
      }
    };

    setPhase("listening");
    try {
      recog.start();
    } catch {
      /* ignore */
    }
  }, [handleUtterance, language, looksLikeEcho, stopBrowser, stopSpeaking, tr]);

  const startBrowser = useCallback(() => {
    activeRef.current = true;
    historyRef.current = [];
    setEngine("browser");
    setError(null);
    startListening();
  }, [startListening]);

  const releaseStream = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  const stopLive = useCallback(() => {
    liveRef.current?.close();
    liveRef.current = null;
  }, []);

  /** Aufnahme an /api/stt (Groq Whisper, Fallback Gemini) → Marleen antwortet. */
  const sendRecording = useCallback(
    async (blob: Blob) => {
      if (!activeRef.current || micMutedRef.current) return;
      if (blob.size < 1200) {
        setPhase("listening");
        return;
      }
      setPhase("thinking");
      try {
        const res = await fetch(`/api/stt?language=${language}`, {
          method: "POST",
          headers: {
            "Content-Type": (blob.type || "audio/webm").split(";")[0],
            "X-RaveSafe-Language": language,
          },
          body: blob,
        });
        if (!res.ok) throw new Error(res.status === 429 ? "limit" : "stt");
        const { text } = (await res.json()) as { text?: string };
        if (!activeRef.current || micMutedRef.current) return;
        const clean = (text ?? "").trim();
        // Whisper halluziniert bei Stille gern Füllsätze — sehr kurze/leere ignorieren.
        if (
          !clean ||
          clean.length < 2 ||
          /^(untertitel|vielen dank|subtitles|thank you)\.?$/i.test(clean)
        ) {
          setPhase("listening");
          return;
        }
        setError(null);
        await handleUtterance(clean);
      } catch (e) {
        setPhase("listening");
        setError(
          (e as Error)?.message === "limit"
            ? tr(
                "Zu viele Anfragen — bitte kurz warten.",
                "Too many requests — please wait a moment.",
              )
            : tr(
                "Spracherkennung gerade nicht erreichbar. Bitte nochmal versuchen.",
                "Speech recognition is currently unavailable. Please try again.",
              ),
        );
      }
    },
    [handleUtterance, language, tr],
  );

  const startRecorder = useCallback((): boolean => {
    const stream = streamRef.current;
    if (!stream || micMutedRef.current || recorderRef.current) return false;
    const mime = pickRecorderMime();
    let rec: MediaRecorder;
    try {
      rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
    } catch {
      return false;
    }
    chunksRef.current = [];
    rec.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data);
    };
    rec.onstop = () => {
      setRecording(false);
      recorderRef.current = null;
      const blob = new Blob(chunksRef.current, { type: rec.mimeType || mime || "audio/webm" });
      void sendRecording(blob);
    };
    recorderRef.current = rec;
    rec.start();
    setRecording(true);
    return true;
  }, [sendRecording]);

  /** Manuell: Aufnahme starten bzw. sofort senden (ergänzt die Automatik). */
  const toggleRecording = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state === "recording") {
      recorderRef.current.stop();
      return;
    }
    stopSpeaking();
    abortRef.current?.abort();
    busyRef.current = false;
    if (startRecorder()) setPhase("listening");
  }, [startRecorder, stopSpeaking]);

  const stopVad = useCallback(() => {
    const v = vadRef.current;
    vadRef.current = null;
    if (!v) return;
    window.clearInterval(v.timer);
    void v.ctx.close().catch(() => {});
  }, []);

  /**
   * Freihändig: Pegel-Erkennung startet die Aufnahme, sobald gesprochen wird,
   * und schickt sie nach ~1 s Stille automatisch ab. Spricht die Person
   * deutlich lauter, während Marleen redet, wird Marleen unterbrochen.
   */
  const startVad = useCallback(() => {
    const stream = streamRef.current;
    if (!stream || vadRef.current) return;
    const Ctx: typeof AudioContext =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    ctx.createMediaStreamSource(stream).connect(analyser);
    const buf = new Float32Array(analyser.fftSize);
    let floor = 0.01;
    let loudFrames = 0;
    let lastLoud = 0;
    let recStart = 0;
    const timer = window.setInterval(() => {
      if (!activeRef.current || micMutedRef.current) return;
      analyser.getFloatTimeDomainData(buf);
      let sum = 0;
      for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
      const rms = Math.sqrt(sum / buf.length);
      const now = Date.now();
      const recordingNow = !!recorderRef.current;
      if (!recordingNow) floor = floor * 0.95 + Math.min(rms, 0.05) * 0.05;
      const speaking = phaseRef.current === "speaking";
      const threshold = Math.max(0.02, floor * 3) * (speaking ? 2.5 : 1);
      if (rms > threshold) {
        loudFrames++;
        lastLoud = now;
      } else loudFrames = 0;

      if (!recordingNow) {
        if (phaseRef.current === "thinking" || (busyRef.current && !speaking)) return;
        if (loudFrames >= 3) {
          if (speaking) {
            // Barge-in: Marleen verstummt, die Person spricht.
            stopSpeaking();
            abortRef.current?.abort();
            busyRef.current = false;
          }
          if (startRecorder()) {
            recStart = now;
            setPhase("listening");
          }
        }
        return;
      }
      const dur = now - recStart;
      if ((now - lastLoud > 1000 && dur > 600) || dur > 20_000) {
        try {
          recorderRef.current?.stop();
        } catch {
          /* ignore */
        }
      }
    }, 50);
    vadRef.current = { ctx, timer };
  }, [startRecorder, stopSpeaking]);

  /** Automatischer Ersatzmodus: Whisper-Erkennung + Marleen-Kette + Stimme. */
  const startFallback = useCallback(
    (reason?: string) => {
      activeRef.current = true;
      historyRef.current = [];
      if (reason) setNotice(reason);
      if (streamRef.current && typeof MediaRecorder !== "undefined") {
        setEngine("ptt");
        setPhase("listening");
        startVad();
        return;
      }
      releaseStream();
      startBrowser();
    },
    [releaseStream, startBrowser, startVad],
  );

  /**
   * Gemini-Live-Verbindung aufbauen (Modellkette). Bricht die Verbindung später
   * ab, wird nach längerer Sitzung (Sitzungslimit/GoAway) einmal neu verbunden,
   * sonst automatisch in den Ersatzmodus gewechselt.
   */
  const connectLive = useCallback(
    async (stream: MediaStream): Promise<boolean> => {
      const { GeminiLiveVoice } = await import("@/lib/geminiLiveClient");
      for (let attempt = 0; attempt < 3; attempt++) {
        const startedAt = Date.now();
        const live: GeminiLiveVoice = new GeminiLiveVoice(
          {
            onStatus: (st: LiveStatus) => {
              if (st === "speaking") setPhase("speaking");
              else if (st === "listening") setPhase("listening");
              else if (st === "closed" && liveRef.current === live) {
                // Verbindung mitten im Gespräch weg (Limit, Netz, Timeout).
                liveRef.current = null;
                live.close(false);
                setError(null);
                const longSession = Date.now() - startedAt > 90_000;
                void (async () => {
                  if (longSession && activeRef.current && streamRef.current) {
                    setPhase("thinking");
                    if (await connectLiveRef.current(streamRef.current)) return;
                  }
                  if (!activeRef.current) return;
                  startFallback(
                    tr(
                      "Echtzeit-Verbindung unterbrochen — Marleen hört jetzt im Ersatzmodus zu.",
                      "The real-time connection was interrupted — Marleen is listening in fallback mode now.",
                    ),
                  );
                })();
              }
            },
            onUserText: (t) => setLastHeard(t),
            onModelText: (t) => setLastReply(t),
            onError: () => {
              /* wird über den automatischen Ersatzmodus abgefangen */
            },
          },
          language,
        );
        try {
          live.setMicMuted(micMutedRef.current);
          await live.connect(stream, attempt);
          liveRef.current = live;
          activeRef.current = true;
          setEngine("live");
          return true;
        } catch (e) {
          live.close(false);
          const status = (e as { status?: number })?.status;
          // Kein Token (nicht konfiguriert / Limit) oder Zeitüberschreitung →
          // gleich in den Ersatzmodus statt weiter zu warten.
          if (status || /timeout/i.test((e as Error)?.message ?? "")) break;
        }
      }
      return false;
    },
    [language, startFallback, tr],
  );
  const connectLiveRef = useRef(connectLive);
  connectLiveRef.current = connectLive;

  const start = useCallback(async () => {
    setError(null);
    micMutedRef.current = false;
    setMicMuted(false);
    setConnecting(true);
    void import("@/lib/analytics").then((m) => m.trackEvent("voice_start"));
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error(
          tr(
            "Sprachgespräche werden von diesem Browser nicht unterstützt.",
            "Voice conversations are not supported by this browser.",
          ),
        );
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      streamRef.current = stream;

      // 1) Echtzeit über Gemini Live (mehrere kostenlose Modelle nacheinander)
      if (await connectLive(stream)) return;

      // 2) Ersatzmodus (automatisch, freihändig): Whisper → Marleen → Stimme;
      // 3) ohne MediaRecorder: Browser-Spracherkennung.
      startFallback(
        tr(
          "Echtzeit gerade nicht verfügbar — Marleen hört im Ersatzmodus zu.",
          "Real-time voice is currently unavailable — Marleen is listening in fallback mode.",
        ),
      );
    } catch (e: any) {
      releaseStream();
      setError(
        e?.message ||
          tr(
            "Mikrofon-Zugriff oder Verbindung fehlgeschlagen",
            "Microphone access or connection failed",
          ),
      );
    } finally {
      setConnecting(false);
    }
  }, [connectLive, releaseStream, startFallback, tr]);

  const toggleMicMuted = useCallback(() => {
    const muted = !micMutedRef.current;
    micMutedRef.current = muted;
    setMicMuted(muted);
    streamRef.current?.getAudioTracks().forEach((track) => {
      track.enabled = !muted;
    });
    liveRef.current?.setMicMuted(muted);
    if (muted) {
      // Discard a partial recording; muting must never send it to STT.
      const recorder = recorderRef.current;
      if (recorder) {
        recorder.ondataavailable = null;
        recorder.onstop = null;
        recorderRef.current = null;
        chunksRef.current = [];
        try {
          recorder.stop();
        } catch {
          /* already stopped */
        }
        setRecording(false);
      }
      try {
        recogRef.current?.abort();
      } catch {
        /* already stopped */
      }
      recogRef.current = null;
    } else if (engine === "browser") {
      startListening();
    }
  }, [engine, startListening]);

  const stop = useCallback(async () => {
    try {
      recorderRef.current?.stop();
    } catch {
      /* ignore */
    }
    recorderRef.current = null;
    setRecording(false);
    stopVad();
    stopLive();
    stopBrowser();
    releaseStream();
    setEngine(null);
    micMutedRef.current = false;
    setMicMuted(false);
    setNotice(null);
  }, [releaseStream, stopBrowser, stopLive, stopVad]);

  useEffect(() => {
    return () => {
      try {
        recorderRef.current?.stop();
      } catch {
        /* ignore */
      }
      liveRef.current?.close();
      if (vadRef.current) {
        window.clearInterval(vadRef.current.timer);
        void vadRef.current.ctx.close().catch(() => {});
      }
      stopBrowser();
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const statusLabel =
    phase === "thinking"
      ? tr("Marleen denkt nach…", "Marleen is thinking…")
      : phase === "speaking"
        ? tr("Marleen spricht", "Marleen is speaking")
        : engine === "ptt"
          ? recording
            ? tr("Ich höre zu…", "Listening…")
            : tr("Hört zu", "Listening")
          : tr("Hört zu", "Listening");
  const speakingLabel = tr("Marleen spricht", "Marleen is speaking");
  const thinkingLabel = tr("Marleen denkt nach…", "Marleen is thinking…");
  const visibleStatus =
    micMuted && phase !== "speaking" && phase !== "thinking"
      ? tr("Mikrofon stumm", "Microphone muted")
      : statusLabel;

  const isActive = engine !== null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/95 backdrop-blur-md p-4">
      <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-5 shadow-2xl sm:p-6">
        <div className="flex flex-col items-center gap-6 text-center">
          <div className="relative">
            <div
              className={`h-32 w-32 rounded-full flex items-center justify-center transition-all ${
                isActive
                  ? statusLabel === speakingLabel
                    ? "bg-primary/20 scale-110"
                    : "bg-primary/10"
                  : "bg-muted"
              }`}
            >
              <div
                className={`h-20 w-20 rounded-full flex items-center justify-center ${
                  isActive ? "bg-primary text-primary-foreground" : "bg-muted-foreground/20"
                }`}
              >
                {statusLabel === thinkingLabel ? (
                  <Loader2 className="h-8 w-8 animate-spin" />
                ) : micMuted ? (
                  <MicOff className="h-8 w-8" />
                ) : (
                  <Mic className="h-8 w-8" />
                )}
              </div>
            </div>
            {isActive && (
              <span
                className={`absolute -bottom-1 left-1/2 -translate-x-1/2 text-xs font-medium px-2 py-0.5 rounded-full whitespace-nowrap ${
                  statusLabel === speakingLabel
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-foreground"
                }`}
              >
                {visibleStatus}
              </span>
            )}
          </div>

          <div>
            <h2 className="text-lg font-semibold">
              {tr("Sprachmodus mit Marleen", "Live voice with Marleen")}
            </h2>
            <p className="text-sm text-muted-foreground mt-1">
              {!isActive
                ? tr(
                    "Echtzeit-Gespräch. Mikrofon nötig.",
                    "Real-time conversation. Microphone required.",
                  )
                : micMuted
                  ? tr(
                      "Dein Mikrofon ist stumm. Du kannst Marleen weiter hören.",
                      "Your microphone is muted. You can still hear Marleen.",
                    )
                  : tr(
                      "Sprich einfach los — du kannst Marleen jederzeit unterbrechen.",
                      "Just start talking — you can interrupt Marleen at any time.",
                    )}
            </p>
            {notice && engine !== "live" && (
              <p className="text-xs text-muted-foreground mt-1" role="status">
                {notice}
              </p>
            )}
            {engine === "browser" && (
              <p className="text-xs text-muted-foreground mt-1">
                {tr(
                  "Kostenloser Modus: Browser-Erkennung + Marleen-Stimme.",
                  "Free mode: browser speech recognition + Marleen voice.",
                )}
              </p>
            )}
          </div>

          {lastHeard && isActive && (
            <p className="text-xs text-muted-foreground bg-muted/60 rounded-lg px-3 py-2 w-full">
              {tr("Zuletzt gehört", "Last heard")}: “{lastHeard}”
            </p>
          )}
          {lastReply && isActive && (
            <p className="text-xs text-foreground/80 bg-primary/5 rounded-lg px-3 py-2 w-full text-left max-h-24 overflow-y-auto">
              Marleen: {lastReply}
            </p>
          )}

          {error && (
            <div className="flex items-start gap-2 text-sm text-destructive bg-destructive/10 rounded-lg p-3 w-full text-left">
              <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {isActive && (
            <Button
              type="button"
              variant={micMuted ? "secondary" : "outline"}
              onClick={toggleMicMuted}
              aria-pressed={micMuted}
              aria-label={
                micMuted
                  ? tr("Mikrofon einschalten", "Unmute microphone")
                  : tr("Mikrofon stummschalten", "Mute microphone")
              }
              className="min-h-12 w-full rounded-xl"
            >
              {micMuted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              {micMuted
                ? tr("Mikrofon einschalten", "Unmute microphone")
                : tr("Stummschalten", "Mute")}
            </Button>
          )}
          <div className="flex gap-3 w-full">
            {!isActive ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  onClick={onClose}
                  className="min-h-12 flex-1 rounded-xl"
                >
                  {tr("Schließen", "Close")}
                </Button>
                <Button
                  type="button"
                  onClick={start}
                  disabled={connecting}
                  className="min-h-12 flex-1 rounded-xl"
                >
                  {connecting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Mic className="h-4 w-4" />
                  )}
                  {connecting
                    ? tr("Verbinde…", "Connecting…")
                    : tr("Gespräch starten", "Start conversation")}
                </Button>
              </>
            ) : (
              <>
                {engine === "ptt" && (
                  <Button
                    type="button"
                    onClick={() => void toggleRecording()}
                    disabled={micMuted || phase === "thinking"}
                    className="min-h-12 flex-1 rounded-xl"
                    aria-pressed={recording}
                  >
                    {recording ? <Send className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                    {recording ? tr("Jetzt senden", "Send now") : tr("Sprechen", "Speak")}
                  </Button>
                )}
                <Button
                  type="button"
                  variant="destructive"
                  onClick={async () => {
                    await stop();
                    onClose();
                  }}
                  className="min-h-12 flex-1 rounded-xl"
                >
                  <PhoneOff className="h-4 w-4" />
                  {tr("Beenden", "End")}
                </Button>
              </>
            )}
          </div>

          <p className="text-xs text-muted-foreground">
            {engine === "live"
              ? tr(
                  "Audio wird in Echtzeit über Google Gemini verarbeitet. Keine Speicherung des Gesprächs in der App.",
                  "Audio is processed in real time by Google Gemini. The app does not store the conversation.",
                )
              : engine === "ptt"
                ? tr(
                    "Aufnahmen werden nur zur Erkennung übertragen (Groq/Google) und nicht gespeichert.",
                    "Recordings are sent only for speech recognition (Groq/Google) and are not stored.",
                  )
                : tr(
                    "Sprache wird im Browser erkannt, Antworten laufen über Marleens Online-Stimme. Keine Speicherung.",
                    "Speech is recognized in your browser and replies use Marleen’s online voice. Nothing is stored.",
                  )}
          </p>
        </div>
      </div>
    </div>
  );
}
