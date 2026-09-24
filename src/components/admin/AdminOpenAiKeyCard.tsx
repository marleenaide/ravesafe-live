import { useEffect, useState } from "react";
import { Bot, Loader2 } from "lucide-react";
import {
  adminOpenAiDelete,
  adminOpenAiSave,
  adminOpenAiStatus,
  adminOpenAiTest,
} from "@/lib/adminOpenAi.functions";

/**
 * ChatGPT-Zugang: Schlüssel im Admin hinterlegen, testen, löschen.
 * Der Wert wird nur serverseitig gespeichert.
 */
export function AdminOpenAiKeyCard() {
  const [status, setStatus] = useState<{
    set: boolean;
    storedInDb: boolean;
    last4: string;
  } | null>(null);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function refresh() {
    try {
      setStatus(await adminOpenAiStatus());
    } catch {
      setStatus(null);
    }
  }

  useEffect(() => {
    void refresh();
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
        <Bot className="text-muted-foreground" size={20} />
        <h3 className="text-lg font-medium">ChatGPT-Zugang (OpenAI)</h3>
      </div>
      <p className="text-sm text-muted-foreground">
        Mit eigenem ChatGPT-Schlüssel läuft Marleen unabhängig von Groq und vom Lovable-Guthaben —
        im Chat, in der Akuthilfe und im Marleen Studio. Den Schlüssel erstellst du bei OpenAI unter
        „API keys“. Er wird nur serverseitig gespeichert.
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
        placeholder="sk-…"
        autoComplete="off"
        className="w-full border border-border bg-input p-2 text-sm"
      />

      <div className="flex flex-wrap gap-2">
        <button
          disabled={busy || value.trim().length < 20}
          onClick={() =>
            run(async () => {
              const r = await adminOpenAiSave({ data: { value: value.trim() } });
              setValue("");
              return `Schlüssel gespeichert · …${r.last4}`;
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
              const r = await adminOpenAiTest();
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
              await adminOpenAiDelete();
              return "Schlüssel gelöscht.";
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
