import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  BookOpen,
  Bot,
  CheckCircle2,
  Database,
  GitCommit,
  Inbox,
  RefreshCw,
  RotateCcw,
} from "lucide-react";
import { adminGetAnalytics } from "@/lib/adminAnalytics.functions";
import { adminGetAiSettings, type AdminAiState } from "@/lib/adminAi.functions";
import { adminListSubmissions, adminWhoami } from "@/lib/admin.functions";
import { adminListFeatureFlags } from "@/lib/adminContent.functions";
import { copilotHistory, type LogRow } from "@/lib/adminCopilot.functions";
import {
  adminGetSystemSnapshot,
  type AdminSystemSnapshot,
} from "@/lib/adminSystemStatus.functions";
import { AdminReleaseOperationsPanel } from "@/components/admin/AdminReleaseOperationsPanel";

export type AdminControlAction = "marleen" | "submissions" | "stats" | "keys" | "pro";

type SubmissionSummary = {
  status?: string | null;
};

type FeatureFlagSummary = {
  key: string;
  page?: string | null;
  label?: string | null;
  enabled: boolean;
  updated_at?: string | null;
};

type AnalyticsLoad = Awaited<ReturnType<typeof adminGetAnalytics>>;

type Snapshot = {
  system: AdminSystemSnapshot | null;
  ai: AdminAiState | null;
  analytics: AnalyticsLoad | null;
  submissions: SubmissionSummary[] | null;
  featureFlags: FeatureFlagSummary[] | null;
  history: LogRow[] | null;
};

type Tone = "ok" | "warn" | "bad" | "neutral";

const TONE_CLASS: Record<Tone, string> = {
  ok: "border-emerald-500/30 bg-emerald-500/5",
  warn: "border-amber-500/30 bg-amber-500/5",
  bad: "border-destructive/35 bg-destructive/5",
  neutral: "border-border bg-muted/10",
};

const DOT_CLASS: Record<Tone, string> = {
  ok: "bg-emerald-400",
  warn: "bg-amber-400",
  bad: "bg-destructive",
  neutral: "bg-muted-foreground",
};

async function safe<T>(promise: Promise<T>): Promise<T | null> {
  try {
    return await promise;
  } catch {
    return null;
  }
}

function StatusCard({
  label,
  value,
  detail,
  tone,
  icon: Icon,
}: {
  label: string;
  value: string;
  detail: string;
  tone: Tone;
  icon: typeof Activity;
}) {
  return (
    <div className={`min-w-0 border p-3 ${TONE_CLASS[tone]}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
          {label}
        </span>
        <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
      </div>
      <div className="mt-2 flex items-center gap-2">
        <span className={`h-2 w-2 shrink-0 rounded-full ${DOT_CLASS[tone]}`} />
        <span className="truncate text-sm font-semibold">{value}</span>
      </div>
      <p className="mt-1 truncate text-[11px] text-muted-foreground" title={detail}>
        {detail}
      </p>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="border border-border/70 p-3">
      <div className="text-[10px] uppercase tracking-[0.1em] text-muted-foreground">{label}</div>
      <div className="mt-1 text-lg font-semibold tabular-nums">{value}</div>
    </div>
  );
}

const nf = (n: number) => n.toLocaleString("de-DE");

export function AdminCeoControlCenter({
  variant = "compact",
  onAction,
}: {
  variant?: "compact" | "full";
  onAction: (action: AdminControlAction) => void;
}) {
  const [snapshot, setSnapshot] = useState<Snapshot>({
    system: null,
    ai: null,
    analytics: null,
    submissions: null,
    featureFlags: null,
    history: null,
  });
  const [loading, setLoading] = useState(true);
  const [loadedOnce, setLoadedOnce] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const [identity, system, ai, analytics, submissions, featureFlags, history] = await Promise.all(
      [
        safe(adminWhoami()),
        safe(adminGetSystemSnapshot()),
        safe(adminGetAiSettings()),
        safe(adminGetAnalytics({ data: { period: "7d", includeInternal: false } })),
        safe(adminListSubmissions()),
        safe(adminListFeatureFlags()),
        safe(copilotHistory({ data: { days: 7, status: "all", limit: 80 } })),
      ],
    );

    setSnapshot({
      system,
      ai,
      analytics,
      submissions:
        identity?.isAdmin && Array.isArray(submissions)
          ? (submissions as SubmissionSummary[])
          : null,
      featureFlags:
        identity?.isAdmin && Array.isArray(featureFlags)
          ? (featureFlags as FeatureFlagSummary[])
          : null,
      history: identity?.isAdmin && Array.isArray(history) ? history : null,
    });
    setLoadedOnce(true);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const analytics =
    snapshot.analytics && !snapshot.analytics.authRequired ? snapshot.analytics.current : null;
  const providerCount =
    Number(Boolean(snapshot.ai?.providers.groq)) + Number(Boolean(snapshot.ai?.providers.gateway));
  const newSubmissions = (snapshot.submissions ?? []).filter(
    (item) => item.status === "new",
  ).length;
  const reviewingSubmissions = (snapshot.submissions ?? []).filter(
    (item) => item.status === "reviewing",
  ).length;
  const disabledFlags = (snapshot.featureFlags ?? []).filter((item) => !item.enabled);
  const enabledFlagCount = (snapshot.featureFlags ?? []).filter((item) => item.enabled).length;
  const activeChanges = (snapshot.history ?? []).filter((item) => !item.reverted);
  const revertedChanges = (snapshot.history ?? []).filter((item) => item.reverted);
  const highRiskChanges = (snapshot.history ?? []).filter((item) => item.risk === "high");
  const lastChange = snapshot.history?.[0];

  const attention = useMemo(() => {
    const items: {
      tone: Tone;
      text: string;
      action?: AdminControlAction;
      actionLabel?: string;
    }[] = [];

    if (loadedOnce && !snapshot.system) {
      items.push({
        tone: "neutral",
        text: "Der interne Systemstatus konnte nicht geladen werden.",
        ...(variant === "compact"
          ? { action: "pro" as AdminControlAction, actionLabel: "Profi öffnen" }
          : {}),
      });
    } else if (snapshot.system && snapshot.system.database !== "ok") {
      items.push({
        tone: "bad",
        text: "Der interne Datenbank-Check ist nicht grün.",
        ...(variant === "compact"
          ? { action: "pro" as AdminControlAction, actionLabel: "Profi öffnen" }
          : {}),
      });
    }

    if (snapshot.system?.evidence) {
      const evidence = snapshot.system.evidence;
      if (evidence.freshness === "stale") {
        items.push({
          tone: "bad",
          text: `Der Substanz-Datenstand ist ${evidence.dataAgeDays} Tage alt und muss vor dem nächsten Release geprüft werden.`,
          ...(variant === "compact"
            ? { action: "pro" as AdminControlAction, actionLabel: "Details öffnen" }
            : {}),
        });
      } else if (evidence.freshness === "review") {
        items.push({
          tone: "warn",
          text: `Der Substanz-Datenstand ist ${evidence.dataAgeDays} Tage alt. Redaktionelle Prüfung einplanen.`,
          ...(variant === "compact"
            ? { action: "pro" as AdminControlAction, actionLabel: "Details öffnen" }
            : {}),
        });
      }
      if (evidence.coveragePercent < 100 || evidence.invalidSourceCount > 0) {
        items.push({
          tone: evidence.coveragePercent < 95 || evidence.invalidSourceCount > 0 ? "bad" : "warn",
          text: `Quellenabdeckung: ${evidence.coveragePercent}% · ${evidence.invalidSourceCount} ungültige Quellen-URL(s).`,
          ...(variant === "compact"
            ? { action: "pro" as AdminControlAction, actionLabel: "Details öffnen" }
            : {}),
        });
      }
    }

    if (loadedOnce && !snapshot.ai) {
      items.push({
        tone: "warn",
        text: "Marleen-Status konnte nicht gelesen werden.",
        action: "marleen",
        actionLabel: "Marleen prüfen",
      });
    } else if (snapshot.ai && !snapshot.ai.settings.enabled) {
      items.push({
        tone: "warn",
        text: "Marleen ist aktuell für Besucher deaktiviert.",
        action: "marleen",
        actionLabel: "Marleen prüfen",
      });
    } else if (snapshot.ai && providerCount === 0) {
      items.push({
        tone: "bad",
        text: "Für Marleen ist aktuell kein KI-Anbieter konfiguriert.",
        action: "keys",
        actionLabel: "Zugänge prüfen",
      });
    }

    if (loadedOnce && !snapshot.submissions) {
      items.push({
        tone: "neutral",
        text: "Einsendungen konnten nicht geladen werden.",
        action: "submissions",
        actionLabel: "Einsendungen öffnen",
      });
    } else if (newSubmissions > 0) {
      items.push({
        tone: "warn",
        text: `${newSubmissions} neue Einsendung${newSubmissions === 1 ? "" : "en"} wartet auf Prüfung.`,
        action: "submissions",
        actionLabel: "Öffnen",
      });
    }

    if (loadedOnce && !snapshot.featureFlags) {
      items.push({
        tone: "neutral",
        text: "Der Status der Seiten-Freigaben konnte nicht geladen werden.",
        ...(variant === "compact"
          ? { action: "pro" as AdminControlAction, actionLabel: "Profi öffnen" }
          : {}),
      });
    } else if (disabledFlags.length > 0) {
      items.push({
        tone: "warn",
        text: `${disabledFlags.length} Funktion${disabledFlags.length === 1 ? " ist" : "en sind"} aktuell für Besucher deaktiviert.`,
        ...(variant === "compact"
          ? { action: "pro" as AdminControlAction, actionLabel: "Freigaben prüfen" }
          : {}),
      });
    }

    if (loadedOnce && !analytics) {
      items.push({
        tone: "neutral",
        text: "Die 7-Tage-Nutzungszahlen konnten nicht geladen werden.",
        action: "stats",
        actionLabel: "Statistik öffnen",
      });
    }

    const priority: Record<Tone, number> = { bad: 0, warn: 1, neutral: 2, ok: 3 };
    return items.sort((a, b) => priority[a.tone] - priority[b.tone]);
  }, [
    analytics,
    disabledFlags.length,
    loadedOnce,
    newSubmissions,
    providerCount,
    snapshot.ai,
    snapshot.featureFlags,
    snapshot.submissions,
    snapshot.system,
    variant,
  ]);

  const systemTone: Tone =
    !loadedOnce || !snapshot.system ? "neutral" : snapshot.system.database === "ok" ? "ok" : "bad";
  const aiTone: Tone =
    !loadedOnce || !snapshot.ai
      ? "neutral"
      : !snapshot.ai.settings.enabled
        ? "warn"
        : providerCount === 0
          ? "bad"
          : "ok";
  const submissionsTone: Tone = !snapshot.submissions
    ? "neutral"
    : newSubmissions > 0
      ? "warn"
      : "ok";
  const evidenceTone: Tone = !snapshot.system?.evidence
    ? "neutral"
    : snapshot.system.evidence.freshness === "stale" ||
        snapshot.system.evidence.coveragePercent < 95 ||
        snapshot.system.evidence.invalidSourceCount > 0
      ? "bad"
      : snapshot.system.evidence.freshness === "review" ||
          snapshot.system.evidence.coveragePercent < 100
        ? "warn"
        : "ok";

  const environmentLabel =
    snapshot.system?.environment === "production"
      ? "Production"
      : snapshot.system?.environment || "Status offen";
  const commitLabel = snapshot.system?.commit ? ` · ${snapshot.system.commit}` : "";
  const lastChangeLabel = lastChange
    ? new Date(lastChange.created_at).toLocaleString("de-DE", {
        dateStyle: "short",
        timeStyle: "short",
      })
    : snapshot.history
      ? "Keine in 7 Tagen"
      : "Status offen";
  const visibleAttention = attention.length
    ? attention
    : [{ tone: "neutral" as Tone, text: "Status wird geladen …" }];

  return (
    <section
      className="space-y-4 rounded-2xl border border-border/70 bg-card/80 p-4 shadow-lg shadow-black/10 sm:p-5"
      aria-labelledby="ceo-control-center-title"
    >
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="tag-label">RaveSafe · CEO Control Center</p>
          <h2 id="ceo-control-center-title" className="text-lg font-semibold">
            Was braucht gerade deine Aufmerksamkeit?
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Read-only Übersicht aus bestehenden Admin-Daten. Keine Änderung wird hier automatisch
            veröffentlicht.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="inline-flex min-h-10 items-center gap-2 border border-border px-3 text-xs font-semibold disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          {loading ? "Prüfe …" : "Aktualisieren"}
        </button>
      </div>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        <StatusCard
          label="System"
          value={
            !snapshot.system
              ? "Status offen"
              : snapshot.system.database === "ok"
                ? environmentLabel
                : "Prüfung nötig"
          }
          detail={`${snapshot.system?.database === "ok" ? "Datenbank erreichbar" : "Datenbankstatus unklar"}${commitLabel}`}
          tone={systemTone}
          icon={Database}
        />
        <StatusCard
          label="Marleen"
          value={
            snapshot.ai
              ? snapshot.ai.settings.enabled
                ? "Aktiv"
                : "Deaktiviert"
              : loading
                ? "Prüfe …"
                : "Status offen"
          }
          detail={
            snapshot.ai
              ? `${providerCount} Anbieter konfiguriert · ${snapshot.ai.settings.answer_style}`
              : "Kein Status geladen"
          }
          tone={aiTone}
          icon={Bot}
        />
        <StatusCard
          label="Evidenz"
          value={
            snapshot.system?.evidence
              ? `${snapshot.system.evidence.coveragePercent}% belegt`
              : "Status offen"
          }
          detail={
            snapshot.system?.evidence
              ? `${snapshot.system.evidence.substanceCount} Profile · ${snapshot.system.evidence.sourceCount} Quellen · Stand ${snapshot.system.evidence.dataDate}`
              : "Quellenstatus nicht geladen"
          }
          tone={evidenceTone}
          icon={BookOpen}
        />
        <StatusCard
          label="Einsendungen"
          value={snapshot.submissions ? `${newSubmissions} neu` : "Status offen"}
          detail={
            snapshot.submissions
              ? `${reviewingSubmissions} in Prüfung`
              : "Einsendungen nicht geladen"
          }
          tone={submissionsTone}
          icon={Inbox}
        />
        <StatusCard
          label="Letzte Änderung"
          value={lastChangeLabel}
          detail={lastChange?.summary || lastChange?.target || "Änderungsverlauf · 7 Tage"}
          tone="neutral"
          icon={RotateCcw}
        />
      </div>

      <div className="rounded-xl border border-primary/30 bg-primary/5 p-4">
        <div className="flex items-center gap-2">
          {attention.length === 0 && loadedOnce ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          ) : (
            <AlertTriangle className="h-4 w-4 text-amber-400" />
          )}
          <h3 className="text-sm font-semibold">Heute wichtig</h3>
        </div>

        {attention.length === 0 && loadedOnce ? (
          <p className="mt-2 text-xs text-muted-foreground">
            Keine dringenden Hinweise aus Systemstatus, Marleen und Einsendungen.
          </p>
        ) : (
          <div className="mt-2 grid gap-2">
            {visibleAttention.slice(0, variant === "compact" ? 3 : 6).map((item, index) => (
              <div
                key={`${item.text}-${index}`}
                className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2 first:border-t-0 first:pt-0"
              >
                <div className="flex min-w-0 items-start gap-2 text-xs">
                  <span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${DOT_CLASS[item.tone]}`} />
                  <span>{item.text}</span>
                </div>
                {item.action && item.actionLabel ? (
                  <button
                    type="button"
                    onClick={() => onAction(item.action!)}
                    className="min-h-9 border border-border px-2 text-[11px] font-semibold"
                  >
                    {item.actionLabel}
                  </button>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </div>

      {variant === "full" ? (
        <>
          <section className="border border-border p-3">
            <div className="flex items-center gap-2">
              <GitCommit className="h-4 w-4 text-primary" />
              <h3 className="text-sm font-semibold">Release & Infrastruktur</h3>
            </div>
            <dl className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
              <div className="border border-border/60 p-2">
                <dt className="text-muted-foreground">Umgebung</dt>
                <dd className="mt-1 font-medium">{environmentLabel}</dd>
              </div>
              <div className="border border-border/60 p-2">
                <dt className="text-muted-foreground">Branch / Commit</dt>
                <dd className="mt-1 break-all font-mono text-[11px]">
                  {snapshot.system?.branch ?? "—"} · {snapshot.system?.commit ?? "—"}
                </dd>
              </div>
              <div className="border border-border/60 p-2">
                <dt className="text-muted-foreground">Datenbank</dt>
                <dd className="mt-1 font-medium">
                  {!snapshot.system
                    ? "Status offen"
                    : snapshot.system.database === "ok"
                      ? "Erreichbar"
                      : "Prüfung nötig"}
                </dd>
              </div>
              <div className="border border-border/60 p-2">
                <dt className="text-muted-foreground">Evidenz-Datenstand</dt>
                <dd className="mt-1 font-medium">
                  {snapshot.system?.evidence
                    ? `${snapshot.system.evidence.coveragePercent}% · ${snapshot.system.evidence.dataAgeDays} Tage alt`
                    : "Status offen"}
                </dd>
              </div>
              <div className="border border-border/60 p-2">
                <dt className="text-muted-foreground">Release-Metadaten</dt>
                <dd className="mt-1 text-muted-foreground">
                  {snapshot.system?.deploymentUrl ??
                    snapshot.system?.productionUrl ??
                    "lokal / nicht verfügbar"}
                </dd>
              </div>
            </dl>
          </section>

          <section className="space-y-2">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-primary" />
              <h3 className="text-sm font-semibold">Seiten & Feature-Flags</h3>
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              <Metric
                label="Verwaltet"
                value={snapshot.featureFlags ? nf(snapshot.featureFlags.length) : "—"}
              />
              <Metric label="Aktiv" value={snapshot.featureFlags ? nf(enabledFlagCount) : "—"} />
              <Metric
                label="Deaktiviert"
                value={snapshot.featureFlags ? nf(disabledFlags.length) : "—"}
              />
            </div>
            <div className="border border-border/70 p-3 text-xs">
              {!snapshot.featureFlags ? (
                <p className="text-muted-foreground">Feature-Status nicht verfügbar.</p>
              ) : disabledFlags.length === 0 ? (
                <p className="text-muted-foreground">
                  Alle verwalteten Funktionen sind freigeschaltet.
                </p>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {disabledFlags.slice(0, 8).map((flag) => (
                    <div key={flag.key} className="border border-amber-500/30 bg-amber-500/5 p-2">
                      <div className="font-semibold">{flag.label || flag.key}</div>
                      <div className="mt-0.5 text-[11px] text-muted-foreground">
                        {flag.page ? `/${flag.page}` : flag.key} · deaktiviert
                      </div>
                    </div>
                  ))}
                  {disabledFlags.length > 8 ? (
                    <p className="text-[11px] text-muted-foreground">
                      + {nf(disabledFlags.length - 8)} weitere deaktivierte Funktionen
                    </p>
                  ) : null}
                </div>
              )}
            </div>
          </section>

          <section className="space-y-2">
            <div className="flex items-center gap-2">
              <RotateCcw className="h-4 w-4 text-primary" />
              <h3 className="text-sm font-semibold">Änderungen · letzte 7 Tage</h3>
            </div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              <Metric label="Gesamt" value={snapshot.history ? nf(snapshot.history.length) : "—"} />
              <Metric label="Aktiv" value={snapshot.history ? nf(activeChanges.length) : "—"} />
              <Metric
                label="Zurückgenommen"
                value={snapshot.history ? nf(revertedChanges.length) : "—"}
              />
              <Metric
                label="High-Risk protokolliert"
                value={snapshot.history ? nf(highRiskChanges.length) : "—"}
              />
            </div>
            <div className="border border-border/70">
              {!snapshot.history ? (
                <p className="p-3 text-xs text-muted-foreground">
                  Änderungsverlauf nicht verfügbar.
                </p>
              ) : snapshot.history.length === 0 ? (
                <p className="p-3 text-xs text-muted-foreground">
                  Keine Änderungen in den letzten 7 Tagen.
                </p>
              ) : (
                <div className="divide-y divide-border/70">
                  {snapshot.history.slice(0, 8).map((item) => (
                    <div key={item.id} className="p-3 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] uppercase tracking-[0.08em] text-muted-foreground">
                        <span>
                          {new Date(item.created_at).toLocaleString("de-DE", {
                            dateStyle: "short",
                            timeStyle: "short",
                          })}
                        </span>
                        <span>
                          {item.reverted
                            ? "zurückgenommen"
                            : item.risk
                              ? `Risiko: ${item.risk}`
                              : "aktiv"}
                        </span>
                      </div>
                      <p className="mt-1 font-semibold">{item.summary || item.target}</p>
                      <p className="mt-1 break-all font-mono text-[10px] text-muted-foreground">
                        {item.tool} · {item.target}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          <AdminReleaseOperationsPanel />

          <section className="space-y-2">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-primary" />
              <h3 className="text-sm font-semibold">Nutzung · letzte 7 Tage</h3>
            </div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              <Metric label="Besuche" value={analytics ? nf(analytics.totals.visits) : "—"} />
              <Metric label="Seitenaufrufe" value={analytics ? nf(analytics.totals.views) : "—"} />
              <Metric
                label="Marleen-Chats"
                value={analytics ? nf(analytics.features.marleen_chat) : "—"}
              />
              <Metric
                label="Mix-Checks"
                value={analytics ? nf(analytics.features.mix_check) : "—"}
              />
              <Metric
                label="Akut-Coach"
                value={analytics ? nf(analytics.features.akut_coach) : "—"}
              />
              <Metric
                label="PWA installiert"
                value={analytics ? nf(analytics.features.pwa_installed) : "—"}
              />
            </div>
          </section>
        </>
      ) : null}
    </section>
  );
}
