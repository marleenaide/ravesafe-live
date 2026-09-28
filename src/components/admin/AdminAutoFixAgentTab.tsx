import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Bot,
  Check,
  CheckCircle2,
  RefreshCw,
  ShieldCheck,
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
  const [showPrompt, setShowPrompt] = useState(false);

  const chosen = useMemo(
    () =>
      proposals.filter(
        (_, index) => selected[index] && !hasBlocker(proposals[index]?.issues ?? []),
      ),
    [proposals, selected],
  );
  const needsConfirmation = chosen.some((p) => p.risk !== "low");
  const hasHighRisk = chosen.some((p) => p.risk === "high");
  const fails = checks.filter((c) => c.status === "fail").length;
  const warns = checks.filter((c) => c.status === "warn").length;

  function log(text: string, tone: LogEntry["tone"] = "normal") {
    setLogs((prev) => [...prev.slice(-19), { id: crypto.randomUUID(), text, tone }]);
  }

  function pingLastChange() {
    window.dispatchEvent(new Event("ravesafe-last-change"));
  }

  async function runChecks() {
    setBusy(true);
    setError(null);
    log("Prüfung läuft…");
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
          ? `Fertig · ${failed} Fehler · ${warnings} Hinweise`
          : `Fertig · ${warnings} Hinweise · keine harten Fehler`,
        failed ? "error" : warnings ? "warn" : "ok",
      );
    } catch (e) {
      const message = e instanceof Error ? e.message : "Prüfung fehlgeschlagen.";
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
    log("Sichere Fixes werden gesucht…");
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
        log(`${hardFailures.length} harte Fehler — zuerst prüfen, nichts wird geändert`, "warn");
        return;
      }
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
            ? "Nur gelbe/rote Vorschläge — nichts automatisch geändert"
            : "Keine Änderung nötig.",
          result.proposals.length ? "warn" : "ok",
        );
        return;
      }
      log(`${lowRisk.length} sichere Änderung(en) werden angewendet…`, "ok");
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
          ? `${applied.results.length - failed.length} ok · ${failed.length} fehlgeschlagen. Danach: Seite neu laden und prüfen.`
          : `${applied.results.length} sichere Änderung(en) live. Danach: Seite neu laden und prüfen.`,
        failed.length ? "warn" : "ok",
      );
      pingLastChange();
      const retest = await copilotSelfCheck();
      if (retest === null) {
        setSessionOk(false);
        throw new Error("Admin-Sitzung während der Nachprüfung abgelaufen.");
      }
      setChecks(retest);
      const remaining = retest.filter((check) => check.status === "fail").length;
      log(
        remaining ? `Nachprüfung: ${remaining} Fehler bleiben` : "Nachprüfung: keine harten Fehler",
        remaining ? "warn" : "ok",
      );
      setProposals([]);
      setSelected({});
    } catch (e) {
      const message = e instanceof Error ? e.message : "Lauf fehlgeschlagen.";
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
    log("Nur Analyse — es wird nichts geändert…");
    try {
      const result = await copilotPlan({ data: { prompt: text } });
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
          ? `${result.proposals.length} Vorschlag/Vorschläge — Risiko lesen, dann entscheiden`
          : "Keine Änderung vorgeschlagen.",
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
          ? "Rotes Risiko. Das kann Code oder Live-Änderungen auslösen. Wirklich anwenden?"
          : "Gelbes Risiko. Änderung jetzt anwenden?",
      )
    ) {
      return;
    }
    setBusy(true);
    setError(null);
    log(`${chosen.length} Änderung(en) werden angewendet…`);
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
      log(
        failed.length
          ? `${result.results.length - failed.length} ok · ${failed.length} fehlgeschlagen. Danach: Seite neu laden und prüfen.`
          : "Änderungen live. Danach: Seite neu laden und prüfen.",
        failed.length ? "error" : "ok",
      );
      pingLastChange();
      setProposals([]);
      setSelected({});
      const retest = await copilotSelfCheck();
      if (retest === null) {
        setSessionOk(false);
        throw new Error("Admin-Sitzung während der Nachprüfung abgelaufen.");
      }
      setChecks(retest);
      const remaining = retest.filter((c) => c.status === "fail").length;
      log(
        remaining ? `Nachprüfung: ${remaining} Fehler bleiben` : "Nachprüfung: keine harten Fehler",
        remaining ? "warn" : "ok",
      );
    } catch (e) {
      const message = e instanceof Error ? e.message : "Anwenden fehlgeschlagen.";
      setError(message);
      log(message, "error");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    void runChecks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!sessionOk) {
    return (
      <div className="border border-border p-4 text-sm text-muted-foreground">
        Admin-Sitzung abgelaufen — bitte neu anmelden.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <section className="border border-border bg-muted/10 p-3 space-y-2">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold">Fehler finden und sicher beheben</h2>
            <p className="text-xs text-muted-foreground">
              Grün darf allein. Gelb und Rot nur nach deinem Ja. Public Marleen bleibt unberührt.
            </p>
          </div>
          <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
            {fails ? `${fails} Fehler` : warns ? `${warns} Hinweise` : "ok"}
          </span>
        </div>
        <div className="flex items-start gap-2 border border-amber-500/30 bg-amber-500/10 p-2 text-[11px] text-amber-400">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            Nach einem Fix: betroffene Seite neu laden und prüfen. Oben erscheint Rückgängig.
          </span>
        </div>
      </section>

      <section className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="border border-border p-3 space-y-3">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void prepareFixes()}
              disabled={busy}
              className="inline-flex min-h-10 items-center gap-2 border border-border px-3 text-sm disabled:opacity-50"
            >
              <ShieldCheck className="h-4 w-4" /> Nur prüfen
            </button>
            <button
              type="button"
              onClick={() => void runAutonomousCycle()}
              disabled={busy}
              className="inline-flex min-h-10 items-center gap-2 bg-primary px-3 text-sm font-medium text-primary-foreground disabled:opacity-50"
            >
              <Bot className="h-4 w-4" /> Sichere Fixes
            </button>
            <button
              type="button"
              onClick={() => void runChecks()}
              disabled={busy}
              className="inline-flex min-h-10 items-center gap-2 px-3 text-xs text-muted-foreground disabled:opacity-50"
            >
              <RefreshCw className="h-4 w-4" /> Status
            </button>
          </div>
          <button
            type="button"
            onClick={() => setShowPrompt((v) => !v)}
            className="text-[11px] text-muted-foreground hover:text-foreground"
          >
            {showPrompt ? "Auftrag ausblenden" : "Auftrag anpassen"}
          </button>
          {showPrompt && (
            <textarea
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              rows={4}
              className="w-full border border-border bg-background p-3 text-sm outline-none focus:border-primary"
              placeholder="Was soll geprüft werden?"
              aria-label="AutoFix Auftrag"
            />
          )}
        </div>
        <div className="border border-border p-3 space-y-2">
          <h3 className="text-sm font-semibold">Ampel</h3>
          <div className="grid gap-1.5">
            {checks.map((check) => (
              <div
                key={check.id}
                className="flex items-center justify-between gap-2 bg-muted/20 px-2.5 py-2 text-[11px]"
              >
                <span className="truncate">{check.label}</span>
                <span className={`shrink-0 px-2 py-0.5 ${STATUS_CLASS[check.status]}`}>
                  {check.status === "ok" ? "grün" : check.status === "warn" ? "gelb" : "rot"}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="border border-border p-3 space-y-2">
        <h3 className="text-sm font-semibold">Was passiert ist</h3>
        {logs.length ? (
          <div className="space-y-1 text-xs">
            {logs.map((entry) => (
              <p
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
                {entry.text}
              </p>
            ))}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">Noch kein Lauf.</p>
        )}
      </section>

      {plan && (
        <section className="border border-border p-3 space-y-2 text-sm">
          <p>
            <span className="font-semibold">Verstanden:</span> {plan.goal}
          </p>
          {plan.risks && (
            <p>
              <span className="font-semibold">Vorschlag:</span>{" "}
              <span className="text-amber-400">Risiko {plan.risks}</span>
            </p>
          )}
          <p className="text-xs text-muted-foreground">
            <span className="font-semibold text-foreground">Du musst:</span>{" "}
            {plan.test || "Gelb/Rot bestätigen oder verwerfen. Danach Seite neu laden."}
          </p>
        </section>
      )}

      {proposals.length > 0 && (
        <section className="border border-border p-3 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">Vorschläge</h3>
            <span className="text-[11px] text-muted-foreground">{chosen.length} gewählt</span>
          </div>
          <div className="space-y-2">
            {proposals.map((proposal, index) => {
              const blocked = hasBlocker(proposal.issues);
              return (
                <label key={`${proposal.target}-${index}`} className="block bg-muted/20 p-3">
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
                        <span className="text-xs font-semibold">
                          {proposal.summary || proposal.target}
                        </span>
                        <span className={`px-2 py-0.5 text-[10px] ${RISK_CLASS[proposal.risk]}`}>
                          {RISK_LABEL[proposal.risk]}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-muted-foreground">{proposal.target}</p>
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
                className="inline-flex min-h-10 items-center gap-2 bg-primary px-3 text-sm font-medium text-primary-foreground disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" /> Grün anwenden
              </button>
            )}
            <button
              type="button"
              onClick={() => void applyFixes("confirmed")}
              disabled={busy || chosen.length === 0}
              className="inline-flex min-h-10 items-center gap-2 border border-border px-3 text-sm disabled:opacity-50"
            >
              <Check className="h-4 w-4" />
              {needsConfirmation ? "Risiko bestätigen" : "Anwenden"}
            </button>
          </div>
        </section>
      )}

      {error && (
        <section className="border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
          <div className="flex items-start gap-2">
            <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        </section>
      )}
    </div>
  );
}
