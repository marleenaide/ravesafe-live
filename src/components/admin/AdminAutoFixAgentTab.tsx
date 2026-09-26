import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Bot,
  Check,
  CheckCircle2,
  Play,
  RefreshCw,
  ShieldCheck,
  Terminal,
  XCircle,
} from "lucide-react";
import {
  copilotApply,
  copilotPlan,
  copilotSelfCheck,
  type CheckResult,
  type PlanResult,
  type PlannedProposal,
} from "@/lib/adminCopilot.functions";
import { hasBlocker, RISK_LABEL, type RiskLevel } from "@/lib/copilotChecks";

const DEFAULT_PROMPT =
  "Führe einen präzisen RaveSafe Health Check durch. Belege jedes Problem mit betroffenem Systembereich, Ursache, Risiko und konkretem Fix. Nichts behaupten, was nicht aus dem verfügbaren Systemzustand ableitbar ist.";

const STATUS_CLASS: Record<CheckResult["status"], string> = {
  ok: "bg-primary/15 text-primary",
  warn: "bg-amber-500/15 text-amber-400",
  fail: "bg-destructive/15 text-destructive",
};

const RISK_CLASS: Record<RiskLevel, string> = {
  low: "bg-primary/15 text-primary",
  medium: "bg-amber-500/15 text-amber-400",
  high: "bg-destructive/15 text-destructive",
};

type LogEntry = {
  id: string;
  text: string;
  tone?: "normal" | "ok" | "warn" | "error";
};

export function AdminAutoFixAgentTab() {
  const [checks, setChecks] = useState<CheckResult[]>([]);
  const [proposals, setProposals] = useState<PlannedProposal[]>([]);
  const [plan, setPlan] = useState<PlanResult["plan"]>(null);
  const [selected, setSelected] = useState<Record<number, boolean>>({});
  const [prompt, setPrompt] = useState(DEFAULT_PROMPT);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [busy, setBusy] = useState(false);
  const [sessionOk, setSessionOk] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const chosen = useMemo(
    () =>
      proposals.filter(
        (_, index) => selected[index] && !hasBlocker(proposals[index]?.issues ?? []),
      ),
    [proposals, selected],
  );
  const needsConfirmation = chosen.some((p) => p.risk !== "low");
  const hasHighRisk = chosen.some((p) => p.risk === "high");

  function log(text: string, tone: LogEntry["tone"] = "normal") {
    setLogs((prev) => [...prev.slice(-19), { id: crypto.randomUUID(), text, tone }]);
  }

  async function runChecks() {
    setBusy(true);
    setError(null);
    log("Checks werden geladen…");
    try {
      const result = await copilotSelfCheck();
      if (result === null) {
        setSessionOk(false);
        throw new Error("Admin-Sitzung abgelaufen.");
      }
      setSessionOk(true);
      setChecks(result);
      const failed = result.filter((c) => c.status === "fail").length;
      const warnings = result.filter((c) => c.status === "warn").length;
      log(
        failed
          ? `Checklauf beendet · ${failed} Fehler · ${warnings} Hinweise`
          : `Checklauf beendet · ${warnings} Hinweise · keine harten Fehler`,
        failed ? "error" : warnings ? "warn" : "ok",
      );
    } catch (e) {
      const message = e instanceof Error ? e.message : "Checklauf fehlgeschlagen.";
      setError(message);
      log(message, "error");
    } finally {
      setBusy(false);
    }
  }

  async function runAutonomousCycle() {
    setBusy(true);
    setError(null);
    setProposals([]);
    setSelected({});
    setPlan(null);
    log("Autonomer Ops-Zyklus gestartet…");

    try {
      const initial = await copilotSelfCheck();
      if (initial === null) {
        setSessionOk(false);
        throw new Error("Admin-Sitzung abgelaufen.");
      }
      setSessionOk(true);
      setChecks(initial);

      const hardFailures = initial.filter((check) => check.status === "fail");
      if (hardFailures.length) {
        log(
          `Autonomie pausiert · ${hardFailures.length} harte Fehler zuerst manuell prüfen`,
          "warn",
        );
        return;
      }

      log("Health Check sauber genug · Diagnose wird erstellt…");
      const result = await copilotPlan({ data: { prompt: prompt.trim() || DEFAULT_PROMPT } });
      if (result === null) {
        setSessionOk(false);
        throw new Error("Admin-Sitzung abgelaufen.");
      }
      setPlan(result.plan);
      setProposals(result.proposals);

      const lowRisk = result.proposals.filter(
        (proposal) => proposal.risk === "low" && !hasBlocker(proposal.issues),
      );
      if (!lowRisk.length) {
        log(
          result.proposals.length
            ? "Keine sichere Low-Risk-Änderung gefunden · manuelle Freigabe nötig"
            : "Keine Änderung erforderlich.",
          result.proposals.length ? "warn" : "ok",
        );
        return;
      }

      log(`${lowRisk.length} Low-Risk-Fix(s) sicher genug · wende automatisch an…`, "ok");
      const applied = await copilotApply({
        data: {
          prompt: prompt.trim() || DEFAULT_PROMPT,
          approval: "auto-low",
          proposals: lowRisk.map((proposal) => ({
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
      const failed = applied.results.filter((item) => !item.ok);
      log(
        failed.length
          ? `Autofix: ${applied.results.length - failed.length} erfolgreich · ${failed.length} fehlgeschlagen`
          : `Autofix: ${applied.results.length} Low-Risk-Fix(s) angewendet`,
        failed.length ? "warn" : "ok",
      );

      log("Retest und Verifikation laufen…");
      const retest = await copilotSelfCheck();
      if (retest === null) {
        setSessionOk(false);
        throw new Error("Admin-Sitzung während des Retests abgelaufen.");
      }
      setChecks(retest);
      const remaining = retest.filter((check) => check.status === "fail").length;
      log(
        remaining
          ? `Retest: ${remaining} harte Fehler weiterhin vorhanden`
          : "Retest: keine harten Fehler erkannt",
        remaining ? "warn" : "ok",
      );
      setProposals([]);
      setSelected({});
    } catch (e) {
      const message = e instanceof Error ? e.message : "Autonomer Ops-Zyklus fehlgeschlagen.";
      setError(message);
      log(message, "error");
    } finally {
      setBusy(false);
    }
  }

  async function prepareFixes() {
    const text = prompt.trim() || DEFAULT_PROMPT;
    setBusy(true);
    setError(null);
    setProposals([]);
    setSelected({});
    setPlan(null);
    log("Systemzustand und Risiken werden analysiert…");
    try {
      const result = await copilotPlan({
        data: { prompt: text },
      });
      if (!result) {
        setSessionOk(false);
        throw new Error("Admin-Sitzung abgelaufen.");
      }
      setSessionOk(true);
      setPlan(result.plan);
      setProposals(result.proposals);
      const next: Record<number, boolean> = {};
      result.proposals.forEach((proposal, index) => {
        next[index] = !hasBlocker(proposal.issues) && proposal.risk === "low";
      });
      setSelected(next);
      log(
        result.proposals.length
          ? `${result.proposals.length} geprüfte Fix-Vorschläge erstellt`
          : "Keine konkrete Änderung vorgeschlagen.",
        result.proposals.length ? "ok" : "warn",
      );
    } catch (e) {
      const message = e instanceof Error ? e.message : "Analyse fehlgeschlagen.";
      setError(message);
      log(message, "error");
    } finally {
      setBusy(false);
    }
  }

  async function applyFixes(approval: "auto-low" | "confirmed") {
    if (!chosen.length) return;
    if (
      approval === "confirmed" &&
      !window.confirm(
        hasHighRisk
          ? "Die Auswahl enthält hohes Risiko. Änderungen nur nach ausdrücklicher Freigabe anwenden?"
          : "Die Auswahl enthält mittleres Risiko. Änderungen jetzt anwenden?",
      )
    ) {
      return;
    }

    setBusy(true);
    setError(null);
    log(`${chosen.length} Fix${chosen.length === 1 ? "" : "es"} werden angewendet…`);
    try {
      const result = await copilotApply({
        data: {
          prompt: prompt.trim() || DEFAULT_PROMPT,
          approval,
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
      const failed = result.results.filter((item) => !item.ok);
      if (failed.length) {
        log(
          `Fixlauf beendet · ${result.results.length - failed.length} erfolgreich · ${failed.length} fehlgeschlagen`,
          "error",
        );
      } else {
        log("Fixlauf erfolgreich abgeschlossen.", "ok");
      }
      setProposals([]);
      setSelected({});

      log("Retest wird ausgeführt…");
      const retest = await copilotSelfCheck();
      if (retest === null) {
        setSessionOk(false);
        throw new Error("Admin-Sitzung während des Retests abgelaufen.");
      }
      setChecks(retest);
      const remaining = retest.filter((c) => c.status === "fail").length;
      log(
        remaining
          ? `Retest: ${remaining} Fehler weiterhin vorhanden`
          : "Retest: keine harten Fehler erkannt",
        remaining ? "warn" : "ok",
      );
    } catch (e) {
      const message = e instanceof Error ? e.message : "Fixlauf fehlgeschlagen.";
      setError(message);
      log(message, "error");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    void runChecks();
    // Initialer Check bewusst nur beim Öffnen des Tabs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!sessionOk) {
    return (
      <div className="glass rounded-2xl p-4 text-sm text-muted-foreground">
        Admin-Sitzung abgelaufen — bitte neu anmelden.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <section className="glass rounded-2xl p-4 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="rounded-xl bg-primary/15 p-2 text-primary">
              <Bot className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold">RaveSafe Ops · AutoFix Agent</h2>
              <p className="text-xs text-muted-foreground">
                Interner RaveSafe-Ops-Agent. Kein Floot-iframe und kein externer Agent-Server
                erforderlich. Die sicheren Admin-Funktionen und KI-Zugänge bleiben innerhalb der
                RaveSafe-Infrastruktur.
              </p>
            </div>
          </div>
          <span className="rounded-full bg-primary/15 px-2.5 py-1 text-[10px] font-semibold text-primary">
            NATIVE · READY
          </span>
        </div>

        <div className="grid gap-2 sm:grid-cols-4 text-[11px]">
          <div className="rounded-xl bg-background/50 p-3">
            <Play className="mb-1 h-4 w-4 text-primary" />
            Checks laden
          </div>
          <div className="rounded-xl bg-background/50 p-3">
            <ShieldCheck className="mb-1 h-4 w-4 text-primary" />
            Risiko bewerten
          </div>
          <div className="rounded-xl bg-background/50 p-3">
            <Bot className="mb-1 h-4 w-4 text-primary" />
            Fix + Retest
          </div>
          <div className="rounded-xl bg-background/50 p-3">
            <AlertTriangle className="mb-1 h-4 w-4 text-amber-500" />
            Production nur nach Freigabe
          </div>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="glass rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">Agent-Auftrag</h3>
            <button
              type="button"
              onClick={() => void runChecks()}
              disabled={busy}
              className="inline-flex min-h-10 items-center gap-2 rounded-xl glass px-3 text-xs disabled:opacity-50"
            >
              <RefreshCw className="h-4 w-4" /> Checks neu laden
            </button>
          </div>
          <textarea
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            rows={4}
            className="w-full rounded-xl bg-background/60 p-3 text-sm outline-none ring-1 ring-border focus:ring-primary"
            placeholder="Was soll der Agent prüfen oder verbessern?"
            aria-label="AutoFix Auftrag"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void runAutonomousCycle()}
              disabled={busy}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50"
            >
              <Bot className="h-4 w-4" /> Ops-Zyklus starten · Low-Risk
            </button>
            <button
              type="button"
              onClick={() => void prepareFixes()}
              disabled={busy}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl glass px-4 text-sm disabled:opacity-50"
            >
              <ShieldCheck className="h-4 w-4" /> Nur analysieren
            </button>
          </div>
        </div>

        <div className="glass rounded-2xl p-4 space-y-3">
          <h3 className="text-sm font-semibold">Systemstatus</h3>
          <div className="grid gap-1.5">
            {checks.map((check) => (
              <div
                key={check.id}
                className="flex items-center justify-between gap-2 rounded-lg bg-background/50 px-2.5 py-2 text-[11px]"
              >
                <span className="truncate">{check.label}</span>
                <span className={`shrink-0 rounded-full px-2 py-0.5 ${STATUS_CLASS[check.status]}`}>
                  {check.status === "ok" ? "OK" : check.status === "warn" ? "Hinweis" : "Fehler"}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="glass rounded-2xl p-4 space-y-3">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <Terminal className="h-4 w-4" /> Live-Protokoll
        </h3>
        {logs.length ? (
          <div className="space-y-1 rounded-xl bg-background/50 p-3 font-mono text-[11px]">
            {logs.map((entry) => (
              <div
                key={entry.id}
                className={
                  entry.tone === "error"
                    ? "text-destructive"
                    : entry.tone === "warn"
                      ? "text-amber-400"
                      : entry.tone === "ok"
                        ? "text-primary"
                        : "text-muted-foreground"
                }
              >
                › {entry.text}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">Noch kein Lauf gestartet.</p>
        )}
      </section>

      {plan && (
        <section className="glass rounded-2xl p-4 space-y-3">
          <h3 className="text-sm font-semibold">Diagnoseplan</h3>
          <p className="text-xs text-muted-foreground">{plan.goal}</p>
          {plan.interpretation && <p className="text-xs">Interpretation: {plan.interpretation}</p>}
          {plan.confidence && (
            <p className="text-xs">
              Evidenzgrad: <strong>{plan.confidence.toUpperCase()}</strong>
            </p>
          )}
          {plan.evidence?.length ? (
            <div className="space-y-1 text-xs text-muted-foreground">
              <span className="font-medium text-foreground">Evidenz</span>
              <ul className="ml-4 list-disc space-y-1">
                {plan.evidence.map((item, index) => (\n                  <li key={index}>{item}</li>\n                ))}
              </ul>
            </div>
          ) : null}
          {plan.steps?.length ? (
            <ol className="ml-4 list-decimal space-y-1 text-xs text-muted-foreground">
              {plan.steps.map((step, index) => (
                <li key={index}>{step}</li>
              ))}
            </ol>
          ) : null}
          {plan.risks && <p className="text-xs text-amber-400">Risiko: {plan.risks}</p>}
          {plan.test && <p className="text-xs text-primary">Test: {plan.test}</p>}
        </section>
      )}

      {proposals.length > 0 && (
        <section className="glass rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">Fix-Vorschläge</h3>
            <span className="text-[11px] text-muted-foreground">{chosen.length} ausgewählt</span>
          </div>

          <div className="space-y-2">
            {proposals.map((proposal, index) => {
              const blocked = hasBlocker(proposal.issues);
              return (
                <label
                  key={`${proposal.target}-${index}`}
                  className="block rounded-xl bg-background/50 p-3"
                >
                  <div className="flex items-start gap-2">
                    <input
                      type="checkbox"
                      checked={!!selected[index] && !blocked}
                      disabled={blocked}
                      onChange={(event) =>
                        setSelected((prev) => ({ ...prev, [index]: event.target.checked }))
                      }
                      className="mt-1 h-4 w-4"
                      aria-label={`${proposal.target} auswählen`}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold">{proposal.target}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] ${RISK_CLASS[proposal.risk]}`}
                        >
                          {RISK_LABEL[proposal.risk]}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-muted-foreground">{proposal.summary}</p>
                      {proposal.issues.map((issue, issueIndex) => (
                        <p
                          key={issueIndex}
                          className={`mt-1 text-[11px] ${issue.level === "block" ? "text-destructive" : "text-amber-400"}`}
                        >
                          {issue.message}
                        </p>
                      ))}
                    </div>
                  </div>
                </label>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-2">
            {chosen.length > 0 && chosen.every((proposal) => proposal.risk === "low") && (
              <button
                type="button"
                onClick={() => void applyFixes("auto-low")}
                disabled={busy}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" /> Low-Risk automatisch anwenden
              </button>
            )}
            <button
              type="button"
              onClick={() => void applyFixes("confirmed")}
              disabled={busy || chosen.length === 0}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl glass px-4 text-sm disabled:opacity-50"
            >
              <Check className="h-4 w-4" />
              {needsConfirmation ? "Freigeben + anwenden" : "Anwenden"}
            </button>
          </div>
        </section>
      )}

      {error && (
        <section className="rounded-2xl border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
          <div className="flex items-start gap-2">
            <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        </section>
      )}
    </div>
  );
}
