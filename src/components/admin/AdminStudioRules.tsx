import { useEffect, useMemo, useState } from "react";
import { BookOpenCheck, Save } from "lucide-react";
import { studioCreatePromptVersion, studioListPrompts } from "@/lib/marleenStudio.functions";

type Scope = "coding" | "design" | "content" | "quality";
type PromptVersion = {
  id: string;
  scope: string;
  version: number;
  name: string;
  prompt: string;
  active: boolean;
  created_at: string;
};

const LABELS: Record<Scope, string> = {
  coding: "Code",
  design: "Design",
  content: "Inhalte",
  quality: "Qualität & Release",
};

export function AdminStudioRules() {
  const [versions, setVersions] = useState<PromptVersion[]>([]);
  const [scope, setScope] = useState<Scope>("coding");
  const [name, setName] = useState("");
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const active = useMemo(
    () => versions.find((item) => item.scope === scope && item.active),
    [scope, versions],
  );

  async function load() {
    const rows = await studioListPrompts();
    setVersions(rows as PromptVersion[]);
  }

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    setName(active?.name ?? `${LABELS[scope]} Regeln`);
    setPrompt(active?.prompt ?? "");
  }, [active, scope]);

  async function save() {
    if (prompt.trim().length < 20) return;
    setBusy(true);
    setMessage(null);
    try {
      const created = await studioCreatePromptVersion({
        data: { scope, name: name.trim(), prompt: prompt.trim(), activate: true },
      });
      setMessage(`${LABELS[scope]} Version ${created.version} ist jetzt aktiv.`);
      await load();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Regeln konnten nicht gespeichert werden.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="glass rounded-2xl p-4 space-y-3">
      <div className="flex items-start gap-3">
        <BookOpenCheck className="mt-0.5 h-5 w-5 text-primary" />
        <div>
          <h3 className="text-sm font-semibold">Versionierte Studio-Regeln</h3>
          <p className="text-xs text-muted-foreground">
            Eigene Regeln je Arbeitsbereich speichern. Frühere Versionen bleiben nachvollziehbar.
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {(Object.keys(LABELS) as Scope[]).map((item) => (
          <button
            key={item}
            onClick={() => setScope(item)}
            className={`rounded-full px-3 py-1 text-[11px] ${scope === item ? "bg-primary text-primary-foreground" : "glass text-muted-foreground"}`}
          >
            {LABELS[item]}
          </button>
        ))}
      </div>
      <input
        value={name}
        onChange={(event) => setName(event.target.value)}
        aria-label="Name der Regelversion"
        className="min-h-11 w-full rounded-xl bg-background/60 px-3 text-sm ring-1 ring-border"
      />
      <textarea
        value={prompt}
        onChange={(event) => setPrompt(event.target.value)}
        rows={6}
        aria-label="Studio-Regeln"
        className="w-full resize-y rounded-xl bg-background/60 p-3 text-sm ring-1 ring-border"
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] text-muted-foreground">
          {active ? `Aktiv: Version ${active.version}` : "Noch keine aktive Version"} ·{" "}
          {versions.filter((item) => item.scope === scope).length} gespeichert
        </span>
        <button
          onClick={() => void save()}
          disabled={busy || name.trim().length < 2 || prompt.trim().length < 20}
          className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-primary px-4 text-xs font-medium text-primary-foreground disabled:opacity-50"
        >
          <Save className="h-4 w-4" /> Neue Version aktivieren
        </button>
      </div>
      {message && <p className="text-xs text-primary">{message}</p>}
    </section>
  );
}
