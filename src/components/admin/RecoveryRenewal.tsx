import { useEffect, useRef, useState } from "react";
import { KeyRound, Copy, Check, Download, ArrowRight } from "lucide-react";
import { adminCreateRecoveryCodes } from "@/lib/adminRecovery.functions";

/**
 * Wird direkt nach einem erfolgreichen Recovery-Login angezeigt:
 * erzeugt sofort neue Einmal-Codes (alle alten werden ungültig) und
 * zeigt sie genau einmal zum Notieren/Exportieren an.
 */
export function RecoveryRenewal({ onDone }: { onDone: () => void }) {
  const [codes, setCodes] = useState<string[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void (async () => {
      try {
        const res = await adminCreateRecoveryCodes({ data: { count: 8, replaceAll: true } });
        setCodes(res.codes);
      } catch (e) {
        setErr(e instanceof Error ? e.message : "Erzeugen fehlgeschlagen");
      }
    })();
  }, []);

  function copyAll() {
    if (!codes) return;
    void navigator.clipboard.writeText(codes.join("\n"));
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  function download() {
    if (!codes) return;
    const stamp = new Date().toISOString().slice(0, 10);
    const body = [
      "RaveSafe — Admin Recovery-Codes",
      `Erstellt: ${new Date().toLocaleString("de-DE")}`,
      "Jeder Code ist genau einmal verwendbar.",
      "",
      ...codes,
      "",
    ].join("\n");
    const url = URL.createObjectURL(new Blob([body], { type: "text/plain;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `ravesafe-recovery-codes-${stamp}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="border border-border p-5">
        <h1 className="flex items-center gap-2 text-lg font-semibold tracking-tight">
          <KeyRound className="h-5 w-5 text-primary" /> Neue Recovery-Codes
        </h1>
        <p className="mt-2 text-xs text-muted-foreground">
          Du hast dich mit einem Recovery-Code angemeldet. Aus Sicherheitsgründen wurden alle
          bisherigen Codes ersetzt. Notiere oder exportiere die neuen Codes jetzt — sie werden nur
          dieses eine Mal angezeigt.
        </p>

        {err && <p className="mt-4 text-xs text-destructive">{err}</p>}

        {!codes && !err && <p className="mt-4 text-xs text-muted-foreground">Erzeuge Codes…</p>}

        {codes && (
          <>
            <ul className="mt-4 grid grid-cols-2 gap-1.5 border border-primary/40 bg-primary/5 p-3 font-mono text-xs">
              {codes.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
            <div className="mt-3 flex gap-4 text-xs font-medium text-primary">
              <button type="button" onClick={copyAll} className="inline-flex items-center gap-1.5">
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? "Kopiert" : "Alle kopieren"}
              </button>
              <button type="button" onClick={download} className="inline-flex items-center gap-1.5">
                <Download className="h-3.5 w-3.5" /> Als Datei speichern
              </button>
            </div>
          </>
        )}

        <button
          type="button"
          onClick={onDone}
          className="mt-6 inline-flex w-full items-center justify-center gap-2 border border-primary/40 px-4 py-2.5 text-sm font-semibold text-primary"
        >
          Weiter zum Admin <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
