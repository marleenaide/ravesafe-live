import { useState } from "react";
import { adminConfirmAccess } from "@/lib/admin.functions";
import {
  adminPasskeyStepUpOptions,
  adminPasskeyStepUpVerify,
} from "@/lib/adminPasskey.functions";

/**
 * Re-Authentifizierung für sensible Admin-Aktionen.
 * Der Code bleibt ausschließlich im Formularzustand und wird nie lokal gespeichert.
 */
export function AdminStepUpCard() {
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function confirmCode(event: React.FormEvent) {
    event.preventDefault();
    const submitted = key;
    setKey("");
    setBusy(true);
    setMessage("");
    try {
      await adminConfirmAccess({ data: { key: submitted } });
      setMessage("Identität bestätigt. Sensible Aktionen sind fünf Minuten freigegeben.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Bestätigung fehlgeschlagen.");
    } finally {
      setBusy(false);
    }
  }

  async function confirmPasskey() {
    setBusy(true);
    setMessage("");
    try {
      const { startAuthentication } = await import("@simplewebauthn/browser");
      const optionsJSON = await adminPasskeyStepUpOptions();
      const response = await startAuthentication({ optionsJSON });
      await adminPasskeyStepUpVerify({ data: { response } });
      setMessage("Mit Passkey bestätigt. Sensible Aktionen sind fünf Minuten freigegeben.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Bestätigung fehlgeschlagen.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="border border-border p-4">
      <summary className="cursor-pointer text-sm font-semibold">
        Sicherheit · sensible Aktionen bestätigen
      </summary>
      <p className="mt-2 text-xs text-muted-foreground">
        Zugänge, Secrets und Releases benötigen eine frische Bestätigung. Sie gilt fünf Minuten und
        erweitert deine Rolle nicht.
      </p>
      <form className="mt-3 flex flex-wrap gap-2" onSubmit={confirmCode}>
        <input
          type="password"
          aria-label="Aktueller Admin-Code"
          autoComplete="current-password"
          value={key}
          onChange={(event) => setKey(event.target.value)}
          maxLength={256}
          className="min-h-10 min-w-52 flex-1 border border-border bg-background px-3 py-2 text-sm"
        />
        <button
          type="submit"
          disabled={busy || !key}
          className="min-h-10 border border-border px-3 py-2 text-sm disabled:opacity-50"
        >
          {busy ? "Prüfe …" : "Code bestätigen"}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void confirmPasskey()}
          className="min-h-10 border border-border px-3 py-2 text-sm disabled:opacity-50"
        >
          Mit Passkey bestätigen
        </button>
      </form>
      {message ? (
        <p role="status" className="mt-2 text-xs text-muted-foreground">
          {message}
        </p>
      ) : null}
    </details>
  );
}
