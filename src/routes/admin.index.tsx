import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  LogOut,
  Plus,
  Pencil,
  Trash2,
  Save,
  Eye,
  EyeOff,
  Lock,
  Fingerprint,
  KeyRound,
  Delete,
  ArrowLeft,
  Mail,
  Search,
  X,
  ChevronDown,
  LayoutGrid,
  FileText,
  Type,
  FlaskConical,
  Newspaper,
  Inbox,
  Bot,
  Sparkles,
  BarChart3,
  Radio,
  Users,
  Wrench,
  ShieldCheck,
  SlidersHorizontal,
  Activity,
  type LucideIcon,
} from "lucide-react";

import { slugify, type Post } from "@/lib/posts";
import {
  adminLogin,
  adminLogout,
  adminWhoami,
  adminListPosts,
  adminUpsertPost,
  adminTogglePublish,
  adminDeletePost,
} from "@/lib/admin.functions";
import {
  readAdminAudit,
  logAdminAudit,
  clearAdminAudit,
  labelFor as auditLabel,
  type AdminAuditEntry,
} from "@/lib/adminAudit";
import { AdminStatsTab } from "@/components/admin/AdminStatsTab";
import { AdminTextsTab } from "@/components/admin/AdminTextsTab";
import { AdminSubstancesTab } from "@/components/admin/AdminSubstancesTab";
import { AdminMixTab } from "@/components/admin/AdminMixTab";
import { AdminPagesTab } from "@/components/admin/AdminPagesTab";
import { AdminSessionsTab } from "@/components/admin/AdminSessionsTab";
import { AdminLiveBadge } from "@/components/admin/AdminLiveBadge";
import { AdminSiteContentTab } from "@/components/admin/AdminSiteContentTab";
import { AdminDevTab } from "@/components/admin/AdminDevTab";
import { AdminUsersTab } from "@/components/admin/AdminUsersTab";
import { AdminSubmissionsTab } from "@/components/admin/AdminSubmissionsTab";
import { AdminAiTab } from "@/components/admin/AdminAiTab";
import AdminQualityTab from "@/components/admin/AdminQualityTab";
import { AdminCopilotTab } from "@/components/admin/AdminCopilotTab";
import { AdminGuidedWorkflow, type GuidedPresetId } from "@/components/admin/AdminGuidedWorkflow";
import { AdminAutoFixAgentTab } from "@/components/admin/AdminAutoFixAgentTab";
import { AdminKeysTab } from "@/components/admin/AdminKeysTab";
import { AdminStandardDashboard } from "@/components/admin/AdminStandardDashboard";
import {
  AdminCeoControlCenter,
  type AdminControlAction,
} from "@/components/admin/AdminCeoControlCenter";
import { supabase } from "@/integrations/supabase/client";
import { adminMagicExchange } from "@/lib/adminMagic.functions";
import { ADMIN_MAGIC_EMAIL } from "@/lib/adminMagic.constants";
import {
  adminPasskeyStatus,
  adminPasskeyAuthOptions,
  adminPasskeyAuthVerify,
} from "@/lib/adminPasskey.functions";
import { adminLoginWithRecoveryCode } from "@/lib/adminRecovery.functions";
import { RecoveryRenewal } from "@/components/admin/RecoveryRenewal";
import { adminDeviceLogin } from "@/lib/adminDevice.functions";
import {
  ADMIN_ROLE_LABEL,
  adminRoleCan,
  type AdminCapability,
  type AdminRole,
} from "@/lib/adminRoles";
import { AdminStepUpCard } from "@/components/admin/AdminStepUpCard";

const ADMIN_FAILED_KEY = "ravesave_admin_failed_count";
const ADMIN_LOCKOUT_KEY = "ravesave_admin_lockout_until";
const ADMIN_LOCKOUT_MS = 15 * 60 * 1000; // 15min
const ADMIN_MAX_ATTEMPTS = 5;

function readLs(key: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}
function writeLs(key: string, value: string | null) {
  if (typeof window === "undefined") return;
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    /* ignore */
  }
}

export const Route = createFileRoute("/admin/")({
  component: AdminPage,
  head: () => ({
    meta: [
      { title: "RaveSafe Admin & Ops — RaveSafe" },
      {
        name: "description",
        content:
          "Geschützter RaveSafe-Adminbereich mit getrennten Public-Marleen- und RaveSafe-Ops-Funktionen.",
      },
      { name: "robots", content: "noindex,nofollow" },
      { name: "referrer", content: "no-referrer" },
      { property: "og:title", content: "RaveSafe Admin & Ops" },
      {
        property: "og:description",
        content: "Geschützter RaveSafe-Adminbereich mit Public Marleen und RaveSafe Ops.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

type Mode = { type: "list" } | { type: "edit"; post: Post } | { type: "new" };

type Tab =
  | "system"
  | "pages"
  | "copilot"
  | "autofix"
  | "info"
  | "sessions"
  | "stats"
  | "texts"
  | "substances"
  | "mix"
  | "posts"
  | "submissions"
  | "ai"
  | "quality"
  | "keys"
  | "users"
  | "dev";

const TAB_KEY = "ravesave_admin_tab";
const VIEW_MODE_KEY = "ravesave_admin_view_mode";

type AdminViewMode = "standard" | "pro";

const PRIMARY_TAB_IDS: Tab[] = ["system", "ai", "copilot"];
const STANDARD_SECONDARY_TABS: Tab[] = ["posts", "submissions", "stats", "sessions"];
const STANDARD_ALLOWED_TABS = new Set<Tab>(["system", "copilot", ...STANDARD_SECONDARY_TABS]);

const TAB_CAPABILITY: Record<Tab, AdminCapability> = {
  system: "read",
  pages: "ops_apply",
  copilot: "ops_apply",
  autofix: "ops_apply",
  info: "read",
  sessions: "read",
  stats: "read",
  texts: "read",
  substances: "read",
  mix: "read",
  posts: "read",
  submissions: "read",
  ai: "ops_apply",
  quality: "ops_apply",
  keys: "access_manage",
  users: "access_manage",
  dev: "access_manage",
};

type TabItem = { id: Tab; label: string; desc: string; icon: LucideIcon; keywords?: string };

const TAB_GROUPS: { group: string; hint: string; items: TabItem[] }[] = [
  {
    group: "Inhalt & Seiten",
    hint: "Was Besucher sehen",
    items: [
      {
        id: "pages",
        label: "Seiten",
        desc: "Seiten an- oder abschalten",
        icon: LayoutGrid,
        keywords: "sperren freigeben feature flags routen",
      },
      {
        id: "info",
        label: "Info-Texte",
        desc: "Längere redaktionelle Inhalte",
        icon: FileText,
        keywords: "artikel wissen inhalte",
      },
      {
        id: "texts",
        label: "Alle Texte",
        desc: "Beschriftungen der Oberfläche",
        icon: Type,
        keywords: "ui labels buttons übersetzung",
      },
      {
        id: "substances",
        label: "Substanzen",
        desc: "Angaben und Warnhinweise",
        icon: FlaskConical,
        keywords: "dosis wirkung mix daten",
      },
      {
        id: "mix",
        label: "Mischkonsum",
        desc: "Eigene Kombi-Bewertungen",
        icon: FlaskConical,
        keywords: "mix kombination interaktion risiko",
      },
      {
        id: "posts",
        label: "Beiträge",
        desc: "Erfahrungsberichte verwalten",
        icon: Newspaper,
        keywords: "blog erfahrungen veröffentlichen",
      },
      {
        id: "submissions",
        label: "Einsendungen",
        desc: "Eingereichte Beiträge prüfen",
        icon: Inbox,
        keywords: "leser vorschläge moderation",
      },
    ],
  },
  {
    group: "KI & Design",
    hint: "Marleen und Aussehen",
    items: [
      {
        id: "copilot",
        label: "RaveSafe Ops",
        desc: "Interne KI für Diagnose, Änderungen, Tests und Release",
        icon: Sparkles,
        keywords: "ops ki änderungen coding design qualität release prompt diagnose fix agent",
      },
      {
        id: "autofix",
        label: "Ops AutoFix",
        desc: "Diagnose, Fix, Retest und Protokoll",
        icon: Wrench,
        keywords: "autofix test fehler fix retest agent bot diagnose deployment",
      },
      {
        id: "ai",
        label: "Public Marleen",
        desc: "Öffentliche KI: Modell, Ton und Sicherheitsregeln",
        icon: Bot,
        keywords: "public marleen provider groq modell persona sicherheit",
      },
    ],
  },
  {
    group: "Betrieb",
    hint: "Zahlen, Zugänge, Technik",
    items: [
      {
        id: "system",
        label: "Systemlage",
        desc: "Release, Marleen, Datenbank und offene Arbeit",
        icon: Activity,
        keywords: "status release deployment runtime provider health lage ceo",
      },
      {
        id: "stats",
        label: "Statistik",
        desc: "Besuche, Routen, Ereignisse",
        icon: BarChart3,
        keywords: "analytics zahlen besucher",
      },
      {
        id: "sessions",
        label: "Live-Sessions",
        desc: "Wer gerade online ist",
        icon: Radio,
        keywords: "aktiv online jetzt",
      },
      {
        id: "users",
        label: "Nutzer & Daten",
        desc: "Konten und gespeicherte Daten",
        icon: Users,
        keywords: "accounts löschen dsgvo",
      },
      {
        id: "keys",
        label: "Keys & Zugänge",
        desc: "Admin-Code, Recovery, Gerätelinks",
        icon: KeyRound,
        keywords: "passwort passkey token secrets login",
      },
      {
        id: "dev",
        label: "Entwickler & App",
        desc: "Export, PWA, technische Details",
        icon: Wrench,
        keywords: "backup snapshot deploy",
      },
    ],
  },
];

const ALL_TABS: TabItem[] = TAB_GROUPS.flatMap((g) => g.items);

function AdminPage() {
  const [authState, setAuthState] = useState<"checking" | "in" | "out" | "renew">("checking");
  const [tab, setTab] = useState<Tab>(() => (readLs(TAB_KEY) as Tab | null) ?? "system");
  const [query, setQuery] = useState("");
  const [viewMode, setViewMode] = useState<AdminViewMode>(
    () => (readLs(VIEW_MODE_KEY) as AdminViewMode | null) ?? "standard",
  );
  const [modeNotice, setModeNotice] = useState("");
  const [standardWorkflowPreset, setStandardWorkflowPreset] = useState<GuidedPresetId>("text");
  const [standardWorkflowTask, setStandardWorkflowTask] = useState("");
  const [adminRole, setAdminRole] = useState<AdminRole>("viewer");

  const roleAllowsTab = (next: Tab) => adminRoleCan(adminRole, TAB_CAPABILITY[next]);
  const effectiveTab =
    (viewMode === "standard" && !STANDARD_ALLOWED_TABS.has(tab)) || !roleAllowsTab(tab)
      ? "system"
      : tab;
  const active = ALL_TABS.find((t) => t.id === effectiveTab) ?? ALL_TABS[0]!;
  const ActiveIcon = active.icon;

  const visibleGroups = useMemo(() => {
    const groups =
      viewMode === "pro"
        ? TAB_GROUPS
        : TAB_GROUPS.map((g) => ({
            ...g,
            items: g.items.filter(
              (t) =>
                STANDARD_ALLOWED_TABS.has(t.id) && adminRoleCan(adminRole, TAB_CAPABILITY[t.id]),
            ),
          })).filter((g) => g.items.length > 0);
    const roleFiltered = groups
      .map((group) => ({
        ...group,
        items: group.items.filter((item) => adminRoleCan(adminRole, TAB_CAPABILITY[item.id])),
      }))
      .filter((group) => group.items.length > 0);
    const q = query.trim().toLowerCase();
    if (!q) return roleFiltered;
    return roleFiltered
      .map((g) => ({
        ...g,
        items: g.items.filter((t) =>
          `${t.label} ${t.desc} ${t.keywords ?? ""} ${g.group}`.toLowerCase().includes(q),
        ),
      }))
      .filter((g) => g.items.length > 0);
  }, [adminRole, query, viewMode]);

  function selectTab(next: Tab) {
    if (!roleAllowsTab(next)) {
      setModeNotice("Dieser Bereich ist für deine Admin-Rolle nicht freigegeben.");
      setTab("system");
      writeLs(TAB_KEY, "system");
      return;
    }
    setTab(next);
    writeLs(TAB_KEY, next);
    setQuery("");
  }

  function openStandardWorkflow(preset: GuidedPresetId, task = "") {
    setStandardWorkflowPreset(preset);
    setStandardWorkflowTask(task);
    selectTab("copilot");
  }

  function handleControlAction(action: AdminControlAction) {
    if (action === "marleen") selectTab("ai");
    else if (action === "submissions" || action === "stats" || action === "keys") selectTab(action);
    else if (action === "pro") switchViewMode("pro");
  }

  function switchViewMode(next: AdminViewMode) {
    if (next === viewMode) return;
    if (
      next === "pro" &&
      !window.confirm(
        "Profi-Modus zeigt technische und sensible Verwaltungsbereiche. Die bestehenden Freigaben, Preview-Schritte und Schutzregeln bleiben weiterhin aktiv. Profi-Modus öffnen?",
      )
    ) {
      return;
    }

    setViewMode(next);
    writeLs(VIEW_MODE_KEY, next);
    setModeNotice(
      next === "pro"
        ? "Profi-Modus aktiv: vollständige Werkzeuge sichtbar. Sicherheitsregeln bleiben unverändert."
        : "Standardmodus aktiv: technische Bereiche sind ausgeblendet, nicht deaktiviert.",
    );

    if (next === "standard" && !STANDARD_ALLOWED_TABS.has(tab)) {
      setStandardWorkflowPreset("text");
      setStandardWorkflowTask("");
      selectTab("system");
    }
  }

  useEffect(() => {
    if (authState !== "in") return;
    let active = true;
    const refreshIdentity = async () => {
      try {
        const identity = await adminWhoami();
        if (!active) return;
        setAdminRole(identity.role);
        if (!identity.isAdmin) setAuthState("out");
      } catch {
        if (active) {
          setAdminRole("viewer");
          setAuthState("out");
        }
      }
    };
    void refreshIdentity();
    const timer = window.setInterval(() => void refreshIdentity(), 30_000);
    window.addEventListener("focus", refreshIdentity);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", refreshIdentity);
    };
  }, [authState]);

  useEffect(() => {
    if (viewMode === "standard" && !STANDARD_ALLOWED_TABS.has(tab)) {
      setStandardWorkflowPreset("text");
      setStandardWorkflowTask("");
      selectTab("system");
    }
    // Normalisiert nur eine zuvor im Profi-Modus gespeicherte Registerkarte.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewMode]);

  async function tryDeviceLogin(): Promise<boolean> {
    if (typeof window === "undefined") return false;
    const url = new URL(window.location.href);
    const fromUrl = url.searchParams.get("dt");
    const token = fromUrl;
    if (!token) return false;
    try {
      const r = await adminDeviceLogin({ data: { token } });
      if (!r.ok) return false;
      if (fromUrl) {
        url.searchParams.delete("dt");
        window.history.replaceState({}, "", url.pathname + url.search + url.hash);
      }
      return true;
    } catch {
      return false;
    }
  }

  async function check() {
    try {
      const r = await adminWhoami();
      if (r.isAdmin) {
        setAuthState("in");
        return;
      }
      if (await tryDeviceLogin()) {
        logAdminAudit("login_success", "Gerätelink");
        setAuthState("in");
        return;
      }
      // Magic-Link: falls eine Supabase-Session existiert, gegen Admin-Session tauschen
      try {
        const { data } = await supabase.auth.getSession();
        if (data.session) {
          const ex = await adminMagicExchange();
          if (ex.ok) {
            logAdminAudit("login_success", "Magic-Link");
            setAuthState("in");
            return;
          }
        }
      } catch {
        /* ignore */
      }
      setAuthState("out");
    } catch {
      setAuthState("out");
    }
  }

  useEffect(() => {
    void check();

    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event !== "SIGNED_IN" || !session) return;
      window.setTimeout(() => {
        void adminMagicExchange()
          .then((result) => {
            if (!result.ok) return;
            logAdminAudit("login_success", "Magic-Link");
            setAuthState("in");
          })
          .catch(() => {
            setAuthState("out");
          });
      }, 0);
    });

    return () => data.subscription.unsubscribe();
    // Der Login-Check läuft bewusst nur beim Öffnen der Admin-Seite.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (authState === "checking") {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center text-sm text-muted-foreground">
        Prüfe Admin-Sitzung…
      </div>
    );
  }
  if (authState === "renew") {
    return <RecoveryRenewal onDone={() => setAuthState("in")} />;
  }
  if (authState === "out") {
    return <LoginCard onSuccess={(via) => setAuthState(via === "recovery" ? "renew" : "in")} />;
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 space-y-5">
      <AdminStepUpCard />
      <header className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">RaveSafe Admin</h1>
          <p className="text-xs text-muted-foreground">
            Seite ändern · Marleen · Fehler beheben + Auftrag
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <span className="inline-flex min-h-10 items-center border border-border px-2.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
            {ADMIN_ROLE_LABEL[adminRole]}
          </span>
          <div
            className="inline-flex min-h-10 items-center border border-border bg-background"
            role="group"
            aria-label="Admin-Ansicht"
          >
            <button
              type="button"
              onClick={() => switchViewMode("standard")}
              aria-pressed={viewMode === "standard"}
              className={
                "min-h-9 px-3 text-xs font-semibold transition-colors " +
                (viewMode === "standard"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground")
              }
            >
              Standard
            </button>
            <button
              type="button"
              onClick={() => switchViewMode("pro")}
              aria-pressed={viewMode === "pro"}
              className={
                "min-h-9 border-l border-border px-3 text-xs font-semibold transition-colors " +
                (viewMode === "pro"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground")
              }
            >
              Profi
            </button>
          </div>
          <AdminLiveBadge onShowSessions={() => selectTab("sessions")} />
          <button
            onClick={async () => {
              try {
                await adminLogout();
              } catch {
                /* ignore */
              }
              logAdminAudit("logout");
              setAuthState("out");
            }}
            className="inline-flex min-h-10 items-center gap-2 border border-border px-3 text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground hover:border-destructive/60 hover:text-foreground transition-colors"
          >
            <LogOut className="h-3.5 w-3.5" /> Abmelden
          </button>
        </div>
      </header>

      <div className="flex items-start gap-3 border border-border bg-muted/30 p-3">
        {viewMode === "standard" ? (
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        ) : (
          <SlidersHorizontal className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        )}
        <div className="min-w-0">
          <p className="text-xs font-semibold">
            {viewMode === "standard"
              ? "Standardmodus · klare Aufgaben statt Technik"
              : "Profi-Modus · vollständige Kontrolle"}
          </p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {viewMode === "standard"
              ? "Alltagsaufgaben bleiben sichtbar; technische und sensible Werkzeuge werden ausgeblendet."
              : "Alle Admin-Bereiche sind sichtbar. Freigaben, Preview, Rollback und geschützte Bereiche bleiben unverändert."}
          </p>
          {modeNotice ? <p className="mt-1 text-[11px] text-primary">{modeNotice}</p> : null}
        </div>
      </div>

      {viewMode === "standard" && effectiveTab === "system" ? (
        <AdminStandardDashboard
          onSelect={selectTab}
          onWorkflow={openStandardWorkflow}
          onOpenPro={() => switchViewMode("pro")}
        />
      ) : null}

      <nav
        className={
          "relative z-40 overflow-visible border border-border bg-background/95 backdrop-blur-md " +
          (viewMode === "pro" ? "" : "hidden")
        }
        aria-label="Admin-Hauptnavigation"
      >
        <div className="grid gap-2 p-3 sm:grid-cols-4">
          {(
            [
              ["system", "Systemlage", "Release, Marleen und offene Arbeit", Activity],
              ["ai", "Marleen", "Öffentliche Besucher-KI", Bot],
              [
                "copilot",
                "Fehler beheben + Auftrag",
                "Prüfen, ändern, Preview und Release",
                Sparkles,
              ],
            ] as [Tab, string, string, LucideIcon][]
          )
            .filter(([id]) => roleAllowsTab(id))
            .map(([id, label, desc, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => selectTab(id)}
                aria-current={tab === id ? "page" : undefined}
                className={
                  "flex min-h-12 items-center gap-3 border p-3 text-left transition-colors sm:min-h-20 sm:flex-col sm:items-start sm:justify-center " +
                  (tab === id
                    ? "border-primary bg-primary/10"
                    : "border-border hover:border-primary/50 hover:bg-muted/40")
                }
              >
                <Icon
                  className={
                    "h-5 w-5 shrink-0 " +
                    (tab === id ? "text-primary" : "text-muted-foreground")
                  }
                />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold">{label}</span>
                  <span className="block text-[11px] text-muted-foreground">{desc}</span>
                </span>
              </button>
            ))}
          <details className="relative border border-border">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between px-3 text-sm font-semibold sm:min-h-20 sm:items-start sm:pt-4">
              {viewMode === "pro" ? "Alle Werkzeuge" : "Mehr Aufgaben"}
              <ChevronDown className="h-4 w-4 text-muted-foreground" />
            </summary>
            <div className="border-t border-border p-2 sm:absolute sm:right-0 sm:top-full sm:z-50 sm:w-64 sm:bg-background sm:shadow-xl">
              <div className="grid gap-1">
                {ALL_TABS.filter(
                  (t) =>
                    roleAllowsTab(t.id) &&
                    (viewMode === "pro"
                      ? !PRIMARY_TAB_IDS.includes(t.id)
                      : STANDARD_SECONDARY_TABS.includes(t.id)),
                ).map((t) => {
                  const Icon = t.icon;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => selectTab(t.id)}
                      className={
                        "flex min-h-10 items-center gap-2 border px-2.5 text-left text-xs " +
                        (tab === t.id
                          ? "border-primary bg-primary/10 text-foreground"
                          : "border-transparent text-muted-foreground hover:border-border hover:text-foreground")
                      }
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span>{t.label}</span>
                    </button>
                  );
                })}
              </div>
              <div className="mt-2 border-t border-border pt-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={viewMode === "pro" ? "Bereich suchen …" : "Aufgabe suchen …"}
                    aria-label={
                      viewMode === "pro" ? "Admin-Bereich suchen" : "Admin-Aufgabe suchen"
                    }
                    className="min-h-10 w-full border border-border bg-background py-2 pl-8 pr-8 text-xs outline-none focus:border-primary"
                  />
                  {query ? (
                    <button
                      type="button"
                      onClick={() => setQuery("")}
                      aria-label="Suche leeren"
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-muted-foreground"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                </div>
                {query ? (
                  <div className="mt-2 space-y-2">
                    {visibleGroups.map((g) => (
                      <div key={g.group}>
                        <span className="tag-label">{g.group}</span>
                        <div className="grid gap-1">
                          {g.items.map((t) => (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => selectTab(t.id)}
                              className="min-h-10 border border-border px-2 text-left text-xs hover:border-primary/50"
                            >
                              {t.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>
          </details>
        </div>
      </nav>

      {!(viewMode === "standard" && effectiveTab === "system") ? (
        <section className="space-y-4">
          <div className="flex items-start gap-3 border-b border-border pb-3">
            <ActiveIcon className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-semibold leading-tight">{active.label}</h2>
                <span className="border border-border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                  {viewMode === "standard" ? "Standard" : "Profi"}
                </span>
              </div>
              <p className="text-xs text-muted-foreground">{active.desc}</p>
            </div>
            {viewMode === "standard" ? (
              <button
                type="button"
                onClick={() => selectTab("system")}
                className="inline-flex min-h-9 shrink-0 items-center gap-1.5 border border-border px-2.5 text-[11px] font-semibold text-muted-foreground hover:border-primary/50 hover:text-foreground"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Übersicht
              </button>
            ) : null}
          </div>

          {effectiveTab === "system" && (
            <AdminCeoControlCenter variant="full" onAction={handleControlAction} />
          )}
          {effectiveTab === "pages" && <AdminPagesTab />}
          {effectiveTab === "copilot" &&
            (viewMode === "standard" ? (
              <AdminGuidedWorkflow
                key={`${standardWorkflowPreset}:${standardWorkflowTask}`}
                initialPreset={standardWorkflowPreset}
                initialTask={standardWorkflowTask}
                onOpenPro={() => switchViewMode("pro")}
                onNavigate={(target) => selectTab(target)}
              />
            ) : (
              <AdminCopilotTab />
            ))}
          {effectiveTab === "autofix" && <AdminAutoFixAgentTab />}
          {effectiveTab === "info" && <AdminSiteContentTab />}
          {effectiveTab === "ai" && <AdminAiTab />}
          {effectiveTab === "quality" && <AdminQualityTab />}
          {effectiveTab === "keys" && <AdminKeysTab />}
          {effectiveTab === "sessions" && <AdminSessionsTab />}
          {effectiveTab === "stats" && <AdminStatsTab />}
          {effectiveTab === "texts" && <AdminTextsTab />}
          {effectiveTab === "substances" && <AdminSubstancesTab />}
          {effectiveTab === "mix" && <AdminMixTab />}
          {effectiveTab === "posts" && <Dashboard onLogout={() => setAuthState("out")} />}
          {effectiveTab === "submissions" && <AdminSubmissionsTab />}
          {effectiveTab === "users" && <AdminUsersTab />}
          {effectiveTab === "dev" && <AdminDevTab />}
        </section>
      ) : null}
    </div>
  );
}

function LoginCard({ onSuccess }: { onSuccess: (via?: "recovery") => void }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [shake, setShake] = useState(false);
  const [lockedUntil, setLockedUntil] = useState<number>(() => {
    const v = Number(readLs(ADMIN_LOCKOUT_KEY) ?? "0");
    return v > Date.now() ? v : 0;
  });
  const [, force] = useState(0);

  useEffect(() => {
    if (!lockedUntil) return;
    const t = setInterval(() => {
      if (Date.now() >= lockedUntil) {
        writeLs(ADMIN_LOCKOUT_KEY, null);
        writeLs(ADMIN_FAILED_KEY, "0");
        setLockedUntil(0);
      } else {
        force((n) => n + 1);
      }
    }, 1000);
    return () => clearInterval(t);
  }, [lockedUntil]);

  const lockedSecs = lockedUntil ? Math.max(0, Math.ceil((lockedUntil - Date.now()) / 1000)) : 0;
  const isLocked = lockedSecs > 0;

  function registerFailure() {
    const next = Number(readLs(ADMIN_FAILED_KEY) ?? "0") + 1;
    writeLs(ADMIN_FAILED_KEY, String(next));
    logAdminAudit("login_failure", `Versuch ${next}/${ADMIN_MAX_ATTEMPTS}`);
    if (next >= ADMIN_MAX_ATTEMPTS) {
      const until = Date.now() + ADMIN_LOCKOUT_MS;
      writeLs(ADMIN_LOCKOUT_KEY, String(until));
      setLockedUntil(until);
      logAdminAudit("lockout", `${Math.round(ADMIN_LOCKOUT_MS / 60000)} min`);
    }
  }

  async function submit(value: string) {
    if (!value || busy || isLocked) return;
    setBusy(true);
    setErr(null);
    try {
      await adminLogin({ data: { key: value } });
      logAdminAudit("login_success");
      writeLs(ADMIN_FAILED_KEY, "0");
      writeLs(ADMIN_LOCKOUT_KEY, null);
      setLockedUntil(0);
      onSuccess();
    } catch {
      registerFailure();
      setErr("Falscher Code");
      setCode("");
      setShake(true);
      setTimeout(() => setShake(false), 500);
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        try {
          navigator.vibrate?.(120);
        } catch {
          /* ignore */
        }
      }
    } finally {
      setBusy(false);
    }
  }

  function press(digit: string) {
    if (busy || isLocked) return;
    setErr(null);
    const next = code + digit;
    setCode(next);
    if (next.length === PASSCODE_LENGTH) void submit(next);
  }

  // Physische Tastatur unterstützen
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (/^\d$/.test(e.key)) press(e.key);
      else if (e.key === "Backspace") setCode((c) => c.slice(0, -1));
      else if (e.key === "Enter") void submit(code);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // Face ID / Touch ID
  const [bioAvailable, setBioAvailable] = useState(false);
  const [bioBusy, setBioBusy] = useState(false);

  useEffect(() => {
    void (async () => {
      try {
        const [{ platformAuthenticatorIsAvailable }, status] = await Promise.all([
          import("@simplewebauthn/browser"),
          adminPasskeyStatus(),
        ]);
        setBioAvailable(status.available && (await platformAuthenticatorIsAvailable()));
      } catch {
        setBioAvailable(false);
      }
    })();
  }, []);

  async function biometricLogin() {
    if (bioBusy || isLocked) return;
    setBioBusy(true);
    setErr(null);
    try {
      const { startAuthentication } = await import("@simplewebauthn/browser");
      const options = await adminPasskeyAuthOptions();
      const response = await startAuthentication({ optionsJSON: options as never });
      await adminPasskeyAuthVerify({ data: { response } });
      logAdminAudit("login_success", "Face ID / Touch ID");
      onSuccess();
    } catch {
      setErr("Biometrie fehlgeschlagen");
    } finally {
      setBioBusy(false);
    }
  }

  useEffect(() => {
    if (bioAvailable && !isLocked) void biometricLogin();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bioAvailable]);

  // Magic-Link
  const [magicBusy, setMagicBusy] = useState(false);
  const [magicSent, setMagicSent] = useState(false);

  async function sendMagicLink() {
    if (magicBusy) return;
    setMagicBusy(true);
    setErr(null);
    try {
      const redirect =
        typeof window !== "undefined" ? `${window.location.origin}/admin` : undefined;
      const { error } = await supabase.auth.signInWithOtp({
        email: ADMIN_MAGIC_EMAIL,
        options: { emailRedirectTo: redirect },
      });
      if (error) throw new Error(error.message);
      setMagicSent(true);
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "Magic-Link konnte nicht gesendet werden");
    } finally {
      setMagicBusy(false);
    }
  }

  // Recovery-Code
  const [recoveryOpen, setRecoveryOpen] = useState(false);
  const [recoveryCode, setRecoveryCode] = useState("");
  const [recoveryBusy, setRecoveryBusy] = useState(false);

  async function submitRecovery(e: React.FormEvent) {
    e.preventDefault();
    if (recoveryBusy || !recoveryCode.trim()) return;
    setRecoveryBusy(true);
    setErr(null);
    try {
      await adminLoginWithRecoveryCode({ data: { code: recoveryCode.trim() } });
      logAdminAudit("login_success", "Recovery-Code");
      onSuccess("recovery");
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "Recovery-Code ungültig");
    } finally {
      setRecoveryBusy(false);
    }
  }

  const dots = Math.max(PASSCODE_LENGTH, code.length);

  return (
    <div className="mx-auto flex min-h-[80dvh] max-w-sm flex-col items-center justify-center px-6 py-10">
      <div className="flex flex-col items-center gap-2">
        <span className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-border">
          <Lock className="h-5 w-5 text-primary" />
        </span>
        <h1 className="text-lg font-semibold tracking-tight">Code eingeben</h1>
        <p className="text-xs text-muted-foreground">Admin-Zugang für Rave Safe</p>
      </div>

      <div
        className={`mt-7 flex items-center justify-center gap-4 ${shake ? "animate-[shake_0.4s_ease-in-out]" : ""}`}
        aria-label={`${code.length} von ${PASSCODE_LENGTH} Ziffern eingegeben`}
        role="status"
      >
        {Array.from({ length: dots }).map((_, i) => (
          <span
            key={i}
            className={`h-3.5 w-3.5 rounded-full border transition-colors ${
              i < code.length ? "border-foreground bg-foreground" : "border-muted-foreground/50"
            }`}
          />
        ))}
      </div>

      <p className="mt-4 h-5 text-xs text-destructive" role="alert">
        {isLocked
          ? `Zu viele Fehlversuche · noch ${Math.ceil(lockedSecs / 60)} min gesperrt`
          : busy
            ? ""
            : (err ?? "")}
      </p>

      <div className="mt-2 grid grid-cols-3 gap-5">
        {KEYPAD.map((k) =>
          k.digit === null ? (
            k.action === "delete" ? (
              <button
                key="del"
                type="button"
                onClick={() => setCode((c) => c.slice(0, -1))}
                disabled={busy || isLocked || code.length === 0}
                aria-label="Löschen"
                className="inline-flex h-[4.5rem] w-[4.5rem] items-center justify-center text-xs text-muted-foreground transition-opacity disabled:opacity-30"
              >
                <Delete className="h-5 w-5" />
              </button>
            ) : (
              <button
                key="ok"
                type="button"
                onClick={() => void submit(code)}
                disabled={busy || isLocked || code.length === 0}
                aria-label="Bestätigen"
                className="inline-flex h-[4.5rem] w-[4.5rem] items-center justify-center text-xs font-semibold text-primary transition-opacity disabled:opacity-30"
              >
                {busy ? "…" : "OK"}
              </button>
            )
          ) : (
            <button
              key={k.digit}
              type="button"
              onClick={() => press(k.digit!)}
              disabled={busy || isLocked}
              className="inline-flex h-[4.5rem] w-[4.5rem] flex-col items-center justify-center rounded-full border border-border bg-muted/20 text-2xl font-light tracking-wide transition-colors hover:bg-muted/40 active:bg-muted/60 disabled:opacity-40"
            >
              {k.digit}
              {k.letters && (
                <span className="text-[0.55rem] font-medium tracking-[0.18em] text-muted-foreground">
                  {k.letters}
                </span>
              )}
            </button>
          ),
        )}
      </div>

      {bioAvailable && (
        <button
          type="button"
          onClick={() => void biometricLogin()}
          disabled={bioBusy || isLocked}
          className="mt-7 inline-flex items-center gap-2 text-sm font-medium text-primary disabled:opacity-40"
        >
          <Fingerprint className="h-5 w-5" />
          {bioBusy ? "Warte auf Face ID / Touch ID…" : "Mit Face ID / Touch ID entsperren"}
        </button>
      )}

      {recoveryOpen ? (
        <form onSubmit={submitRecovery} className="mt-6 w-full">
          <label htmlFor="recovery" className="text-xs text-muted-foreground">
            Recovery-Code (einmalig verwendbar)
          </label>
          <input
            id="recovery"
            autoFocus
            value={recoveryCode}
            onChange={(e) => setRecoveryCode(e.target.value)}
            placeholder="XXXXX-XXXXX"
            autoComplete="one-time-code"
            className="mt-2 w-full rounded-md border border-border bg-background px-3 py-2 text-center font-mono text-sm tracking-[0.2em] uppercase"
          />
          <div className="mt-3 flex gap-2">
            <button
              type="submit"
              disabled={recoveryBusy || !recoveryCode.trim()}
              className="flex-1 rounded-md bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-40"
            >
              {recoveryBusy ? "Prüfe…" : "Entsperren"}
            </button>
            <button
              type="button"
              onClick={() => {
                setRecoveryOpen(false);
                setRecoveryCode("");
              }}
              className="rounded-md border border-border px-3 py-2 text-sm text-muted-foreground"
            >
              Abbrechen
            </button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => setRecoveryOpen(true)}
          className="mt-5 inline-flex items-center gap-2 text-xs font-medium text-muted-foreground underline-offset-4 hover:underline"
        >
          <KeyRound className="h-4 w-4" />
          Recovery-Code verwenden
        </button>
      )}

      <div className="mt-5 w-full text-center">
        {magicSent ? (
          <p className="text-xs text-primary" role="status">
            Magic-Link an {ADMIN_MAGIC_EMAIL} gesendet — bitte Postfach prüfen (auch Spam).
          </p>
        ) : (
          <button
            type="button"
            onClick={() => void sendMagicLink()}
            disabled={magicBusy}
            className="inline-flex items-center gap-2 text-xs font-medium text-muted-foreground underline-offset-4 hover:underline disabled:opacity-40"
          >
            <Mail className="h-4 w-4" />
            {magicBusy ? "Sende…" : "Magic-Link an Admin-E-Mail senden"}
          </button>
        )}
      </div>

      <p className="mt-8 text-center text-[0.7rem] text-muted-foreground">
        Zugriff wird protokolliert · Code und Biometrie werden ausschließlich serverseitig geprüft.
      </p>
    </div>
  );
}

const PASSCODE_LENGTH = 6;

const KEYPAD: { digit: string | null; letters?: string; action?: "delete" | "ok" }[] = [
  { digit: "1" },
  { digit: "2", letters: "ABC" },
  { digit: "3", letters: "DEF" },
  { digit: "4", letters: "GHI" },
  { digit: "5", letters: "JKL" },
  { digit: "6", letters: "MNO" },
  { digit: "7", letters: "PQRS" },
  { digit: "8", letters: "TUV" },
  { digit: "9", letters: "WXYZ" },
  { digit: null, action: "delete" },
  { digit: "0" },
  { digit: null, action: "ok" },
];

function Dashboard({ onLogout }: { onLogout: () => void }) {
  const [posts, setPosts] = useState<Post[]>([]);
  const [mode, setMode] = useState<Mode>({ type: "list" });
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  async function refresh() {
    setLoading(true);
    try {
      const data = await adminListPosts();
      setPosts(data as Post[]);
      setErr(null);
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Fehler beim Laden");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  async function remove(id: string) {
    if (!confirm("Beitrag wirklich löschen?")) return;
    try {
      await adminDeletePost({ data: { id } });
      refresh();
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : "Löschen fehlgeschlagen");
    }
  }

  async function togglePublish(p: Post) {
    try {
      await adminTogglePublish({ data: { id: p.id } });
      refresh();
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : "Statuswechsel fehlgeschlagen");
    }
  }

  async function logout() {
    try {
      await adminLogout();
    } catch {
      /* ignore */
    }
    logAdminAudit("logout");
    onLogout();
  }

  if (mode.type === "new" || mode.type === "edit") {
    return (
      <PostEditor
        initial={mode.type === "edit" ? mode.post : null}
        onCancel={() => setMode({ type: "list" })}
        onSaved={() => {
          setMode({ type: "list" });
          refresh();
        }}
      />
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 space-y-6">
      <header className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Beiträge</h1>
          <p className="text-sm text-muted-foreground">
            Erstellen, bearbeiten und veröffentlichen.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setMode({ type: "new" })}
            className="inline-flex items-center gap-2 rounded-full bg-aurora animate-aurora px-4 py-2 text-sm font-semibold text-primary-foreground glow"
          >
            <Plus className="h-4 w-4" /> Neuer Beitrag
          </button>
          <button
            onClick={logout}
            className="inline-flex items-center gap-2 rounded-full glass px-3 py-2 text-xs"
          >
            <LogOut className="h-3.5 w-3.5" /> Abmelden
          </button>
        </div>
      </header>

      {err && (
        <div className="rounded-2xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          {err}
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl glass p-8 text-center text-sm text-muted-foreground">Lade…</div>
      ) : posts.length === 0 ? (
        <div className="rounded-2xl glass p-10 text-center text-muted-foreground">
          Noch keine Beiträge.
        </div>
      ) : (
        <ul className="space-y-2">
          {posts.map((p) => (
            <li key={p.id} className="rounded-2xl glass p-4 flex items-start gap-4 flex-wrap">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-semibold">{p.title}</span>
                  <span
                    className={`text-[10px] uppercase tracking-wider rounded-full px-2 py-0.5 ${
                      p.published
                        ? "bg-secondary/20 text-secondary"
                        : "bg-muted/40 text-muted-foreground"
                    }`}
                  >
                    {p.published ? "veröffentlicht" : "Entwurf"}
                  </span>
                  {p.category && (
                    <span className="text-[10px] rounded-full bg-primary/15 text-primary px-2 py-0.5">
                      {p.category}
                    </span>
                  )}
                </div>
                <div className="text-xs text-muted-foreground mt-1">
                  /{p.slug} · zuletzt {new Date(p.updated_at).toLocaleString("de-DE")}
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => togglePublish(p)}
                  className="rounded-full p-2 hover:bg-muted/40 text-muted-foreground hover:text-foreground"
                  title={p.published ? "Unveröffentlichen" : "Veröffentlichen"}
                  aria-label={p.published ? "Unveröffentlichen" : "Veröffentlichen"}
                >
                  {p.published ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
                <button
                  onClick={() => setMode({ type: "edit", post: p })}
                  className="rounded-full p-2 hover:bg-muted/40 text-muted-foreground hover:text-foreground"
                  aria-label="Bearbeiten"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  onClick={() => remove(p.id)}
                  className="rounded-full p-2 hover:bg-destructive/20 text-muted-foreground hover:text-destructive"
                  aria-label="Löschen"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <AuditLogSection />
    </div>
  );
}

function AuditLogSection() {
  const [entries, setEntries] = useState<AdminAuditEntry[]>([]);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    setEntries(readAdminAudit());
  }, [tick]);

  const counts = useMemo(() => {
    const c = { login_success: 0, login_failure: 0, logout: 0, session_expired: 0 } as Record<
      string,
      number
    >;
    for (const e of entries) c[e.type] = (c[e.type] ?? 0) + 1;
    return c;
  }, [entries]);

  function styleFor(type: AdminAuditEntry["type"]) {
    switch (type) {
      case "login_success":
        return "bg-secondary/15 text-secondary";
      case "login_failure":
      case "lockout":
        return "bg-destructive/15 text-destructive";
      case "session_expired":
        return "bg-amber-500/15 text-amber-500";
      case "logout":
        return "bg-muted/40 text-muted-foreground";
      case "setup":
      case "recovery_request":
        return "bg-primary/15 text-primary";
    }
  }

  return (
    <section className="rounded-2xl glass p-5 space-y-4" aria-labelledby="audit-log-heading">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h2 id="audit-log-heading" className="text-lg font-semibold">
            Admin-Audit-Log
          </h2>
          <p className="text-xs text-muted-foreground">
            Lokales Protokoll (nur dieses Gerät) – letzte {entries.length} Einträge.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTick((n) => n + 1)}
            className="rounded-full glass px-3 py-1.5 text-xs"
          >
            Aktualisieren
          </button>
          <button
            type="button"
            onClick={() => {
              if (!confirm("Audit-Log wirklich löschen?")) return;
              clearAdminAudit();
              setTick((n) => n + 1);
            }}
            className="rounded-full glass px-3 py-1.5 text-xs text-muted-foreground hover:text-destructive"
          >
            Leeren
          </button>
        </div>
      </div>

      <dl className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
        <div className="rounded-xl bg-secondary/10 p-2">
          <dt className="text-muted-foreground">Logins</dt>
          <dd className="font-semibold text-secondary">{counts.login_success ?? 0}</dd>
        </div>
        <div className="rounded-xl bg-destructive/10 p-2">
          <dt className="text-muted-foreground">Fehlversuche</dt>
          <dd className="font-semibold text-destructive">{counts.login_failure ?? 0}</dd>
        </div>
        <div className="rounded-xl bg-muted/30 p-2">
          <dt className="text-muted-foreground">Abmeldungen</dt>
          <dd className="font-semibold">{counts.logout ?? 0}</dd>
        </div>
        <div className="rounded-xl bg-amber-500/10 p-2">
          <dt className="text-muted-foreground">Session-Ende</dt>
          <dd className="font-semibold text-amber-500">{counts.session_expired ?? 0}</dd>
        </div>
      </dl>

      {entries.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-6">
          Noch keine Ereignisse aufgezeichnet.
        </p>
      ) : (
        <ul className="space-y-1.5 max-h-96 overflow-y-auto pr-1">
          {entries.map((e, i) => (
            <li
              key={i}
              className="flex items-center justify-between gap-3 rounded-lg bg-muted/20 px-3 py-2 text-xs"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] uppercase tracking-wider ${styleFor(
                    e.type,
                  )}`}
                >
                  {auditLabel(e.type)}
                </span>
                {e.detail && <span className="truncate text-muted-foreground">{e.detail}</span>}
              </div>
              <time className="shrink-0 text-muted-foreground tabular-nums">
                {new Date(e.ts).toLocaleString("de-DE")}
              </time>
            </li>
          ))}
        </ul>
      )}

      <p className="text-[11px] text-muted-foreground">
        Hinweis: Das Log wird ausschließlich lokal in diesem Browser gespeichert. Es geht verloren,
        wenn du den Browser-Speicher leerst, und enthält keine Daten von anderen Geräten.
      </p>
    </section>
  );
}

function PostEditor({
  initial,
  onCancel,
  onSaved,
}: {
  initial: Post | null;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [slug, setSlug] = useState(initial?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(!!initial);
  const [excerpt, setExcerpt] = useState(initial?.excerpt ?? "");
  const [category, setCategory] = useState(initial?.category ?? "");
  const [content, setContent] = useState(initial?.content ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const effectiveSlug = useMemo(
    () => (slugTouched ? slug : slugify(title)),
    [slug, slugTouched, title],
  );

  async function save(publishNow: boolean) {
    setBusy(true);
    setErr(null);
    try {
      const finalSlug = effectiveSlug || slugify(title);
      if (!title.trim() || !finalSlug) {
        throw new Error("Titel und Slug sind erforderlich.");
      }
      await adminUpsertPost({
        data: {
          id: initial?.id,
          title: title.trim(),
          slug: finalSlug,
          excerpt: excerpt.trim() || null,
          category: category.trim() || null,
          content,
          published: publishNow,
        },
      });
      onSaved();
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Speichern fehlgeschlagen");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 space-y-5">
      <button
        onClick={onCancel}
        className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Zurück
      </button>

      <h1 className="text-2xl font-bold">{initial ? "Beitrag bearbeiten" : "Neuer Beitrag"}</h1>

      <div className="rounded-2xl glass p-6 space-y-4">
        <label className="block">
          <span className="block text-xs font-medium text-muted-foreground mb-1">Titel</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-lg bg-input px-3 py-2 text-sm"
            required
          />
        </label>

        <label className="block">
          <span className="block text-xs font-medium text-muted-foreground mb-1">
            Slug (URL-Pfad)
          </span>
          <input
            value={effectiveSlug}
            onChange={(e) => {
              setSlug(e.target.value);
              setSlugTouched(true);
            }}
            className="w-full rounded-lg bg-input px-3 py-2 text-sm font-mono"
            placeholder="meine-erste-erfahrung"
          />
          <span className="text-[11px] text-muted-foreground mt-1 block">
            /erfahrungen/{effectiveSlug || "…"}
          </span>
        </label>

        <label className="block">
          <span className="block text-xs font-medium text-muted-foreground mb-1">
            Kategorie / Tag (optional)
          </span>
          <input
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full rounded-lg bg-input px-3 py-2 text-sm"
            placeholder="Reflexion, Safer Use, Event…"
          />
        </label>

        <label className="block">
          <span className="block text-xs font-medium text-muted-foreground mb-1">
            Kurzvorschau (Excerpt)
          </span>
          <textarea
            value={excerpt}
            onChange={(e) => setExcerpt(e.target.value)}
            rows={2}
            className="w-full rounded-lg bg-input px-3 py-2 text-sm resize-none"
            placeholder="1–2 Sätze für die Übersicht."
          />
        </label>

        <label className="block">
          <span className="block text-xs font-medium text-muted-foreground mb-1">
            Inhalt (Markdown)
          </span>
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={16}
            className="w-full rounded-lg bg-input px-3 py-2 text-sm font-mono resize-y"
            placeholder="## Überschrift&#10;&#10;Text in **Markdown** …"
          />
        </label>

        {err && <p className="text-xs text-destructive">{err}</p>}

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => save(false)}
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-full glass px-4 py-2 text-sm disabled:opacity-50"
          >
            <Save className="h-4 w-4" /> Als Entwurf speichern
          </button>
          <button
            onClick={() => save(true)}
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-full bg-aurora animate-aurora px-4 py-2 text-sm font-semibold text-primary-foreground glow disabled:opacity-50"
          >
            <Eye className="h-4 w-4" /> Veröffentlichen
          </button>
        </div>
      </div>
    </div>
  );
}
