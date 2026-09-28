import { useCallback, useEffect, useState } from "react";
import { copilotHistory, copilotRevert, type LogRow } from "@/lib/adminCopilot.functions";
import { checkPathForTarget } from "@/lib/adminChangePolicy";

export function AdminLastChangeBar() {
  const [row, setRow] = useState<LogRow | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const rows = await copilotHistory({ data: { status: "active", limit: 1 } });
      setRow(rows && rows.length ? rows[0]! : null);
    } catch {
      setRow(null);
    }
  }, []);

  useEffect(() => {
    void load();
    const on = () => void load();
    window.addEventListener("ravesafe-last-change", on);
    window.addEventListener("ravesafe-undo-last-change", on);
    return () => {
      window.removeEventListener("ravesafe-last-change", on);
      window.removeEventListener("ravesafe-undo-last-change", on);
    };
  }, [load]);

  if (!row) return null;

  const path = checkPathForTarget(row.target);
  const label = row.summary || row.target;

  async function undo() {
    if (!row) return;
    if (!window.confirm("Letzte KI-Änderung zurücknehmen?")) return;
    setBusy(true);
    try {
      await copilotRevert({ data: { id: row.id } });
      setRow(null);
      window.dispatchEvent(new Event("ravesafe-last-change"));
      alert("Zurückgenommen. Betroffene Seite neu laden.");
    } catch (e) {
      alert(e instanceof Error ? e.message : "Rückgängig fehlgeschlagen");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2 border border-border px-3 py-2 text-xs">
      <span className="text-muted-foreground">Letzte KI-Änderung:</span>
      <span className="font-medium">{label}</span>
      <span className="text-muted-foreground">Danach: Seite neu laden und prüfen.</span>
      <a href={path} target="_blank" rel="noreferrer" className="underline">
        Seite prüfen
      </a>
      <a
        href="https://ravesafe-live.vercel.app"
        target="_blank"
        rel="noreferrer"
        className="underline"
      >
        Preview
      </a>
      <button
        type="button"
        onClick={() => void undo()}
        disabled={busy}
        className="min-h-10 border border-border px-2 font-semibold disabled:opacity-50"
      >
        {busy ? "…" : "Rückgängig"}
      </button>
    </div>
  );
}
