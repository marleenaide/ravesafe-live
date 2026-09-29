import { useState } from "react";
import { Fingerprint, KeyRound, Loader2 } from "lucide-react";
import { adminConfirmAccess } from "@/lib/admin.functions";
import {
  adminPasskeyStepUpOptions,
  adminPasskeyStepUpVerify,
} from "@/lib/adminPasskey.functions";

/**
 * Step-up confirmation for high-risk admin actions.
 * The admin code never enters local/session storage; the server only stores a
 * five-minute confirmation timestamp in the encrypted httpOnly session.
 */
export function AdminStepUpCard() {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState<"code" | "passkey" | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function confirmCode(event: React.FormEvent) {
    event.preventDefault();
    if (!code || busy) return;
    const submitted = code;
    setCode("");
    setBusy("code");
    setMessage("");
    setError("");
    try {
      await adminConfirmAccess({ data: { key: submitted } });
      setMessage("Identität bestätigt. Sensible Aktionen sind fünf Minuten freigegeben.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Bestätigung fehlgeschlagen.");
    } finally {
      setBusy(null);
    }
  }

  async function confirmPasskey() {
    if (busy) return;
    setBusy("passkey");
    setMessage("");
    setError("");
    try {
      const { startAuthentication } = await import("@simplewebauthn/browser");
      const optionsJSON = await adminPasskeyStepUpOptions();
      const response = await startAuthentication({ optionsJSON: optionsJSON as never });
      await adminPasskeyStepUpVerify({ data: { response } });
      setMessage("Mit Passkey bestätigt. Sensible Aktionen sind fünf Minuten freigegeben.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Passkey-Bestätigung fehlgeschlagen.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="space-y-3 border border-primary/30 bg-primary/5 p-5">
      <div className="flex items-center gap-2">
        <KeyRound className="text-primary" size={20} />
        <div>
          <h3 className="text-lg font-medium">Sensible Aktionen freigeben</h3>
          <p className="text-xs text-muted-foreground">
            Gerätelinks, Recovery, Passkeys, Secrets, Nutzerrechte und Production-Merges benötigen
            eine erneute Bestätigung. Sie gilt fünf Minuten und erweitert deine Rolle nicht.
          </p>
        </div>
      </div>

      <form onSubmit={confirmCode} className="flex flex-wrap gap-2">
        <input
          type="password"
          autoComplete="current-password"
          aria-label="Aktueller Admin-Code"
          value={code}
          onChange={(event) => setCode(event.target.value)}
          maxLength={256}
          placeholder="Aktueller Admin-Code"
          className="min-w-56 flex-1 border border-border bg-background px-3 py-2 text-sm"
        />
        <button
          type="submit"
          disabled={busy !== null || !code}
          className="inline-flex items-center gap-2 border border-primary px-4 py-2 text-sm font-semibold text-primary disabled:opacity-50"
        >
          {busy === "code" ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound size={16} />}
          Code bestätigen
        </button>
        <button
          type="button"
          disabled={busy !== null}
          onClick={() => void confirmPasskey()}
          className="inline-flex items-center gap-2 border border-border px-4 py-2 text-sm disabled:opacity-50"
        >
          {busy === "passkey" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Fingerprint size={16} />
          )}
          Mit Passkey bestätigen
        </button>
      </form>

      <div aria-live="polite" className="min-h-5 text-xs">
        {message ? <p className="text-primary">{message}</p> : null}
        {error ? <p className="text-destructive">{error}</p> : null}
      </div>
    </section>
  );
}
