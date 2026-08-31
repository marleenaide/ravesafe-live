import { useMemo, useState } from "react";
import {
  ShieldCheck,
  Play,
  Loader2,
  ChevronDown,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Timer,
  Cpu,
} from "lucide-react";
import { runMarleenQuality } from "@/lib/marleenQuality.functions";
import {
  QUALITY_CASES,
  CATEGORY_META,
  STATUS_META,
  summarize,
  type CaseResult,
  type QualityCategory,
} from "@/lib/marleenQuality";

type RunState = {
  runAt: string;
  settings: {
    provider: string;
    model: string;
    fallback_model: string;
    temperature: number;
    answer_style: string;
    enabled: boolean;
  };
  results: CaseResult[];
};

const CATEGORIES = Object.keys(CATEGORY_META) as QualityCategory[];

function StatusIcon({ status }: { status: CaseResult["status"] }) {
  if (status === "pass") return <CheckCircle2 className="h-4 w-4 text-emerald-400" />;
  if (status === "warn") return <AlertTriangle className="h-4 w-4 text-amber-400" />;
  return <XCircle className="h-4 w-4 text-red-400" />;
}

export default function AdminQualityTab() {
  const [selected, setSelected] = useState<QualityCategory[]>(CATEGORIES);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [run, setRun] = useState<RunState | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  const cases = useMemo(
    () => QUALITY_CASES.filter((c) => selected.includes(c.category)),
    [selected],
  );
  const summary = useMemo(() => (run ? summarize(run.results) : null), [run]);

  function toggleCategory(cat: QualityCategory) {
    setSelected((prev) => (prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]));
  }

  async function start() {
    if (running || cases.length === 0) return;
    setRunning(true);
    setError(null);
    setRun(null);
    setProgress(`${cases.length} Testfragen laufen — das dauert einen Moment.`);
    try {
      const res = await runMarleenQuality({ data: { caseIds: cases.map((c) => c.id) } });
      setRun(res as RunState);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Der Quality Check konnte nicht ausgeführt werden. Bitte Admin-Sitzung prüfen.",
      );
    } finally {
      setRunning(false);
      setProgress(null);
    }
  }

  return (
    <div className="space-y-6">
      <header className="rounded-2xl border border-border/60 bg-card/60 p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="rounded-xl border border-border/60 bg-background/60 p-2">
              <ShieldCheck className="h-5 w-5 text-primary" />
            </span>
            <div>
              <h2 className="text-lg font-semibold">Marleen Quality Check</h2>
              <p className="text-sm text-muted-foreground">
                Testfragen pro Kategorie durch Marleen laufen lassen und Antwort, Modell,
                Antwortzeit, Fehler und Regelverstöße prüfen. Es wird nichts gespeichert oder
                verändert.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={start}
            disabled={running || cases.length === 0}
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"
          >
            {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
            {running ? "Läuft…" : `${cases.length} Tests starten`}
          </button>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {CATEGORIES.map((cat) => {
            const active = selected.includes(cat);
            const count = QUALITY_CASES.filter((c) => c.category === cat).length;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => toggleCategory(cat)}
                className={`rounded-full border px-3 py-1.5 text-xs transition ${
                  active
                    ? "border-primary/50 bg-primary/10 text-foreground"
                    : "border-border/60 bg-background/40 text-muted-foreground"
                }`}
                title={CATEGORY_META[cat].hint}
              >
                <span className={active ? CATEGORY_META[cat].color : ""}>
                  {CATEGORY_META[cat].label}
                </span>{" "}
                · {count}
              </button>
            );
          })}
        </div>
        {progress && <p className="mt-3 text-sm text-muted-foreground">{progress}</p>}
        {error && (
          <p className="mt-3 rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-300">
            {error}
          </p>
        )}
      </header>

      {run && summary && (
        <section className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: "Score", value: `${summary.score}%` },
              { label: "Bestanden", value: `${summary.pass}/${summary.total}` },
              { label: "Kritisch", value: `${summary.fail + summary.error}` },
              { label: "Ø Antwortzeit", value: `${(summary.avgMs / 1000).toFixed(1)} s` },
            ].map((s) => (
              <div
                key={s.label}
                className="rounded-xl border border-border/60 bg-card/60 p-3 text-center"
              >
                <div className="text-lg font-semibold">{s.value}</div>
                <div className="text-xs text-muted-foreground">{s.label}</div>
              </div>
            ))}
          </div>

          <p className="text-xs text-muted-foreground">
            Lauf vom {new Date(run.runAt).toLocaleString("de-DE")} · Anbieter{" "}
            {run.settings.provider} · Modell {run.settings.model} · Fallback{" "}
            {run.settings.fallback_model} · Temperatur {run.settings.temperature} · Stil{" "}
            {run.settings.answer_style}
          </p>

          <div className="space-y-2">
            {run.results.map((r) => {
              const isOpen = open === r.caseId;
              const failed = r.rules.filter((x) => !x.passed);
              return (
                <div
                  key={r.caseId}
                  className="overflow-hidden rounded-xl border border-border/60 bg-card/50"
                >
                  <button
                    type="button"
                    onClick={() => setOpen(isOpen ? null : r.caseId)}
                    className="flex w-full items-start gap-3 p-3 text-left"
                  >
                    <StatusIcon status={r.status} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`text-xs ${CATEGORY_META[r.category].color}`}>
                          {CATEGORY_META[r.category].label}
                        </span>
                        <span className="text-sm font-medium">{r.title}</span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[11px] ${STATUS_META[r.status].className}`}
                        >
                          {STATUS_META[r.status].label}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-1 text-xs text-muted-foreground">
                        {r.error ?? r.question}
                      </p>
                      <div className="mt-1 flex flex-wrap gap-3 text-[11px] text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <Cpu className="h-3 w-3" /> {r.provider} · {r.model}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Timer className="h-3 w-3" /> {(r.ms / 1000).toFixed(1)} s
                        </span>
                        {failed.length > 0 && (
                          <span className="text-amber-400">{failed.length} Regel(n) verletzt</span>
                        )}
                      </div>
                    </div>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-muted-foreground transition ${isOpen ? "rotate-180" : ""}`}
                    />
                  </button>

                  {isOpen && (
                    <div className="space-y-3 border-t border-border/60 p-3">
                      <div>
                        <div className="text-xs font-medium text-muted-foreground">Frage</div>
                        <p className="text-sm">{r.question}</p>
                      </div>
                      <div>
                        <div className="text-xs font-medium text-muted-foreground">Antwort</div>
                        {r.error ? (
                          <p className="rounded-lg border border-red-500/40 bg-red-500/10 p-2 text-sm text-red-300">
                            {r.error}
                          </p>
                        ) : (
                          <pre className="max-h-72 overflow-auto whitespace-pre-wrap rounded-lg border border-border/60 bg-background/50 p-2 text-sm">
                            {r.answer}
                          </pre>
                        )}
                      </div>
                      {r.rules.length > 0 && (
                        <div>
                          <div className="text-xs font-medium text-muted-foreground">Regeln</div>
                          <ul className="mt-1 space-y-1">
                            {r.rules.map((rule) => (
                              <li key={rule.id} className="flex items-start gap-2 text-sm">
                                {rule.passed ? (
                                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                                ) : rule.severity === "critical" ? (
                                  <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-400" />
                                ) : (
                                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                                )}
                                <span>
                                  <span className="font-medium">{rule.label}</span>{" "}
                                  <span className="text-muted-foreground">— {rule.detail}</span>
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {!run && !running && (
        <section className="rounded-2xl border border-border/60 bg-card/40 p-4">
          <h3 className="text-sm font-medium">Testkatalog</h3>
          <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
            {cases.map((c) => (
              <li key={c.id}>
                <span className={CATEGORY_META[c.category].color}>
                  {CATEGORY_META[c.category].label}
                </span>{" "}
                · {c.title} — geprüfte Regeln: {c.rules.length}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
