import { useState } from "react";
import { adminConfirmAccess } from "@/lib/admin.functions";

export function AdminStepUpCard() {
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  return (
    <details className="border border-border p-3 text-sm">
      <summary>Sicherheit · sensible Aktionen bestätigen</summary>
      <p className="my-2 text-muted-foreground">
        Zugänge, Secrets und Releases benötigen eine erneute Bestätigung. Sie gilt fünf Minuten und erweitert deine Rolle nicht.
      </p>
      <form
        className="flex flex-wrap gap-2"
        onSubmit={async (event) => {
          event.preventDefault();
          setBusy(true);
          setMessage("");
          const submitted = key;
          setKey("");
          try {
            await adminConfirmAccess({ data: { key: submitted } });
            setMessage("Bestätigt. Für fünf Minuten freigegeben.");
          } catch (error) {
            setMessage(error instanceof Error ? error.message : "Bestätigung fehlgeschlagen.");
          } finally {
            setBusy(false);
          }
        }}
      >
        <input
          type="password"
          aria-label="Aktueller Admin-Code"
          autoComplete="current-password"
          value={key}
          onChange={(event) => setKey(event.target.value)}
          maxLength={256}
          className="border border-border bg-background p-2"
        />
        <button type="submit" disabled={busy || !key} className="border border-border px-3 py-2 disabled:opacity-50">
          {busy ? "Prüfe …" : "Identität bestätigen"}
        </button>
      </form>
      <p role="status" className="mt-2">{message}</p>
    </details>
  );
}
