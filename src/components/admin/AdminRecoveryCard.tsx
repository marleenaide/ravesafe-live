import { useEffect, useState } from "react";
import { KeyRound, Trash2, Copy, Check, Download } from "lucide-react";
import {
  adminCreateRecoveryCodes,
  adminListRecoveryCodes,
  adminDeleteRecoveryCode,
} from "@/lib/adminRecovery.functions";

type CodeRow = {
  id: string;
  label: string | null;
  used_at: string | null;
  created_at: string;
};

export function AdminRecoveryCard() {
  const [rows, setRows] = useState<CodeRow[]>([]);
  const [fresh, setFresh] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function load() {
    try {
      setRows((await adminListRecoveryCodes()) as CodeRow[]);
      setErr(null);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Laden fehlgeschlagen");
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function generate() {
    if (busy) return;
    if (rows.length > 0 && !confirm("Alle bisherigen Recovery-Codes werden ungültig. Fortfahren?"))
      return;
    setBusy(true);
    setErr(null);
    try {
      const res = await adminCreateRecoveryCodes({ data: { count: 8, replaceAll: true } });
      setFresh(res.codes);
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Erzeugen fehlgeschlagen");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    try {
      await adminDeleteRecoveryCode({ data: { id } });
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Löschen fehlgeschlagen");
    }
  }

  function copyAll() {
    if (!fresh) return;
    void navigator.clipboard.writeText(fresh.join("\n"));
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  function downloadAll() {
    if (!fresh) return;
    const body = [
      "RaveSafe Admin Recovery-Codes",
      `Erzeugt: ${new Date().toLocaleString("de-DE")}`,
      "",
      "Jeder Code ist genau einmal gültig. Sicher aufbewahren!",
      "",
      ...fresh.map((c, i) => `${String(i + 1).padStart(2, "0")}. ${c}`),
    ].join("\n");
    const url = URL.createObjectURL(new Blob([body], { type: "text/plain" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `ravesafe-recovery-codes-${new Date().toISOString().slice(0, 10)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const unused = rows.filter((r) => !r.used_at).length;

  return (
    <section className="rounded-lg border border-border p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <KeyRound className="h-4 w-4 text-primary" /> Recovery-Codes
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Einmal-Codes als Notfallzugang, falls Passcode und Face ID nicht verfügbar sind.
            {rows.length > 0 && ` ${unused} von ${rows.length} unbenutzt.`}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void generate()}
          disabled={busy}
          className="shrink-0 rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground disabled:opacity-40"
        >
          {busy ? "…" : "Neu erzeugen"}
        </button>
      </div>

      {err && <p className="mt-3 text-xs text-destructive">{err}</p>}

      {fresh && (
        <div className="mt-3 rounded-md border border-primary/40 bg-primary/5 p-3">
          <p className="text-xs font-medium">
            Jetzt sicher notieren — die Codes werden nur ein einziges Mal angezeigt.
          </p>
          <ul className="mt-2 grid grid-cols-2 gap-1 font-mono text-xs">
            {fresh.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
          <div className="mt-3 flex items-center gap-4">
            <button
              type="button"
              onClick={copyAll}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-primary"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Kopiert" : "Alle kopieren"}
            </button>
            <button
              type="button"
              onClick={downloadAll}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-primary"
            >
              <Download className="h-3.5 w-3.5" />
              Als .txt exportieren
            </button>
          </div>
        </div>
      )}

      {rows.length > 0 && (
        <ul className="mt-3 divide-y divide-border text-xs">
          {rows.map((r) => (
            <li key={r.id} className="flex items-center justify-between py-2">
              <span className={r.used_at ? "text-muted-foreground line-through" : ""}>
                {r.label ?? "Code"}
                {r.used_at && ` · benutzt ${new Date(r.used_at).toLocaleDateString("de-DE")}`}
              </span>
              <button
                type="button"
                onClick={() => void remove(r.id)}
                aria-label="Code löschen"
                className="text-muted-foreground hover:text-destructive"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
