import { useCallback, useEffect, useState } from "react";
import { Brain, RefreshCw, Play, Search, Trash2, ShieldCheck } from "lucide-react";
import {
  trainingStatus,
  trainingRun,
  trainingClear,
  trainingSearch,
  type TrainingSource,
  type TrainingStatus,
  type KnowledgeHit,
} from "@/lib/aiTraining.functions";

const SOURCES: { id: TrainingSource; label: string; hint: string }[] = [
  { id: "substance", label: "Substanzdatenbank", hint: "Wirkung, Dosis, Warnungen, Quellen" },
  {
    id: "mix",
    label: "Mischkonsum-Bewertungen",
    hint: "Riskante Kombis mit Mechanismus & Evidenz",
  },
  {
    id: "safety",
    label: "Safer Use & Drug-Checking",
    hint: "Aftercare, Reagenztests, Anlaufstellen",
  },
  { id: "site_content", label: "Infotexte", hint: "Redaktionelle Seiteninhalte" },
  { id: "ui_text", label: "UI-Texte", hint: "Labels und Hinweise der Oberfläche" },
  { id: "post", label: "Erfahrungsberichte", hint: "Veröffentlichte Beiträge" },
];

export function AdminTrainingPanel() {
  const [status, setStatus] = useState<TrainingStatus | null>(null);
  const [picked, setPicked] = useState<Record<TrainingSource, boolean>>({
    substance: true,
    mix: true,
    safety: true,
    site_content: true,
    ui_text: false,
    post: true,
  });

  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<KnowledgeHit[] | null>(null);

  const load = useCallback(async () => {
    try {
      setStatus(await trainingStatus());
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Status konnte nicht geladen werden.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const selected = SOURCES.filter((s) => picked[s.id]).map((s) => s.id);

  async function start() {
    if (selected.length === 0 || busy) return;
    setBusy(true);
    setErr(null);
    setMsg(null);
    let embedded = 0;
    try {
      for (let round = 0; round < 200; round++) {
        const res = await trainingRun({ data: { sources: selected, limit: 20 } });
        embedded += res.embedded;
        setProgress(
          `${embedded} Abschnitte gelernt · ${res.remaining} offen${res.removed ? ` · ${res.removed} veraltete entfernt` : ""}`,
        );
        if (res.done) break;
      }
      setMsg(
        `Training abgeschlossen — ${embedded} Abschnitte aktualisiert. Keine App-Inhalte verändert.`,
      );
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Training fehlgeschlagen.");
    } finally {
      setProgress(null);
      setBusy(false);
      void load();
    }
  }

  async function clear() {
    if (selected.length === 0 || busy) return;
    if (!window.confirm("Gelerntes Wissen der gewählten Quellen löschen?")) return;
    setBusy(true);
    setErr(null);
    try {
      const res = await trainingClear({ data: { sources: selected } });
      setMsg(`${res.removed} Wissensabschnitte gelöscht.`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Löschen fehlgeschlagen.");
    } finally {
      setBusy(false);
      void load();
    }
  }

  async function test() {
    if (query.trim().length < 2 || busy) return;
    setBusy(true);
    setErr(null);
    setHits(null);
    try {
      const res = await trainingSearch({ data: { query: query.trim() } });
      if (res.error) setErr(res.error);
      setHits(res.hits);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Test fehlgeschlagen.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-border bg-card p-4">
        <div className="flex items-start gap-3">
          <Brain className="mt-0.5 h-5 w-5 text-primary" />
          <div>
            <h3 className="font-semibold">Marleen-Training</h3>
            <p className="text-sm text-muted-foreground">
              Marleen lernt die RaveSafe-Inhalte als durchsuchbares Wissen. Der Vorgang liest die
              App-Daten nur — es werden keine Substanzdaten, Texte oder Einstellungen verändert.
            </p>
          </div>
        </div>
        <p className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
          <ShieldCheck className="h-3.5 w-3.5" /> Schreibt ausschliesslich in den Wissensindex.
        </p>
      </div>

      <div className="rounded-xl border border-border bg-card p-4">
        <div className="mb-3 flex items-center justify-between">
          <h4 className="text-sm font-semibold">Wissensquellen</h4>
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1 text-xs hover:bg-muted"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Status
          </button>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {SOURCES.map((s) => {
            const st = status?.perSource.find((p) => p.source === s.id);
            return (
              <label
                key={s.id}
                className="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-3 hover:bg-muted/50"
              >
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={picked[s.id]}
                  onChange={(e) => setPicked((p) => ({ ...p, [s.id]: e.target.checked }))}
                />
                <span className="min-w-0">
                  <span className="block text-sm font-medium">{s.label}</span>
                  <span className="block text-xs text-muted-foreground">{s.hint}</span>
                  <span className="mt-1 block text-xs text-muted-foreground">
                    {st ? `${st.indexed} gelernt · ${st.pending} offen` : "—"}
                  </span>
                </span>
              </label>
            );
          })}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy || selected.length === 0}
            onClick={() => void start()}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"
          >
            <Play className="h-4 w-4" /> Training starten
          </button>
          <button
            type="button"
            disabled={busy || selected.length === 0}
            onClick={() => void clear()}
            className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm hover:bg-muted disabled:opacity-50"
          >
            <Trash2 className="h-4 w-4" /> Wissen löschen
          </button>
          {status && (
            <span className="text-xs text-muted-foreground">
              Gesamt: {status.total} Abschnitte · {status.pending} offen
              {status.lastUpdated
                ? ` · zuletzt ${new Date(status.lastUpdated).toLocaleString("de-DE")}`
                : ""}
            </span>
          )}
        </div>
        {progress && <p className="mt-2 text-xs text-muted-foreground">{progress}</p>}
      </div>

      <div className="rounded-xl border border-border bg-card p-4">
        <h4 className="mb-2 text-sm font-semibold">Wissenstest</h4>
        <p className="mb-3 text-xs text-muted-foreground">
          Prüfe, welche Abschnitte Marleen zu einer Frage findet. Rein lesend.
        </p>
        <div className="flex gap-2">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void test();
            }}
            placeholder="z. B. Ketamin und Alkohol zusammen"
            className="min-w-0 flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm"
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => void test()}
            className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm hover:bg-muted disabled:opacity-50"
          >
            <Search className="h-4 w-4" /> Testen
          </button>
        </div>
        {hits && hits.length === 0 && (
          <p className="mt-3 text-sm text-muted-foreground">
            Keine Treffer — evtl. noch nicht trainiert.
          </p>
        )}
        {hits && hits.length > 0 && (
          <ul className="mt-3 space-y-2">
            {hits.map((h, i) => (
              <li key={`${h.source_id}-${i}`} className="rounded-lg border border-border p-3">
                <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span className="font-medium text-foreground">{h.title}</span>
                  <span>{Math.round(h.similarity * 100)} % Treffer</span>
                </div>
                <p className="mt-1 line-clamp-4 whitespace-pre-wrap text-xs text-muted-foreground">
                  {h.content}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>

      {err && (
        <p className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
          {err}
        </p>
      )}
      {msg && (
        <p className="rounded-lg border border-border bg-muted/50 p-3 text-sm text-muted-foreground">
          {msg}
        </p>
      )}
    </div>
  );
}
