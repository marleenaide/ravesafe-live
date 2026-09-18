import { ConversationProvider, useConversation } from "@elevenlabs/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Mic, PhoneOff, Loader2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { speak, cancelSpeech } from "@/lib/tts";

interface VoiceModeProps {
  open: boolean;
  onClose: () => void;
}

type VoiceEngine = "agent" | "browser";
type Phase = "idle" | "listening" | "thinking" | "speaking";

type ChatMsg = { role: "user" | "assistant"; parts: { type: "text"; text: string }[] };

/** Liest den UI-Message-Stream von /api/chat und sammelt den reinen Antworttext. */
async function fetchChatReply(history: ChatMsg[], signal: AbortSignal): Promise<string> {
  const res = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages: history.slice(-20) }),
    signal,
  });
  if (!res.ok || !res.body) throw new Error("Marleen ist gerade nicht erreichbar.");

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let answer = "";

  const handleLine = (line: string) => {
    const trimmed = line.trim();
    if (!trimmed.startsWith("data:")) return;
    const payload = trimmed.slice(5).trim();
    if (!payload || payload === "[DONE]") return;
    try {
      const evt = JSON.parse(payload) as { type?: string; delta?: string };
      if (evt.type === "text-delta" && typeof evt.delta === "string") {
        answer += evt.delta;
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

  const clean = answer.replace(/\*\*/g, "").replace(/[#*`]/g, "").trim();
  if (!clean) throw new Error("Keine Antwort erhalten.");
  return clean;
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
  const isConnected = engine === "agent" ? isAgentConnected : engine === "browser";

  // --- Browser-Fallback-Zustände (Refs, damit Recognition-Callbacks aktuell bleiben) ---
  const recogRef = useRef<any>(null);
  const activeRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const historyRef = useRef<ChatMsg[]>([]);
  const phaseRef = useRef<Phase>("idle");
  phaseRef.current = phase;

  const stopBrowser = useCallback(() => {
    activeRef.current = false;
    abortRef.current?.abort();
    cancelSpeech();
    try {
      recogRef.current?.stop();
    } catch {
      /* ignore */
    }
    recogRef.current = null;
    setPhase("idle");
  }, []);

  const startListening = useCallback(() => {
    if (!activeRef.current) return;
    const SR =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) {
      setError("Spracherkennung wird von diesem Browser nicht unterstützt.");
      stopBrowser();
      return;
    }
    const recog = new SR();
    recog.lang = "de-DE";
    recog.interimResults = false;
    recog.continuous = false;
    recogRef.current = recog;

    recog.onresult = async (event: any) => {
      const text = event.results?.[event.resultIndex ?? 0]?.[0]?.transcript?.trim();
      if (!text || !activeRef.current) return;
      setLastHeard(text);
      setPhase("thinking");
      historyRef.current.push({ role: "user", parts: [{ type: "text", text }] });
      try {
        abortRef.current = new AbortController();
        const reply = await fetchChatReply(historyRef.current, abortRef.current.signal);
        historyRef.current.push({ role: "assistant", parts: [{ type: "text", text: reply }] });
        if (!activeRef.current) return;
        setPhase("speaking");
        await speak(reply);
      } catch (e: any) {
        if (e?.name === "AbortError" || !activeRef.current) return;
        setError(e?.message || "Antwort fehlgeschlagen");
      }
      if (!activeRef.current) return;
      setPhase("listening");
      startListening();
    };

    recog.onerror = (event: any) => {
      if (!activeRef.current) return;
      if (event?.error === "not-allowed" || event?.error === "service-not-allowed") {
        setError("Mikrofon-Zugriff verweigert. Bitte im Browser erlauben.");
        stopBrowser();
        return;
      }
      // "no-speech" o.ä. → einfach weiter hören
      if (phaseRef.current === "listening") startListening();
    };

    recog.onend = () => {
      if (activeRef.current && phaseRef.current === "listening" && recogRef.current === recog) {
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
  }, [stopBrowser]);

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
                ? "Sprich einfach los — Marleen hört zu."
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
