import { ConversationProvider, useConversation } from "@elevenlabs/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Mic, PhoneOff, Loader2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SpeechQueue, SentenceSplitter, speakable } from "@/lib/voiceSpeech";

interface VoiceModeProps {
  open: boolean;
  onClose: () => void;
}

type VoiceEngine = "agent" | "browser";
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
): Promise<string> {
  const res = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages: history.slice(-12), voice: true }),
    signal,
  });
  if (!res.ok || !res.body) throw new Error("Marleen ist gerade nicht erreichbar.");

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  const splitter = new SentenceSplitter();
  let buffer = "";
  let full = "";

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
          if (clean) onSentence(clean);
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
    if (clean) onSentence(clean);
  }

  const cleanFull = speakable(full);
  if (!cleanFull) throw new Error("Keine Antwort erhalten.");
  return cleanFull;
}

export function VoiceMode({ open, onClose }: VoiceModeProps) {
  if (!open) return null;

  return (
    <ConversationProvider>
      <VoiceModeDialog onClose={onClose} />
    </ConversationProvider>
  );
}

function VoiceModeDialog({ onClose }: Pick<VoiceModeProps, "onClose">) {
  const [error, setError] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [engine, setEngine] = useState<VoiceEngine | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [lastHeard, setLastHeard] = useState<string | null>(null);

  const conversation = useConversation({
    onConnect: () => setError(null),
    onError: (e) => setError(typeof e === "string" ? e : "Verbindungsfehler"),
  });

  const isAgentConnected = conversation.status === "connected";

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
      if (!activeRef.current || busyRef.current) return;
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
      });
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
        );
        historyRef.current.push({ role: "assistant", parts: [{ type: "text", text: reply }] });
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
    [],
  );


  const startListening = useCallback(() => {
    if (!activeRef.current) return;
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) {
      setError("Spracherkennung wird von diesem Browser nicht unterstützt.");
      stopBrowser();
      return;
    }
    const recog = new SR();
    recog.lang = "de-DE";
    // Dauerlauf + Zwischenergebnisse: erlaubt Barge-in und spart Neustart-Zeit.
    recog.interimResults = true;
    recog.continuous = true;
    recogRef.current = recog;

    recog.onresult = (event: any) => {
      if (!activeRef.current) return;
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
        setError("Mikrofon-Zugriff verweigert. Bitte im Browser erlauben.");
        stopBrowser();
      }
      // "no-speech"/"aborted" → onend startet neu
    };

    recog.onend = () => {
      if (activeRef.current && recogRef.current === recog) {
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
  }, [handleUtterance, looksLikeEcho, stopBrowser, stopSpeaking]);

  const startBrowser = useCallback(() => {
    activeRef.current = true;
    historyRef.current = [];
    setEngine("browser");
    setError(null);
    startListening();
  }, [startListening]);

  const start = useCallback(async () => {
    setError(null);
    setConnecting(true);
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("Sprachgespräche werden von diesem Browser nicht unterstützt.");
      }
      const permissionStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      permissionStream.getTracks().forEach((track) => track.stop());

      // 1) ElevenLabs-Echtzeit-Agent, falls konfiguriert
      const res = await fetch("/api/voice-token", { method: "POST" });
      if (res.ok) {
        const { token } = await res.json();
        await conversation.startSession({
          conversationToken: token,
          connectionType: "webrtc",
        });
        setEngine("agent");
        return;
      }
      if (res.status !== 503) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Token-Fehler");
      }
      // 2) Kostenlose Rückfalllösung: Browser-Spracherkennung + Marleen-Stimme
      startBrowser();
    } catch (e: any) {
      setError(e?.message || "Mikrofon-Zugriff oder Verbindung fehlgeschlagen");
    } finally {
      setConnecting(false);
    }
  }, [conversation, startBrowser]);

  const stop = useCallback(async () => {
    stopBrowser();
    if (isAgentConnected) await conversation.endSession();
    setEngine(null);
  }, [conversation, isAgentConnected, stopBrowser]);

  useEffect(() => {
    return () => {
      stopBrowser();
      if (conversation.status === "connected") void conversation.endSession();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const statusLabel =
    engine === "agent"
      ? conversation.isSpeaking
        ? "Marleen spricht"
        : "Hört zu"
      : phase === "thinking"
        ? "Marleen denkt nach…"
        : phase === "speaking"
          ? "Marleen spricht"
          : "Hört zu";

  const isActive = engine !== null && (engine === "browser" || isAgentConnected);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/95 backdrop-blur-md p-4">
      <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-5 shadow-2xl sm:p-6">
        <div className="flex flex-col items-center gap-6 text-center">
          <div className="relative">
            <div
              className={`h-32 w-32 rounded-full flex items-center justify-center transition-all ${
                isActive
                  ? statusLabel === "Marleen spricht"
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
                {statusLabel === "Marleen denkt nach…" ? (
                  <Loader2 className="h-8 w-8 animate-spin" />
                ) : (
                  <Mic className="h-8 w-8" />
                )}
              </div>
            </div>
            {isActive && (
              <span
                className={`absolute -bottom-1 left-1/2 -translate-x-1/2 text-xs font-medium px-2 py-0.5 rounded-full whitespace-nowrap ${
                  statusLabel === "Marleen spricht"
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-foreground"
                }`}
              >
                {statusLabel}
              </span>
            )}
          </div>

          <div>
            <h2 className="text-lg font-semibold">Sprachmodus mit Marleen</h2>
            <p className="text-sm text-muted-foreground mt-1">
              {isActive
                ? "Sprich einfach los — du kannst Marleen jederzeit unterbrechen."
                : "Echtzeit-Gespräch. Mikrofon nötig."}
            </p>
            {engine === "browser" && (
              <p className="text-xs text-muted-foreground mt-1">
                Kostenloser Modus: Browser-Erkennung + Marleen-Stimme.
              </p>
            )}
          </div>

          {lastHeard && isActive && (
            <p className="text-xs text-muted-foreground bg-muted/60 rounded-lg px-3 py-2 w-full">
              Zuletzt gehört: „{lastHeard}“
            </p>
          )}

          {error && (
            <div className="flex items-start gap-2 text-sm text-destructive bg-destructive/10 rounded-lg p-3 w-full text-left">
              <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
              <span>{error}</span>
            </div>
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
                  Schließen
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
                  {connecting ? "Verbinde…" : "Gespräch starten"}
                </Button>
              </>
            ) : (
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
                Beenden
              </Button>
            )}
          </div>

          <p className="text-xs text-muted-foreground">
            {engine === "agent"
              ? "Audio wird in Echtzeit über ElevenLabs verarbeitet. Keine Speicherung des Gesprächs."
              : "Sprache wird im Browser erkannt, Antworten laufen über Marleens Online-Stimme. Keine Speicherung."}
          </p>
        </div>
      </div>
    </div>
  );
}
