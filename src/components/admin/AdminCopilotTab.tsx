import { useEffect, useMemo, useState } from "react";
import {
  Wand2,
  Send,
  Check,
  Undo2,
  RefreshCw,
  Eye,
  Save,
  RotateCcw,
  ShieldAlert,
  AlertTriangle,
  Info,
  Sparkles,
  Stethoscope,
  Search,
  History,
  ListChecks,
  Pencil,
  X,
  ChevronDown,
} from "lucide-react";
import {
  copilotPlan,
  copilotApply,
  copilotHistory,
  copilotRevert,
  copilotGetTheme,
  copilotSaveTheme,
  copilotSelfCheck,
  copilotAnalyze,
  type CheckResult,
  type LogRow,
  type PlanResult,
  type PlannedProposal,
} from "@/lib/adminCopilot.functions";
import {
  PROMPT_LIBRARY,
  THEME_PRESETS,
  RISK_LABEL,
  STAGE_LABEL,
  hasBlocker,
  categoryLabel,
  categoryOf,
  type CheckIssue,
  type RiskLevel,
} from "@/lib/copilotChecks";
import { THEME_TOKENS, setThemePreview, refreshTheme, type ThemeMap } from "@/lib/theme";
import { AdminTrainingPanel } from "@/components/admin/AdminTrainingPanel";

type Mode = "auftrag" | "analyse" | "diagnose" | "design" | "training" | "verlauf";

type ChatEntry =
  | { role: "admin"; text: string }
  | { role: "copilot"; text: string; plan?: PlanResult["plan"]; meta?: string };

function short(v: string | null | undefined, n = 120) {
  if (!v) return "—";
  return v.length > n ? `${v.slice(0, n)}…` : v;
}

const RISK_CLASS: Record<RiskLevel, string> = {
  low: "bg-primary/15 text-primary",
  medium: "bg-amber-500/15 text-amber-400",
  high: "bg-destructive/15 text-destructive",
};

const RISK_DOT: Record<RiskLevel, string> = { low: "🟢", medium: "🟡", high: "🔴" };

const STATUS_CLASS: Record<CheckResult["status"], string> = {
  ok: "bg-primary/15 text-primary",
  warn: "bg-amber-500/15 text-amber-400",
  fail: "bg-destructive/15 text-destructive",
};

function IssueLine({ issue }: { issue: CheckIssue }) {
  const Icon =
    issue.level === "block" ? ShieldAlert : issue.level === "warn" ? AlertTriangle : Info;
  const cls =
    issue.level === "block"
      ? "text-destructive"
      : issue.level === "warn"
        ? "text-amber-400"
        : "text-muted-foreground";
  return (
    <p className={`mt-1 flex items-start gap-1.5 text-[11px] ${cls}`}>
      <Icon className="mt-0.5 h-3 w-3 shrink-0" />
      <span>
        {issue.stage ? <span className="opacity-70">[{STAGE_LABEL[issue.stage]}] </span> : null}
        {issue.message}
      </span>
    </p>
  );
}

export function AdminCopilotTab() {
  const [mode, setMode] = useState<Mode>("auftrag");
  const [prompt, setPrompt] = useState("");
  const [chat, setChat] = useState<ChatEntry[]>([]);
  const [plan, setPlan] = useState<PlanResult["plan"]>(null);
  const [question, setQuestion] = useState<PlanResult["question"]>(null);
  const [proposals, setProposals] = useState<PlannedProposal[]>([]);
  const [selected, setSelected] = useState<Record<number, boolean>>({});
  const [editing, setEditing] = useState<number | null>(null);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const [lastPrompt, setLastPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [report, setReport] = useState<string | null>(null);
  const [history, setHistory] = useState<LogRow[]>([]);
  const [filter, setFilter] = useState<{
    days?: number;
    category?: string;
    risk?: RiskLevel;
    status: "all" | "active" | "reverted";
    search: string;
  }>({ status: "all", search: "" });
  const [theme, setTheme] = useState<ThemeMap>({});
  const [checks, setChecks] = useState<CheckResult[]>([]);
  const [group, setGroup] = useState(PROMPT_LIBRARY[0].id);
  const [sessionOk, setSessionOk] = useState(true);

  const activeGroup = useMemo(
    () => PROMPT_LIBRARY.find((g) => g.id === group) ?? PROMPT_LIBRARY[0],
    [group],
  );

  const chosen = proposals.filter((_, i) => selected[i]);
  const blockedCount = proposals.filter((p) => hasBlocker(p.issues)).length;
  const hasHighRisk = chosen.some((p) => p.risk === "high");

  /** Entfernt einen Vorschlag und verschiebt Auswahl-/Bearbeitungs-Indizes korrekt. */
  const rejectProposal = (idx: number) => {
    setProposals((prev) => prev.filter((_, j) => j !== idx));
    setSelected((prev) => {
      const next: Record<number, boolean> = {};
      for (const [k, v] of Object.entries(prev)) {
        const j = Number(k);
        if (j === idx) continue;
        next[j > idx ? j - 1 : j] = v;
      }
      return next;
    });
    setEditing((prev) =>
      prev === null ? null : prev === idx ? null : prev > idx ? prev - 1 : prev,
    );
  };

  const grouped = useMemo(() => {
    const map = new Map<string, number[]>();
    proposals.forEach((p, i) => {
      const key = categoryOf(p.target);
      map.set(key, [...(map.get(key) ?? []), i]);
    });
    return [...map.entries()];
  }, [proposals]);

  async function loadAll() {
    const [t, h, c] = await Promise.all([
      copilotGetTheme(),
      copilotHistory({ data: {} }),
      copilotSelfCheck(),
    ]);
    if (t === null || h === null) {
      setSessionOk(false);
      return;
    }
    setSessionOk(true);
    const map: ThemeMap = {};
    for (const row of t) map[row.key] = row.value ?? "";
    setTheme(map);
    setHistory(h);
    setChecks(c ?? []);
  }

  useEffect(() => {
    void loadAll();
  }, []);

  async function loadHistory() {
    setBusy(true);
    try {
      const h = await copilotHistory({
        data: {
          ...(filter.days ? { days: filter.days } : {}),
          ...(filter.category ? { category: filter.category } : {}),
          ...(filter.risk ? { risk: filter.risk } : {}),
          status: filter.status,
          ...(filter.search.trim() ? { search: filter.search.trim() } : {}),
        },
      });
      if (h) setHistory(h);
    } finally {
      setBusy(false);
    }
  }

  async function run(p?: string, choice?: string) {
    const text = (p ?? prompt).trim();
    if (!text) return;
    setBusy(true);
    setErr(null);
    setMsg(null);
    setProposals([]);
    setSelected({});
    setQuestion(null);
    setPlan(null);
    setChat((c) => [...c, { role: "admin", text: choice ? `${text} → ${choice}` : text }]);
    setLastPrompt(text);
    try {
      const res = await copilotPlan({
        data: { prompt: text, ...(choice ? { choice } : {}) },
      });
      setPlan(res.plan);
      setQuestion(res.question);
      setProposals(res.proposals);
      const pre: Record<number, boolean> = {};
      res.proposals.forEach((pr, i) => {
        pre[i] = !hasBlocker(pr.issues) && pr.risk !== "high";
      });
      setSelected(pre);
      const open: Record<string, boolean> = {};
      res.proposals.forEach((pr) => {
        open[categoryOf(pr.target)] = true;
      });
      setOpenGroups(open);
      setChat((c) => [
        ...c,
        {
          role: "copilot",
          text: res.reply,
          plan: res.plan,
          meta: `${res.provider} · ${res.model} · Kontext: ${res.scope}`,
        },
      ]);
      if (res.navigation) {
        setMsg(
          `Hinweis: Das gehört in den Bereich „${res.navigation.target}“${
            res.navigation.reason ? ` — ${res.navigation.reason}` : ""
          }.`,
        );
        if (res.navigation.target === "history") setMode("verlauf");
        if (res.navigation.target === "diagnose") setMode("diagnose");
        if (res.navigation.target === "design") setMode("design");
      }
      if (res.proposals.length === 0 && !res.question && !res.navigation)
        setMsg("Keine konkrete Änderung erkannt — formuliere es etwas genauer.");
      setPrompt("");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Fehler");
    } finally {
      setBusy(false);
    }
  }

  async function analyze(p?: string) {
    const text = (p ?? prompt).trim();
    if (!text) return;
    setBusy(true);
    setErr(null);
    setReport(null);
    setMode("analyse");
    try {
      const res = await copilotAnalyze({ data: { prompt: text } });
      setReport(res.report);
      setChat((c) => [
        ...c,
        { role: "admin", text },
        { role: "copilot", text: res.report, meta: `Analyse · ${res.provider} · ${res.scope}` },
      ]);
      setPrompt("");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Fehler");
    } finally {
      setBusy(false);
    }
  }

  async function apply() {
    if (chosen.length === 0) return;
    if (hasHighRisk && !window.confirm("Enthält Änderungen mit hohem Risiko. Wirklich anwenden?"))
      return;
    setBusy(true);
    setErr(null);
    try {
      const res = await copilotApply({
        data: {
          prompt: lastPrompt,
          proposals: chosen.map((p) => ({
            tool: p.tool,
            target: p.target,
            old_value: p.old_value,
            new_value: p.new_value,
            summary: p.summary,
            reason: p.reason,
            risk: p.risk,
          })),
        },
      });
      const failed = res.results.filter((r) => !r.ok);
      setMsg(
        failed.length
          ? `${res.results.length - failed.length} übernommen, ${failed.length} fehlgeschlagen: ${failed
              .map((f) => `${f.target} (${f.error})`)
              .join(", ")}`
          : "Alle Änderungen sind live.",
      );
      setProposals([]);
      setSelected({});
      setPlan(null);
      await refreshTheme();
      await loadAll();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Fehler");
    } finally {
      setBusy(false);
    }
  }

  async function undo(row: LogRow) {
    if (
      !window.confirm(
        `Änderung zurücksetzen?\n\n${row.target}\nVon: ${short(row.new_value, 60)}\nZu: ${short(row.old_value, 60)}`,
      )
    )
      return;
    setBusy(true);
    setErr(null);
    try {
      await copilotRevert({ data: { id: row.id } });
      await refreshTheme();
      await loadAll();
      setMsg(`Änderung an „${row.target}“ erfolgreich zurückgesetzt.`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Fehler");
    } finally {
      setBusy(false);
    }
  }

  async function saveTheme() {
    setBusy(true);
    setErr(null);
    try {
      await copilotSaveTheme({ data: { values: theme } });
      setThemePreview(null);
      await refreshTheme();
      await loadAll();
      setMsg("Design veröffentlicht.");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Fehler");
    } finally {
      setBusy(false);
    }
  }

  /** Theme-Vorschläge nur lokal anzeigen — ohne zu speichern. */
  function previewProposals() {
    const next: ThemeMap = { ...theme };
    let count = 0;
    for (const p of chosen) {
      if (p.target.startsWith("theme.")) {
        next[p.target.slice(6)] = p.new_value;
        count += 1;
      }
    }
    if (count === 0) {
      setMsg("Keine Design-Änderung zum Vorschauen ausgewählt.");
      return;
    }
    setThemePreview(next);
    setMsg(`Vorschau aktiv (${count} Design-Werte) — noch nichts gespeichert.`);
  }

  if (!sessionOk) {
    return (
      <p className="text-sm text-muted-foreground">
        Admin-Sitzung abgelaufen — bitte neu anmelden.
      </p>
    );
  }

  const statusLine = checks.slice(0, 6);

  return (
    <div className="space-y-4">
      {/* Command Center */}
      <div className="glass rounded-2xl p-4 space-y-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <Wand2 className="h-4 w-4" /> RaveSafe Copilot
        </h2>
        <p className="text-xs text-muted-foreground">
          Was möchtest du ändern oder analysieren? Der Copilot versteht, analysiert, plant und zeigt
          Vorschläge — gespeichert wird erst nach deiner Bestätigung.
        </p>
        <div className="flex flex-wrap gap-1.5">
          {statusLine.map((c) => (
            <span
              key={c.id}
              title={c.detail}
              className={`rounded-full px-2 py-0.5 text-[10px] ${STATUS_CLASS[c.status]}`}
            >
              {c.status === "ok" ? "🟢" : c.status === "warn" ? "🟡" : "🔴"} {c.label}
            </span>
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ["auftrag", "Auftrag"],
              ["analyse", "Analyse"],
              ["diagnose", "Diagnose"],
              ["design", "Design"],
              ["training", "Training"],
              ["verlauf", "Verlauf"],
            ] as [Mode, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setMode(id)}
              aria-current={mode === id ? "page" : undefined}
              className={`rounded-full px-3 py-1 text-[11px] ${
                mode === id ? "bg-primary text-primary-foreground" : "glass text-muted-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Prompt-Feld (Auftrag + Analyse) */}
      {(mode === "auftrag" || mode === "analyse") && (
        <div className="glass rounded-2xl p-4 space-y-3">
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void (mode === "analyse" ? analyze() : run());
              }
            }}
            rows={3}
            placeholder={
              mode === "analyse"
                ? "z. B. Analysiere die aktuellen KI-Einstellungen"
                : "z. B. Mach die Startseite moderner und reduziere die visuelle Dichte"
            }
            className="w-full resize-y rounded-xl bg-background/60 p-3 text-sm outline-none ring-1 ring-border focus:ring-primary"
          />
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => void run()}
              disabled={busy || !prompt.trim()}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50"
            >
              <Send className="h-4 w-4" /> Planen
            </button>
            <button
              onClick={() => void analyze()}
              disabled={busy || !prompt.trim()}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl glass px-4 text-sm disabled:opacity-50"
            >
              <Search className="h-4 w-4" /> Nur analysieren
            </button>
            <span className="self-center text-[11px] text-muted-foreground">
              Enter = senden · Shift+Enter = neue Zeile
            </span>
          </div>

          {/* Prompt-Bibliothek */}
          <div className="flex flex-wrap gap-1.5">
            {PROMPT_LIBRARY.map((g) => (
              <button
                key={g.id}
                onClick={() => setGroup(g.id)}
                className={`rounded-full px-3 py-1 text-[11px] ${
                  g.id === group
                    ? "bg-primary text-primary-foreground"
                    : "glass text-muted-foreground"
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-muted-foreground">{activeGroup.hint}</p>
          <div className="grid gap-1.5 sm:grid-cols-2">
            {activeGroup.prompts.map((p) => (
              <div key={p.title} className="rounded-xl bg-background/50 p-3 text-[11px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-foreground">{p.title}</span>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] ${RISK_CLASS[p.risk]}`}>
                    {RISK_DOT[p.risk]} {RISK_LABEL[p.risk]}
                  </span>
                </div>
                <p className="mt-1 text-muted-foreground">{p.description}</p>
                <p className="mt-1 text-muted-foreground italic">„{p.prompt}“</p>
                <p className="mt-1 text-muted-foreground">Erwartet: {p.expected}</p>
                <button
                  onClick={() => {
                    setPrompt(p.prompt);
                    void (p.mode === "analyze" ? analyze(p.prompt) : run(p.prompt));
                  }}
                  disabled={busy}
                  className="mt-2 inline-flex items-center gap-1 rounded-full glass px-3 py-1 text-[11px] disabled:opacity-50"
                >
                  <Sparkles className="h-3 w-3" /> Prompt verwenden
                </button>
              </div>
            ))}
          </div>

          {busy && <p className="text-xs text-muted-foreground">Der Copilot denkt nach…</p>}
          {err && (
            <div className="rounded-xl bg-destructive/10 p-3 text-xs text-destructive">
              <p className="font-medium">Das hat nicht geklappt.</p>
              <p className="mt-1">{err}</p>
            </div>
          )}
          {msg && <p className="text-xs text-primary">{msg}</p>}
        </div>
      )}

      {/* Rückfrage */}
      {question && mode === "auftrag" && (
        <div className="glass rounded-2xl p-4 space-y-2">
          <h3 className="text-sm font-semibold">Kurze Rückfrage</h3>
          <p className="text-xs text-muted-foreground">{question.question}</p>
          <div className="flex flex-wrap gap-2">
            {question.options.map((o) => (
              <button
                key={o}
                onClick={() => void run(lastPrompt, o)}
                disabled={busy}
                className="rounded-full glass px-3 py-1.5 text-[11px] disabled:opacity-50"
              >
                {o}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Plan */}
      {plan && mode === "auftrag" && (
        <div className="glass rounded-2xl p-4 space-y-2 text-xs">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <ListChecks className="h-4 w-4" /> Plan
          </h3>
          <p>
            <span className="text-muted-foreground">Ziel: </span>
            {plan.goal}
          </p>
          {plan.interpretation && (
            <p className="text-muted-foreground">Verstanden als: {plan.interpretation}</p>
          )}
          {plan.areas?.length ? (
            <p className="text-muted-foreground">Bereiche: {plan.areas.join(", ")}</p>
          ) : null}
          <ol className="ml-4 list-decimal space-y-0.5 text-muted-foreground">
            {plan.steps.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ol>
          {plan.risks && <p className="text-amber-400">Risiken: {plan.risks}</p>}
          {plan.expected && <p className="text-muted-foreground">Ergebnis: {plan.expected}</p>}
        </div>
      )}

      {/* Vorschläge, gruppiert */}
      {proposals.length > 0 && mode === "auftrag" && (
        <div className="glass rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">Vorschläge ({proposals.length})</h3>
            {blockedCount > 0 && (
              <span className="text-[11px] text-destructive">{blockedCount} blockiert</span>
            )}
          </div>

          {grouped.map(([cat, idx]) => {
            const open = openGroups[cat] !== false;
            return (
              <div key={cat} className="rounded-xl bg-background/40 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    onClick={() => setOpenGroups((prev) => ({ ...prev, [cat]: !open }))}
                    className="inline-flex items-center gap-1.5 text-xs font-medium"
                  >
                    <ChevronDown className={`h-3.5 w-3.5 ${open ? "" : "-rotate-90"}`} />
                    {categoryLabel(`${cat}.x`)} · {idx.length}
                  </button>
                  <div className="flex gap-2">
                    <button
                      onClick={() =>
                        setSelected((prev) => {
                          const next = { ...prev };
                          idx.forEach((i) => {
                            next[i] = !hasBlocker(proposals[i].issues);
                          });
                          return next;
                        })
                      }
                      className="rounded-full glass px-3 py-1 text-[11px]"
                    >
                      Gruppe wählen
                    </button>
                    <button
                      onClick={() =>
                        setSelected((prev) => {
                          const next = { ...prev };
                          idx.forEach((i) => {
                            next[i] = false;
                          });
                          return next;
                        })
                      }
                      className="rounded-full glass px-3 py-1 text-[11px]"
                    >
                      Gruppe ablehnen
                    </button>
                  </div>
                </div>

                {open && (
                  <ul className="mt-2 space-y-2">
                    {idx.map((i) => {
                      const p = proposals[i];
                      const blocked = hasBlocker(p.issues);
                      return (
                        <li
                          key={`${p.target}-${i}`}
                          className="rounded-xl bg-background/60 p-3 text-xs"
                        >
                          <div className="flex items-start gap-2">
                            <input
                              type="checkbox"
                              checked={!!selected[i] && !blocked}
                              disabled={blocked}
                              onChange={(e) =>
                                setSelected((prev) => ({ ...prev, [i]: e.target.checked }))
                              }
                              aria-label={`${p.target} übernehmen`}
                              className="mt-0.5 h-4 w-4"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="font-medium">{p.target}</p>
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[10px] ${RISK_CLASS[p.risk]}`}
                                >
                                  {RISK_DOT[p.risk]} {RISK_LABEL[p.risk]}
                                </span>
                              </div>
                              <p className="mt-1 break-words text-muted-foreground">
                                Vorher: {short(p.old_value)}
                              </p>
                              {editing === i ? (
                                <div className="mt-1 space-y-1">
                                  <textarea
                                    value={p.new_value}
                                    onChange={(e) =>
                                      setProposals((prev) =>
                                        prev.map((q, j) =>
                                          j === i ? { ...q, new_value: e.target.value } : q,
                                        ),
                                      )
                                    }
                                    rows={3}
                                    className="w-full rounded-lg bg-background/70 p-2 text-xs outline-none ring-1 ring-border focus:ring-primary"
                                  />
                                  <button
                                    onClick={() => setEditing(null)}
                                    className="rounded-full glass px-3 py-1 text-[11px]"
                                  >
                                    Fertig
                                  </button>
                                </div>
                              ) : (
                                <p className="break-words text-foreground">
                                  Nachher: {short(p.new_value)}
                                </p>
                              )}
                              {p.reason && (
                                <p className="mt-1 text-[11px] text-muted-foreground">
                                  Warum: {p.reason}
                                </p>
                              )}
                              {p.issues.map((issue, k) => (
                                <IssueLine key={k} issue={issue} />
                              ))}
                              <details className="mt-1">
                                <summary className="cursor-pointer text-[11px] text-muted-foreground">
                                  Details
                                </summary>
                                <ul className="ml-4 list-disc text-[11px] text-muted-foreground">
                                  {p.riskReasons.map((r, k) => (
                                    <li key={k}>{r}</li>
                                  ))}
                                </ul>
                              </details>
                              <div className="mt-2 flex flex-wrap gap-2">
                                <button
                                  onClick={() => setEditing(editing === i ? null : i)}
                                  className="inline-flex items-center gap-1 rounded-full glass px-3 py-1 text-[11px]"
                                >
                                  <Pencil className="h-3 w-3" /> Bearbeiten
                                </button>
                                <button
                                  onClick={() => rejectProposal(i)}
                                  className="inline-flex items-center gap-1 rounded-full glass px-3 py-1 text-[11px]"
                                >
                                  <X className="h-3 w-3" /> Ablehnen
                                </button>
                              </div>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            );
          })}

          {hasHighRisk && (
            <p className="rounded-xl bg-destructive/10 p-3 text-[11px] text-destructive">
              Achtung: Auswahl enthält Änderungen mit hohem Risiko (Gesundheitsinhalte oder
              KI-Verhalten). Bitte einzeln prüfen — sie werden separat bestätigt.
            </p>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => void apply()}
              disabled={busy || chosen.length === 0}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50"
            >
              <Check className="h-4 w-4" /> {chosen.length} Änderung
              {chosen.length === 1 ? "" : "en"} übernehmen
            </button>
            <button
              onClick={previewProposals}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl glass px-4 text-sm"
            >
              <Eye className="h-4 w-4" /> Vorschau (nur hier)
            </button>
          </div>
        </div>
      )}

      {/* Analyse */}
      {mode === "analyse" && report && (
        <div className="glass rounded-2xl p-4 space-y-2">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <Search className="h-4 w-4" /> Analyse (nur lesen)
          </h3>
          <pre className="whitespace-pre-wrap break-words text-xs text-muted-foreground">
            {report}
          </pre>
        </div>
      )}

      {/* Verlauf des Gesprächs */}
      {(mode === "auftrag" || mode === "analyse") && chat.length > 0 && (
        <div className="glass rounded-2xl p-4 space-y-2">
          <h3 className="text-sm font-semibold">Gespräch</h3>
          <ul className="space-y-2">
            {chat.slice(-8).map((c, i) => (
              <li
                key={i}
                className={`rounded-xl p-3 text-xs ${
                  c.role === "admin" ? "bg-primary/10" : "bg-background/50"
                }`}
              >
                <p className="text-[10px] uppercase tracking-wide text-muted-foreground">
                  {c.role === "admin" ? "Du" : "Copilot"}
                </p>
                <p className="mt-1 whitespace-pre-wrap break-words">{c.text}</p>
                {"meta" in c && c.meta && (
                  <p className="mt-1 text-[10px] text-muted-foreground">{c.meta}</p>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Diagnose */}
      {mode === "diagnose" && (
        <div className="glass rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <Stethoscope className="h-4 w-4" /> Diagnose
            </h3>
            <button
              onClick={() => void loadAll()}
              aria-label="Diagnose neu laden"
              className="text-xs text-muted-foreground hover:text-foreground"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>
          {checks.length === 0 ? (
            <p className="text-xs text-muted-foreground">Wird geladen…</p>
          ) : (
            <ul className="grid gap-2 sm:grid-cols-2">
              {checks.map((c) => (
                <li key={c.id} className="rounded-xl bg-background/50 p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium">{c.label}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] ${STATUS_CLASS[c.status]}`}
                    >
                      {c.status === "ok" ? "OK" : c.status === "warn" ? "Hinweis" : "Fehler"}
                    </span>
                  </div>
                  <p className="mt-1 text-muted-foreground">{c.detail}</p>
                  {c.fix && (
                    <div className="mt-2 space-y-1">
                      <p className="text-[11px] text-amber-400">Empfehlung: {c.fix}</p>
                      <button
                        onClick={() => {
                          setMode("auftrag");
                          setPrompt(`${c.label}: ${c.detail} — schlage eine Reparatur vor.`);
                        }}
                        className="rounded-full glass px-3 py-1 text-[11px]"
                      >
                        Reparatur vorschlagen
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Design */}
      {mode === "design" && (
        <>
          <div className="glass rounded-2xl p-4 space-y-3">
            <h3 className="text-sm font-semibold">Farbschemata</h3>
            <p className="text-xs text-muted-foreground">
              Setzt mehrere Design-Werte auf einmal — erst Vorschau, dann veröffentlichen.
            </p>
            <div className="flex flex-wrap gap-2">
              {THEME_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  onClick={() => {
                    const next: ThemeMap = { ...theme, ...preset.values };
                    setTheme(next);
                    setThemePreview(next);
                    setMsg(`Vorschau „${preset.label}“ aktiv — noch nicht veröffentlicht.`);
                  }}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl glass px-3 text-xs"
                >
                  <span
                    className="h-4 w-4 rounded-full"
                    style={{ background: preset.values.primary }}
                    aria-hidden
                  />
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="glass rounded-2xl p-4 space-y-3">
            <h3 className="text-sm font-semibold">Design manuell</h3>
            <p className="text-xs text-muted-foreground">
              Leer lassen = Standardwert. Farben als Hex (#ff8a3d) oder oklch(...).
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {THEME_TOKENS.map((t) => (
                <label key={t.key} className="text-xs">
                  <span className="text-muted-foreground">{t.label}</span>
                  <div className="mt-1 flex gap-2">
                    <input
                      value={theme[t.key] ?? ""}
                      onChange={(e) => setTheme((prev) => ({ ...prev, [t.key]: e.target.value }))}
                      placeholder="Standard"
                      className="min-h-11 flex-1 rounded-xl bg-background/60 px-3 text-sm outline-none ring-1 ring-border focus:ring-primary"
                    />
                    {t.category === "color" && (
                      <input
                        type="color"
                        aria-label={`${t.label} wählen`}
                        onChange={(e) => setTheme((prev) => ({ ...prev, [t.key]: e.target.value }))}
                        className="h-11 w-11 rounded-xl bg-transparent"
                      />
                    )}
                  </div>
                </label>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setThemePreview(theme)}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl glass px-4 text-sm"
              >
                <Eye className="h-4 w-4" /> Vorschau (nur hier)
              </button>
              <button
                onClick={() => void saveTheme()}
                disabled={busy}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50"
              >
                <Save className="h-4 w-4" /> Veröffentlichen
              </button>
              <button
                onClick={() => {
                  const empty: ThemeMap = {};
                  for (const t of THEME_TOKENS) empty[t.key] = "";
                  setTheme(empty);
                  setThemePreview(empty);
                }}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl glass px-4 text-sm"
              >
                <RotateCcw className="h-4 w-4" /> Auf Standard
              </button>
            </div>
          </div>
        </>
      )}

      {/* Verlauf */}
      {mode === "training" && <AdminTrainingPanel />}

      {mode === "verlauf" && (
        <div className="glass rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <History className="h-4 w-4" /> Änderungshistorie
            </h3>
            <button
              onClick={() => void loadHistory()}
              aria-label="Verlauf neu laden"
              className="text-xs text-muted-foreground hover:text-foreground"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="grid gap-2 sm:grid-cols-4">
            <select
              aria-label="Zeitraum"
              value={filter.days ?? ""}
              onChange={(e) =>
                setFilter((f) => ({
                  ...f,
                  ...(e.target.value ? { days: Number(e.target.value) } : { days: undefined }),
                }))
              }
              className="min-h-11 rounded-xl bg-background/60 px-3 text-xs ring-1 ring-border"
            >
              <option value="">Gesamter Zeitraum</option>
              <option value="1">24 Stunden</option>
              <option value="7">7 Tage</option>
              <option value="30">30 Tage</option>
            </select>
            <select
              aria-label="Kategorie"
              value={filter.category ?? ""}
              onChange={(e) => setFilter((f) => ({ ...f, category: e.target.value || undefined }))}
              className="min-h-11 rounded-xl bg-background/60 px-3 text-xs ring-1 ring-border"
            >
              <option value="">Alle Kategorien</option>
              <option value="theme">Design</option>
              <option value="text">Texte</option>
              <option value="content">Inhalte</option>
              <option value="flag">Funktionen</option>
              <option value="substanz">Substanzen</option>
              <option value="ki">Marleen</option>
              <option value="kiopt">KI-Betrieb</option>
            </select>
            <select
              aria-label="Status"
              value={filter.status}
              onChange={(e) =>
                setFilter((f) => ({ ...f, status: e.target.value as typeof f.status }))
              }
              className="min-h-11 rounded-xl bg-background/60 px-3 text-xs ring-1 ring-border"
            >
              <option value="all">Alle</option>
              <option value="active">Aktiv</option>
              <option value="reverted">Zurückgesetzt</option>
            </select>
            <input
              value={filter.search}
              onChange={(e) => setFilter((f) => ({ ...f, search: e.target.value }))}
              onKeyDown={(e) => {
                if (e.key === "Enter") void loadHistory();
              }}
              placeholder="Suche…"
              className="min-h-11 rounded-xl bg-background/60 px-3 text-xs ring-1 ring-border"
            />
          </div>
          <button
            onClick={() => void loadHistory()}
            disabled={busy}
            className="rounded-full glass px-3 py-1.5 text-[11px] disabled:opacity-50"
          >
            Filter anwenden
          </button>

          {history.length === 0 ? (
            <p className="text-xs text-muted-foreground">Keine Änderungen im gewählten Filter.</p>
          ) : (
            <ul className="space-y-2">
              {history.map((h) => (
                <li key={h.id} className="rounded-xl bg-background/50 p-3 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium">{h.target}</p>
                        <span className="rounded-full bg-background/70 px-2 py-0.5 text-[10px] text-muted-foreground">
                          {categoryLabel(h.target)}
                        </span>
                        {h.risk && (
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] ${
                              RISK_CLASS[(h.risk as RiskLevel) ?? "low"]
                            }`}
                          >
                            {RISK_LABEL[(h.risk as RiskLevel) ?? "low"]}
                          </span>
                        )}
                      </div>
                      <p className="break-words text-muted-foreground">
                        {short(h.old_value, 60)} → {short(h.new_value, 60)}
                      </p>
                      {h.prompt && (
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          Auftrag: „{short(h.prompt, 90)}“
                        </p>
                      )}
                      {h.reason && (
                        <p className="text-[11px] text-muted-foreground">Warum: {h.reason}</p>
                      )}
                      <time className="text-[11px] text-muted-foreground">
                        {new Date(h.created_at).toLocaleString("de-DE")}
                      </time>
                    </div>
                    {h.reverted ? (
                      <span className="text-[11px] text-muted-foreground">zurückgesetzt</span>
                    ) : (
                      <button
                        onClick={() => void undo(h)}
                        disabled={busy}
                        className="inline-flex items-center gap-1 rounded-full glass px-3 py-1 text-[11px] disabled:opacity-50"
                      >
                        <Undo2 className="h-3 w-3" /> Rückgängig
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {mode !== "auftrag" && mode !== "analyse" && mode !== "training" && (err || msg) && (
        <div className="glass rounded-2xl p-3 text-xs">
          {err && <p className="text-destructive">{err}</p>}
          {msg && <p className="text-primary">{msg}</p>}
        </div>
      )}
    </div>
  );
}
