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
} from "lucide-react";
import {
  copilotPlan,
  copilotApply,
  copilotHistory,
  copilotRevert,
  copilotGetTheme,
  copilotSaveTheme,
  copilotSelfCheck,
  type CheckResult,
} from "@/lib/adminCopilot.functions";
import {
  PROMPT_LIBRARY,
  THEME_PRESETS,
  RISK_LABEL,
  hasBlocker,
  type CheckIssue,
  type RiskLevel,
} from "@/lib/copilotChecks";
import { THEME_TOKENS, setThemePreview, refreshTheme, type ThemeMap } from "@/lib/theme";

type Proposal = {
  tool: string;
  target: string;
  old_value: string | null;
  new_value: string;
  summary: string;
  risk: RiskLevel;
  issues: CheckIssue[];
};

type LogRow = {
  id: string;
  tool: string;
  target: string;
  old_value: string | null;
  new_value: string | null;
  summary: string | null;
  reverted: boolean;
  created_at: string;
};

function short(v: string | null | undefined, n = 90) {
  if (!v) return "—";
  return v.length > n ? `${v.slice(0, n)}…` : v;
}

const RISK_CLASS: Record<RiskLevel, string> = {
  low: "bg-primary/15 text-primary",
  medium: "bg-amber-500/15 text-amber-400",
  high: "bg-destructive/15 text-destructive",
};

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
      <span>{issue.message}</span>
    </p>
  );
}

export function AdminCopilotTab() {
  const [prompt, setPrompt] = useState("");
  const [reply, setReply] = useState<string | null>(null);
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [selected, setSelected] = useState<Record<number, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [history, setHistory] = useState<LogRow[]>([]);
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

  async function loadAll() {
    const [t, h, c] = await Promise.all([copilotGetTheme(), copilotHistory(), copilotSelfCheck()]);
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

  async function run(p?: string) {
    const text = (p ?? prompt).trim();
    if (!text) return;
    setBusy(true);
    setErr(null);
    setMsg(null);
    setProposals([]);
    setSelected({});
    try {
      const res = await copilotPlan({ data: { prompt: text } });
      setReply(res.reply);
      setProposals(res.proposals as Proposal[]);
      const pre: Record<number, boolean> = {};
      (res.proposals as Proposal[]).forEach((pr, i) => {
        pre[i] = !hasBlocker(pr.issues);
      });
      setSelected(pre);
      if (res.proposals.length === 0)
        setMsg("Keine konkrete Änderung erkannt — formuliere es etwas genauer.");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Fehler");
    } finally {
      setBusy(false);
    }
  }

  async function apply() {
    if (chosen.length === 0) return;
    setBusy(true);
    setErr(null);
    try {
      const res = await copilotApply({
        data: {
          proposals: chosen.map((p) => ({
            tool: p.tool,
            target: p.target,
            old_value: p.old_value,
            new_value: p.new_value,
            summary: p.summary,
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
      await refreshTheme();
      await loadAll();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Fehler");
    } finally {
      setBusy(false);
    }
  }

  async function undo(id: string) {
    setBusy(true);
    try {
      await copilotRevert({ data: { id } });
      await refreshTheme();
      await loadAll();
      setMsg("Änderung zurückgesetzt.");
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

  if (!sessionOk) {
    return (
      <p className="text-sm text-muted-foreground">
        Admin-Sitzung abgelaufen — bitte neu anmelden.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <div className="glass rounded-2xl p-4 space-y-1">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <Wand2 className="h-4 w-4" /> Copilot — Änderungen per Prompt
        </h2>
        <p className="text-xs text-muted-foreground">
          Beschreibe, was sich ändern soll. Du siehst erst Vorschläge mit Risikostufe und
          Sicherheits-Checks (Vorher → Nachher) und bestätigst einzeln. Kritische Änderungen — z. B.
          Notfall-Funktionen abschalten — werden blockiert.
        </p>
      </div>

      {/* Systemcheck */}
      <div className="glass rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <Stethoscope className="h-4 w-4" /> Systemcheck
          </h3>
          <button
            onClick={() => void loadAll()}
            aria-label="Checks neu laden"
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
                    {c.status === "ok" ? "OK" : c.status === "warn" ? "Hinweis" : "Fehlt"}
                  </span>
                </div>
                <p className="mt-1 text-muted-foreground">{c.detail}</p>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Prompt + Bibliothek */}
      <div className="glass rounded-2xl p-4 space-y-3">
        <div className="flex gap-2">
          <input
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void run();
            }}
            placeholder="z. B. Primärfarbe wärmer machen"
            className="min-h-11 flex-1 rounded-xl bg-background/60 px-3 text-sm outline-none ring-1 ring-border focus:ring-primary"
          />
          <button
            onClick={() => void run()}
            disabled={busy || !prompt.trim()}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50"
          >
            <Send className="h-4 w-4" /> Vorschlagen
          </button>
        </div>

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
            <button
              key={p}
              onClick={() => {
                setPrompt(p);
                void run(p);
              }}
              disabled={busy}
              className="rounded-xl bg-background/50 px-3 py-2 text-left text-[11px] text-muted-foreground hover:text-foreground disabled:opacity-50"
            >
              <Sparkles className="mr-1 inline h-3 w-3" />
              {p}
            </button>
          ))}
        </div>

        {busy && <p className="text-xs text-muted-foreground">Arbeite…</p>}
        {err && <p className="text-xs text-destructive">{err}</p>}
        {msg && <p className="text-xs text-primary">{msg}</p>}
        {reply && <p className="text-sm">{reply}</p>}
      </div>

      {/* Vorschläge */}
      {proposals.length > 0 && (
        <div className="glass rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">Vorschläge ({proposals.length})</h3>
            {blockedCount > 0 && (
              <span className="text-[11px] text-destructive">{blockedCount} blockiert</span>
            )}
          </div>
          <ul className="space-y-2">
            {proposals.map((p, i) => {
              const blocked = hasBlocker(p.issues);
              return (
                <li key={`${p.target}-${i}`} className="rounded-xl bg-background/50 p-3 text-xs">
                  <div className="flex items-start gap-2">
                    <input
                      type="checkbox"
                      checked={!!selected[i] && !blocked}
                      disabled={blocked}
                      onChange={(e) => setSelected((prev) => ({ ...prev, [i]: e.target.checked }))}
                      aria-label={`${p.target} übernehmen`}
                      className="mt-0.5 h-4 w-4"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium">{p.target}</p>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] ${RISK_CLASS[p.risk]}`}
                        >
                          Risiko: {RISK_LABEL[p.risk]}
                        </span>
                      </div>
                      <p className="mt-1 break-words text-muted-foreground">
                        Vorher: {short(p.old_value)}
                      </p>
                      <p className="break-words text-foreground">Nachher: {short(p.new_value)}</p>
                      {p.issues.map((issue, k) => (
                        <IssueLine key={k} issue={issue} />
                      ))}
                      <button
                        onClick={() => setProposals((prev) => prev.filter((_, j) => j !== i))}
                        className="mt-2 text-[11px] text-muted-foreground underline"
                      >
                        Entfernen
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
          <button
            onClick={() => void apply()}
            disabled={busy || chosen.length === 0}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50"
          >
            <Check className="h-4 w-4" /> {chosen.length} Änderung
            {chosen.length === 1 ? "" : "en"} übernehmen
          </button>
        </div>
      )}

      {/* Presets */}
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

      {/* Manuelle Design-Regler */}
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

      {/* Verlauf */}
      <div className="glass rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold">Verlauf</h3>
          <button
            onClick={() => void loadAll()}
            aria-label="Verlauf neu laden"
            className="text-xs text-muted-foreground hover:text-foreground"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        </div>
        {history.length === 0 ? (
          <p className="text-xs text-muted-foreground">Noch keine Änderungen.</p>
        ) : (
          <ul className="space-y-2">
            {history.map((h) => (
              <li key={h.id} className="rounded-xl bg-background/50 p-3 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-medium">{h.target}</p>
                    <p className="break-words text-muted-foreground">
                      {short(h.old_value, 40)} → {short(h.new_value, 40)}
                    </p>
                    <time className="text-[11px] text-muted-foreground">
                      {new Date(h.created_at).toLocaleString("de-DE")}
                    </time>
                  </div>
                  {h.reverted ? (
                    <span className="text-[11px] text-muted-foreground">zurückgesetzt</span>
                  ) : (
                    <button
                      onClick={() => void undo(h.id)}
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
    </div>
  );
}
