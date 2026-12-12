import { useState } from "react";
import { adminStepUp } from "@/lib/admin.functions";
export function AdminStepUp({
  onVerified,
  label = "Sensible Aktionen für 5 Minuten freigeben",
}: {
  onVerified: () => Promise<void>;
  label?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <form
      className="flex flex-wrap gap-2 text-sm"
      onSubmit={async (event) => {
        event.preventDefault();
        if (busy) return;
        const form = event.currentTarget;
        const key = String(new FormData(form).get("code") ?? "");
        form.reset();
        setBusy(true);
        setError("");
        try {
          await adminStepUp({ data: { key } });
          await onVerified();
        } catch {
          setError("Bestätigung oder Aktion fehlgeschlagen. Admin-Code und Verbindung prüfen.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <input
        className="bg-background border p-2"
        type="password"
        aria-label="Admin-Code bestätigen"
        placeholder="Admin-Code"
        name="code"
        autoComplete="off"
        required
        maxLength={256}
      />
      <button disabled={busy} className="border p-2">
        {label}
      </button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
