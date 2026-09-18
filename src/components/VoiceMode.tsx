import { ConversationProvider, useConversation } from "@elevenlabs/react";
import { useCallback, useEffect, useState } from "react";
import { Mic, PhoneOff, Loader2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

interface VoiceModeProps {
  open: boolean;
  onClose: () => void;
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

  const conversation = useConversation({
    onConnect: () => setError(null),
    onError: (e) => setError(typeof e === "string" ? e : "Verbindungsfehler"),
  });

  const isConnected = conversation.status === "connected";

  const start = useCallback(async () => {
    setError(null);
    setConnecting(true);
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("Sprachgespräche werden von diesem Browser nicht unterstützt.");
      }
      const permissionStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      permissionStream.getTracks().forEach((track) => track.stop());
      const res = await fetch("/api/voice-token", { method: "POST" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(
          res.status === 503
            ? "Sprachmodus noch nicht konfiguriert. Bitte Admin kontaktieren."
            : data.error || "Token-Fehler",
        );
      }
      const { token } = await res.json();
      await conversation.startSession({
        conversationToken: token,
        connectionType: "webrtc",
      });
    } catch (e: any) {
      setError(e?.message || "Mikrofon-Zugriff oder Verbindung fehlgeschlagen");
    } finally {
      setConnecting(false);
    }
  }, [conversation]);

  const stop = useCallback(async () => {
    await conversation.endSession();
  }, [conversation]);

  useEffect(() => {
    return () => {
      if (isConnected) void conversation.endSession();
    };
  }, [isConnected, conversation]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/95 backdrop-blur-md p-4">
      <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-5 shadow-2xl sm:p-6">
        <div className="flex flex-col items-center gap-6 text-center">
          <div className="relative">
            <div
              className={`h-32 w-32 rounded-full flex items-center justify-center transition-all ${
                isConnected
                  ? conversation.isSpeaking
                    ? "bg-primary/20 scale-110"
                    : "bg-primary/10"
                  : "bg-muted"
              }`}
            >
              <div
                className={`h-20 w-20 rounded-full flex items-center justify-center ${
                  isConnected ? "bg-primary text-primary-foreground" : "bg-muted-foreground/20"
                }`}
              >
                <Mic className="h-8 w-8" />
              </div>
            </div>
            {isConnected && (
              <span
                className={`absolute -bottom-1 left-1/2 -translate-x-1/2 text-xs font-medium px-2 py-0.5 rounded-full ${
                  conversation.isSpeaking
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-foreground"
                }`}
              >
                {conversation.isSpeaking ? "Marleen spricht" : "Hört zu"}
              </span>
            )}
          </div>

          <div>
            <h2 className="text-lg font-semibold">Sprachmodus mit Marleen</h2>
            <p className="text-sm text-muted-foreground mt-1">
              {isConnected
                ? "Sprich einfach los — Marleen hört zu."
                : "Echtzeit-Gespräch. Mikrofon nötig."}
            </p>
          </div>

          {error && (
            <div className="flex items-start gap-2 text-sm text-destructive bg-destructive/10 rounded-lg p-3 w-full text-left">
              <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex gap-3 w-full">
            {!isConnected ? (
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
            Audio wird in Echtzeit über ElevenLabs verarbeitet. Keine Speicherung des Gesprächs.
          </p>
        </div>
      </div>
    </div>
  );
}
