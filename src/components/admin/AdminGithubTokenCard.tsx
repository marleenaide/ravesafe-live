import { useEffect, useState } from "react";
import { Github, Loader2 } from "lucide-react";
import {
  adminSecretDelete,
  adminSecretSave,
  adminSecretStatus,
  adminSecretTest,
} from "@/lib/adminSecrets.functions";

export function AdminGithubTokenCard() {
  const [status, setStatus] = useState<{ set: boolean; storedInDb: boolean; last4: string } | null>(
    null,
  );
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function refresh() {
    try {
      const s = await adminSecretStatus();
      setStatus(s);
    } catch {
      setStatus(null);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  async function run(fn: () => Promise<string>) {
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      setMsg(await fn());
      await refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Aktion fehlgeschlagen.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-3 border border-border p-5">
      <div className="flex items-center gap-2">
        <Github className="text-muted-foreground" size={20} />
        <h3 className="text-lg font-medium">GitHub Token</h3>
      </div>
      <p className="text-sm text-muted-foreground">
        Wird nur serverseitig gespeichert und ausschliesslich für das Design Studio (Lesen und
        Pushen von Dateien) verwendet. Benötigt ein Fine-grained PAT mit „Contents: Read and write"
        auf dem Repository.
      </p>

      <p className="text-xs text-muted-foreground">
        Status:{" "}
        {status?.set
          ? `hinterlegt · …${status.last4}${status.storedInDb ? " (im Admin gespeichert)" : " (Environment)"}`
          : "nicht hinterlegt"}
      </p>

      <input
        type="password"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="github_pat_…"
        autoComplete="off"
        className="w-full border border-border bg-input p-2 text-sm"
      />

      <div className="flex flex-wrap gap-2">
        <button
          disabled={busy || value.trim().length < 20}
          onClick={() =>
            run(async () => {
              const r = await adminSecretSave({
                data: { name: "GITHUB_TOKEN", value: value.trim() },
              });
              setValue("");
              return `Token gespeichert · …${r.last4}`;
            })
          }
          className="border border-foreground px-4 py-2 text-sm disabled:opacity-50"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Speichern"}
        </button>
        <button
          disabled={busy}
          onClick={() =>
            run(async () => {
              const r = await adminSecretTest();
              if (!r.ok) throw new Error(r.message);
              return r.message;
            })
          }
          className="border border-border px-4 py-2 text-sm disabled:opacity-50"
        >
          Verbindung testen
        </button>
        <button
          disabled={busy || !status?.storedInDb}
          onClick={() =>
            run(async () => {
              await adminSecretDelete({ data: { name: "GITHUB_TOKEN" } });
              return "Token gelöscht.";
            })
          }
          className="border border-destructive/50 px-4 py-2 text-sm text-destructive disabled:opacity-50"
        >
          Löschen
        </button>
      </div>

      {msg && <p className="text-sm text-emerald-400">{msg}</p>}
      {err && <p className="text-sm text-destructive">{err}</p>}
    </section>
  );
}
