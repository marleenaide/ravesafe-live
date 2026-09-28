import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Loader2,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import {
  copilotApply,
  copilotPlan,
  type PlanResult,
  type PlannedProposal,
} from "@/lib/adminCopilot.functions";
import { categoryLabel, hasBlocker, RISK_LABEL } from "@/lib/copilotChecks";
import { checkPathForTarget } from "@/lib/adminChangePolicy";

export type GuidedPresetId = "text" | "publish" | "marleen" | "repair" | "design";

type GuidedPreset = {
  id: GuidedPresetId;
  label: string;
  hint: string;
  placeholder: string;
  instruction: string;
};

const PRESETS: GuidedPreset[] = [
  {
    id: "text",
    label: "Text ändern",
    hint: "Besuchertexte gezielt anpassen",
    placeholder: "Zum Beispiel: Auf der Startseite soll der Lead kürzer und direkter werden …",
    instruction:
      "Geführter Standard-Workflow: Ändere ausschließlich den beschriebenen Besuchertext. Nutze vorhandene Keys und schlage keine unnötigen Nebenänderungen vor.",
  },
  {
    id: "publish",
    label: "Seite veröffentlichen",
    hint: "Eine vorhandene Seite sichtbar schalten",
    placeholder: "Zum Beispiel: Schalte die Seite Aftercare wieder öffentlich frei.",
    instruction:
      "Geführter Standard-Workflow: Schalte nur die konkret genannte vorhandene Seite oder Funktion frei. Notfall- und Akutpfade dürfen niemals abgeschaltet oder verändert werden.",
  },
  {
    id: "marleen",
    label: "Marleen anpassen",
    hint: "Antwortstil oder Regeln verständlich ändern",
    placeholder: "Zum Beispiel: Marleen soll bei Fachfragen etwas ausführlicher antworten …",
    instruction:
      "Geführter Standard-Workflow: Ändere nur die ausdrücklich gewünschte öffentliche Marleen-Konfiguration. Behalte Harm-Reduction- und Notfall-Leitplanken unverändert bei.",
  },
  {
    id: "repair",
    label: "Fehler prüfen",
    hint: "Problem beschreiben und sicheren Fix vorschlagen lassen",
    placeholder: "Zum Beispiel: Auf /about wird der neue Text nicht angezeigt …",
    instruction:
      "Geführter Standard-Workflow: Analysiere das beschriebene Problem und schlage nur konkrete Änderungen vor, die mit den vorhandenen Admin-Tools sicher umsetzbar sind. Wenn dafür Entwicklerzugriff nötig ist, navigiere stattdessen in den passenden Bereich.",
  },
  {
    id: "design",
    label: "Design ändern",
    hint: "Farben, Rundung oder Darstellung anpassen",
    placeholder: "Zum Beispiel: Die Karten sollen etwas ruhiger und weniger rund wirken …",
    instruction:
      "Geführter Standard-Workflow: Ändere ausschließlich vorhandene Design-Tokens. Keine Inhalts-, Sicherheits- oder Funktionsänderungen.",
  },
];

type ApplyResult = { target: string; ok: boolean; error?: string };

function shortValue(value: string | null, max = 260) {
  if (!value) return "Noch kein Wert";
  return value.length > max ? `${value.slice(0, max)}…` : value;
}

export function AdminGuidedWorkflow({
  initialPreset = "text",
  initialTask = "",
  onOpenPro,
  onNavigate,
}: {
  initialPreset?: GuidedPresetId;
  initialTask?: string;
  onOpenPro: () => void;
  onNavigate: (target: "stats") => void;
}) {
  const [presetId, setPresetId] = useState<GuidedPresetId>(initialPreset);
  const [task, setTask] = useState(initialTask);
  const [planResult, setPlanResult] = useState<PlanResult | null>(null);
  const [selected, setSelected] = useState<Record<number, boolean>>({});
  const [lastPrompt, setLastPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [applyResults, setApplyResults] = useState<ApplyResult[] | null>(null);

  const preset = PRESETS.find((item) => item.id === presetId) ?? PRESETS[0]!;
  const chosen = useMemo(
    () => planResult?.proposals.filter((_, index) => selected[index]) ?? [],
    [planResult, selected],
  );
  const highestRisk = chosen.some((item) => item.risk === "high")
    ? "high"
    : chosen.some((item) => item.risk === "medium")
      ? "medium"
      : "low";

  function reset(nextPreset?: GuidedPresetId) {
    if (nextPreset) setPresetId(nextPreset);
    setTask("");
    setPlanResult(null);
    setSelected({});
    setLastPrompt("");
    setError(null);
    setApplyResults(null);
  }

  function buildPrompt() {
    return `${preset.instruction}\n\nAuftrag des Betreibers: ${task.trim()}`;
  }

  async function createPlan(choice?: string) {
    if (!task.trim()) return;
    setBusy(true);
    setError(null);
    setApplyResults(null);
    try {
      const prompt = buildPrompt();
      const result = await copilotPlan({
        data: {
          prompt,
          ...(choice ? { choice } : {}),
        },
      });
      const defaults: Record<number, boolean> = {};
      result.proposals.forEach((proposal, index) => {
        defaults[index] = !hasBlocker(proposal.issues) && proposal.risk !== "high";
      });
      setSelected(defaults);
      setPlanResult(result);
      setLastPrompt(prompt);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Vorschlag konnte nicht erstellt werden.");
    } finally {
      setBusy(false);
    }
  }

  async function apply() {
    if (!planResult || chosen.length === 0) return;
    if (chosen.some((proposal) => proposal.risk === "high")) {
      setError(
        "Änderungen mit hohem Risiko können im Standardmodus nicht veröffentlicht werden. Öffne dafür den Profi-Modus.",
      );
      return;
    }
    const medium = highestRisk === "medium";
    const confirmed = window.confirm(
      medium
        ? `Die Auswahl enthält Änderungen mit mittlerem Risiko. ${chosen.length} Änderung(en) jetzt veröffentlichen?`
        : `${chosen.length} geprüfte Änderung(en) jetzt veröffentlichen?`,
    );
    if (!confirmed) return;

    setBusy(true);
    setError(null);
    try {
      const result = await copilotApply({
        data: {
          prompt: lastPrompt,
          ...(planResult.changeSetId ? { changeSetId: planResult.changeSetId } : {}),
          approval: "confirmed",
          proposals: chosen.map((proposal) => ({
            tool: proposal.tool,
            target: proposal.target,
            old_value: proposal.old_value,
            new_value: proposal.new_value,
            summary: proposal.summary,
            reason: proposal.reason,
            risk: proposal.risk,
          })),
        },
      });
      setApplyResults(result.results);
      window.dispatchEvent(new Event("ravesafe-last-change"));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Veröffentlichen fehlgeschlagen.");
    } finally {
      setBusy(false);
    }
  }

  if (applyResults) {
    const failed = applyResults.filter((item) => !item.ok);
    const succeeded = applyResults.length - failed.length;
    return (
      <div className="space-y-4">
        <div className="border border-border bg-muted/20 p-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
            <div>
              <p className="text-sm font-semibold">Workflow abgeschlossen</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {succeeded} Änderung(en) veröffentlicht
                {failed.length ? `, ${failed.length} fehlgeschlagen` : "."}
              </p>
            </div>
          </div>
          {failed.length > 0 ? (
            <div className="mt-3 border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
              {failed.map((item) => (
                <p key={item.target}>
                  {item.target}: {item.error ?? "Unbekannter Fehler"}
                </p>
              ))}
            </div>
          ) : null}
          <p className="mt-3 text-xs text-muted-foreground">
            Die Änderung wurde protokolliert. „Letzte KI-Änderung“ oben bietet Prüfung und
            Rückgängig.
          </p>
          <button
            type="button"
            onClick={() => reset(presetId)}
            className="mt-4 inline-flex min-h-10 items-center gap-2 border border-border px-3 text-xs font-semibold hover:border-primary/50"
          >
            <RotateCcw className="h-4 w-4" /> Nächste Aufgabe
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <section className="border border-border bg-muted/10 p-4 space-y-3">
        <div>
          <p className="tag-label">Geführter Workflow</p>
          <h3 className="text-base font-semibold">Was soll RaveSafe für dich vorbereiten?</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Erst Vorschlag und Änderungsvorschau. Gespeichert wird erst nach deiner Freigabe.
          </p>
        </div>

        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {PRESETS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => reset(item.id)}
              aria-pressed={presetId === item.id}
              className={
                "min-h-20 border p-3 text-left transition-colors " +
                (presetId === item.id
                  ? "border-primary bg-primary/10"
                  : "border-border hover:border-primary/50")
              }
            >
              <span className="block text-xs font-semibold">{item.label}</span>
              <span className="mt-1 block text-[11px] leading-relaxed text-muted-foreground">
                {item.hint}
              </span>
            </button>
          ))}
        </div>

        <label className="block">
          <span className="text-xs font-semibold">Dein Ziel</span>
          <textarea
            value={task}
            onChange={(event) => setTask(event.target.value)}
            placeholder={preset.placeholder}
            rows={4}
            className="mt-2 w-full border border-border bg-background p-3 text-sm outline-none focus:border-primary"
          />
        </label>

        <button
          type="button"
          onClick={() => void createPlan()}
          disabled={busy || task.trim().length < 2}
          className="inline-flex min-h-11 items-center gap-2 bg-primary px-4 text-xs font-semibold text-primary-foreground disabled:opacity-50"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          {busy ? "RaveSafe prüft …" : "Vorschlag erstellen"}
        </button>
      </section>

      {error ? (
        <p className="border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
          {error}
        </p>
      ) : null}

      {planResult?.question ? (
        <section className="border border-border p-4">
          <p className="text-sm font-semibold">{planResult.question.question}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {planResult.question.options.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => void createPlan(option)}
                disabled={busy}
                className="min-h-10 border border-border px-3 text-xs hover:border-primary/50 disabled:opacity-50"
              >
                {option}
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {planResult?.navigation ? (
        <section className="border border-border p-4">
          <p className="text-sm font-semibold">Passender Bereich gefunden</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {planResult.navigation.reason ??
              "Dieser Auftrag gehört in einen bestehenden Admin-Bereich."}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {planResult.navigation.target === "stats" ? (
              <button
                type="button"
                onClick={() => onNavigate("stats")}
                className="min-h-10 bg-primary px-3 text-xs font-semibold text-primary-foreground"
              >
                Statistik öffnen
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenPro}
                className="min-h-10 border border-border px-3 text-xs font-semibold hover:border-primary/50"
              >
                Im Profi-Modus öffnen
              </button>
            )}
          </div>
        </section>
      ) : null}

      {planResult?.plan ? (
        <section className="border border-border p-4 space-y-3">
          <div>
            <p className="tag-label">1 · Plan</p>
            <h3 className="text-sm font-semibold">{planResult.plan.goal}</h3>
            {planResult.plan.interpretation ? (
              <p className="mt-1 text-xs text-muted-foreground">{planResult.plan.interpretation}</p>
            ) : null}
          </div>
          <ol className="space-y-1 text-xs text-muted-foreground">
            {planResult.plan.steps.map((step, index) => (
              <li key={`${index}-${step}`}>
                {index + 1}. {step}
              </li>
            ))}
          </ol>
          {planResult.plan.risks ? (
            <p className="border border-border bg-muted/20 p-2 text-[11px] text-muted-foreground">
              Risiko-Hinweis: {planResult.plan.risks}
            </p>
          ) : null}
        </section>
      ) : null}

      {planResult && planResult.proposals.length > 0 ? (
        <section className="border border-border p-4 space-y-3">
          <div>
            <p className="tag-label">2 · Änderungsvorschau</p>
            <h3 className="text-sm font-semibold">Noch nicht gespeichert</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Prüfe Vorher/Nachher. Blockierte und hohe Risiken können im Standardmodus nicht
              veröffentlicht werden.
            </p>
          </div>

          <div className="space-y-2">
            {planResult.proposals.map((proposal: PlannedProposal, index) => {
              const hasSafetyBlocker = hasBlocker(proposal.issues);
              const requiresPro = proposal.risk === "high";
              const blocked = hasSafetyBlocker || requiresPro;
              const checked = Boolean(selected[index]);
              const path = checkPathForTarget(proposal.target);
              return (
                <label
                  key={`${proposal.target}-${index}`}
                  className={
                    "block border p-3 " +
                    (blocked ? "border-destructive/40 bg-destructive/5" : "border-border")
                  }
                >
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={blocked}
                      onChange={(event) =>
                        setSelected((current) => ({ ...current, [index]: event.target.checked }))
                      }
                      className="mt-1 h-4 w-4"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold">{proposal.summary}</span>
                        <span className="border border-border px-2 py-0.5 text-[10px] text-muted-foreground">
                          {categoryLabel(proposal.target)}
                        </span>
                        <span className="border border-border px-2 py-0.5 text-[10px]">
                          Risiko: {RISK_LABEL[proposal.risk]}
                        </span>
                      </div>
                      <div className="mt-3 grid gap-2 md:grid-cols-2">
                        <div className="bg-muted/20 p-2">
                          <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                            Vorher
                          </span>
                          <p className="mt-1 whitespace-pre-wrap break-words text-[11px]">
                            {shortValue(proposal.old_value)}
                          </p>
                        </div>
                        <div className="bg-primary/5 p-2">
                          <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-primary">
                            Nachher
                          </span>
                          <p className="mt-1 whitespace-pre-wrap break-words text-[11px]">
                            {shortValue(proposal.new_value)}
                          </p>
                        </div>
                      </div>
                      {requiresPro ? (
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border border-amber-500/30 bg-amber-500/10 p-2">
                          <p className="text-[11px] text-amber-400">
                            Hohes Risiko: Im Standardmodus nur prüfen, nicht veröffentlichen.
                          </p>
                          <button
                            type="button"
                            onClick={(event) => {
                              event.preventDefault();
                              onOpenPro();
                            }}
                            className="min-h-9 border border-amber-500/40 px-2 text-[11px] font-semibold text-amber-300"
                          >
                            In Profi prüfen
                          </button>
                        </div>
                      ) : null}
                      {proposal.issues.map((issue, issueIndex) => (
                        <p
                          key={`${issue.stage ?? "issue"}-${issueIndex}`}
                          className={
                            "mt-2 flex items-start gap-1.5 text-[11px] " +
                            (issue.level === "block"
                              ? "text-destructive"
                              : issue.level === "warn"
                                ? "text-amber-400"
                                : "text-muted-foreground")
                          }
                        >
                          <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                          {issue.message}
                        </p>
                      ))}
                      <a
                        href={path}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-2 inline-flex items-center gap-1 text-[11px] underline"
                      >
                        Aktuelle Seite öffnen <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  </div>
                </label>
              );
            })}
          </div>

          <div className="border-t border-border pt-3">
            <p className="tag-label">3 · Freigabe</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {chosen.length
                ? `${chosen.length} Änderung(en) ausgewählt · höchstes Risiko: ${RISK_LABEL[highestRisk]}`
                : "Wähle mindestens eine nicht blockierte Änderung aus."}
            </p>
            <button
              type="button"
              onClick={() => void apply()}
              disabled={busy || chosen.length === 0}
              className="mt-3 inline-flex min-h-11 items-center gap-2 bg-primary px-4 text-xs font-semibold text-primary-foreground disabled:opacity-50"
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
              {busy ? "Wird veröffentlicht …" : "Auswahl veröffentlichen"}
            </button>
          </div>
        </section>
      ) : null}

      {planResult &&
      !planResult.question &&
      !planResult.navigation &&
      planResult.proposals.length === 0 ? (
        <section className="border border-border p-4">
          <p className="text-sm font-semibold">Noch keine konkrete Änderung ableitbar</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Formuliere das Ziel genauer oder öffne den vollständigen Profi-Copilot für Analyse,
            Diagnose und Code-Aufgaben.
          </p>
          <button
            type="button"
            onClick={onOpenPro}
            className="mt-3 min-h-10 border border-border px-3 text-xs font-semibold hover:border-primary/50"
          >
            Profi-Copilot öffnen
          </button>
        </section>
      ) : null}
    </div>
  );
}
