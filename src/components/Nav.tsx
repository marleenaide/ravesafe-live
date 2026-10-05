import { Link, useLocation } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  BookOpen,
  Clock,
  Download,
  FlaskConical,
  GitMerge,
  HandHeart,
  Heart,
  HeartPulse,
  Home,
  Info,
  ListChecks,
  MapPin,
  MessageCircle,
  Newspaper,
  Search,
  Settings as SettingsIcon,
  Shield,
  ShieldAlert,
  Sparkles,
  TestTube,
  Users,
  type LucideIcon,
  Lock,
} from "lucide-react";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { useTranslation } from "@/lib/locale";
import { DetailLevelSwitch } from "@/components/DetailLevelSwitch";
import logo64Webp from "@/assets/brand/logo-64.webp";
import logo128Webp from "@/assets/brand/logo-128.webp";

/**
 * Navigation in zwei Ebenen — entlang der Nutzungs-Situation statt entlang
 * der Feature-Liste:
 *
 *  Primär-Nav (immer sichtbar):
 *    Home · Akute Hilfe · Vor dem Rave · Während · Danach · Für andere · Wissen
 *
 *  Sekundär-Nav (kontextabhängig):
 *    zeigt die Seiten der aktiven Gruppe. Keine Seite geht verloren —
 *    sie ist nur nicht mehr alles gleichzeitig sichtbar.
 *
 * Ruhige Bewegung, große Touch-Targets (min-h-11), hoher Kontrast.
 */

type Tone = "primary" | "secondary" | "accent" | "danger" | "neutral";

type NavItem = { to: string; label: string; icon: LucideIcon; desc?: string };

type NavGroup = {
  id: string;
  label: string;
  shortLabel?: string;
  icon: LucideIcon;
  tone: Tone;
  /** Direkt-Ziel beim Klick auf die Gruppe */
  to: string;
  items: NavItem[];
};

export const NAV_GROUPS: readonly NavGroup[] = [
  {
    id: "akut",
    label: "Akute Hilfe",
    shortLabel: "Akut",
    icon: HeartPulse,
    tone: "danger",
    to: "/akut",
    items: [
      {
        to: "/akut",
        label: "Ruhig werden",
        icon: HeartPulse,
        desc: "Atmen, erden, Comedown",
      },
      {
        to: "/notfall",
        label: "Notfall & 112",
        icon: ShieldAlert,
        desc: "Erste Hilfe, stabile Seitenlage",
      },
      {
        to: "/risks",
        label: "Risiken",
        icon: Shield,
        desc: "Was wirklich gefährlich wird",
      },
    ],
  },
  {
    id: "vorher",
    label: "Vor dem Rave",
    shortLabel: "Vorher",
    icon: ListChecks,
    tone: "accent",
    to: "/checkliste",
    items: [
      {
        to: "/checkliste",
        label: "Checkliste",
        icon: ListChecks,
        desc: "Set & Setting, Wasser, Kontakte",
      },
      {
        to: "/safety-plan",
        label: "Safety-Plan",
        icon: Shield,
        desc: "Vorsätze festhalten",
      },
      {
        to: "/drugchecking",
        label: "Drug-Checking",
        icon: MapPin,
        desc: "Stellen in DE / AT / CH",
      },
      {
        to: "/reagenztest",
        label: "Reagenztest",
        icon: TestTube,
        desc: "Marquis, Mecke & Co.",
      },
      {
        to: "/tolerance",
        label: "Toleranz",
        icon: Clock,
        desc: "Wann ist wieder ok?",
      },
    ],
  },
  {
    id: "waehrend",
    label: "Während",
    icon: Activity,
    tone: "primary",
    to: "/session/active",
    items: [
      {
        to: "/festival",
        label: "Festival-Modus",
        icon: Activity,
        desc: "Große Tasten für unterwegs",
      },
      {
        to: "/session/active",
        label: "Aktive Session",
        icon: Activity,
        desc: "Anflug → Peak → Comedown",
      },
      {
        to: "/mix",
        label: "Mix-Check",
        icon: GitMerge,
        desc: "Ampel für Mischkonsum",
      },
      {
        to: "/knigge",
        label: "Knigge",
        icon: HandHeart,
        desc: "Respektvolles Nightlife",
      },
      {
        to: "/chat",
        label: "KI-Chat",
        icon: MessageCircle,
        desc: "Marleen fragen",
      },
    ],
  },
  {
    id: "danach",
    label: "Danach",
    icon: Heart,
    tone: "secondary",
    to: "/aftercare",
    items: [
      {
        to: "/aftercare",
        label: "Aftercare",
        icon: Heart,
        desc: "Schlaf, Essen, Mood",
      },
      {
        to: "/log",
        label: "Protokoll",
        icon: Activity,
        desc: "Konsum & Stimmung",
      },
      {
        to: "/stats",
        label: "Statistik",
        icon: FlaskConical,
        desc: "Deine Muster",
      },
    ],
  },
  {
    id: "wissen",
    label: "Wissen",
    icon: BookOpen,
    tone: "secondary",
    to: "/wissen",
    items: [
      {
        to: "/wissen",
        label: "Methodik",
        icon: Info,
        desc: "Quellen, Evidenz, Aktualität",
      },
      {
        to: "/substances",
        label: "Substanzen",
        icon: BookOpen,
        desc: "Evidenzbasierte Profile",
      },
      {
        to: "/mix",
        label: "Mix-Check",
        icon: GitMerge,
        desc: "Wechselwirkungen",
      },
      {
        to: "/risks",
        label: "Risiken",
        icon: Shield,
        desc: "Grundlagen & Mischkonsum",
      },
      {
        to: "/blog",
        label: "Blog",
        icon: Newspaper,
        desc: "Artikel & Erfahrungsberichte",
      },
    ],
  },
  {
    id: "andere",
    label: "Für andere",
    shortLabel: "Andere",
    icon: Users,
    tone: "danger",
    to: "/notfall",
    items: [
      {
        to: "/notfall",
        label: "Erste Hilfe",
        icon: ShieldAlert,
        desc: "Wenn es jemandem schlecht geht",
      },
      {
        to: "/akut",
        label: "Beruhigen & begleiten",
        icon: HeartPulse,
        desc: "Da sein ohne Panik",
      },
      {
        to: "/knigge",
        label: "Knigge",
        icon: HandHeart,
        desc: "Konsens & Rücksicht",
      },
      {
        to: "/chat",
        label: "Marleen fragen",
        icon: MessageCircle,
        desc: "Einschätzung holen",
      },
    ],
  },
] as const;

const META_ITEMS: NavItem[] = [
  { to: "/about", label: "Über uns", icon: Info },
  { to: "/wissen", label: "Methodik", icon: BookOpen },
  { to: "/blog", label: "Blog", icon: Newspaper },
  { to: "/install", label: "App installieren", icon: Download },
  { to: "/settings", label: "Profil", icon: SettingsIcon },
  { to: "/datenschutz", label: "Datenschutz", icon: Lock },
];

const toneClasses: Record<Tone, { idle: string; iconIdle: string }> = {
  primary: {
    idle: "border-border/70 hover:border-primary/60",
    iconIdle: "text-primary/80",
  },
  secondary: {
    idle: "border-border/70 hover:border-secondary/60",
    iconIdle: "text-secondary/80",
  },
  accent: {
    idle: "border-border/70 hover:border-accent/60",
    iconIdle: "text-accent/80",
  },
  danger: {
    idle: "border-destructive/35 hover:border-destructive/70",
    iconIdle: "text-destructive",
  },
  neutral: {
    idle: "border-border/70 hover:border-foreground/40",
    iconIdle: "text-muted-foreground",
  },
};

function groupForPath(path: string): string | null {
  for (const g of NAV_GROUPS) {
    if (g.items.some((i) => i.to === path)) return g.id;
  }
  return null;
}

const NAV_ENGLISH: Record<string, string> = {
  "Akute Hilfe": "Immediate help",
  Akut: "Help",
  "Ruhig werden": "Calm down",
  "Notfall & 112": "Emergency & 112",
  Risiken: "Risks",
  "Vor dem Rave": "Before the rave",
  Vorher: "Before",
  Checkliste: "Checklist",
  "Safety-Plan": "Safety plan",
  "Drug-Checking": "Drug checking",
  Reagenztest: "Reagent testing",
  Toleranz: "Tolerance",
  Während: "During",
  "Festival-Modus": "Festival mode",
  "Aktive Session": "Active session",
  "Mix-Check": "Mix check",
  Knigge: "Etiquette",
  "KI-Chat": "AI chat",
  Danach: "After",
  Protokoll: "Log",
  Statistik: "Statistics",
  Wissen: "Knowledge",
  Substanzen: "Substances",
  Methodik: "Methodology",
  "Für andere": "Helping others",
  Andere: "Others",
  "Erste Hilfe": "First aid",
  "Beruhigen & begleiten": "Calm & support",
  "Marleen fragen": "Ask Marleen",
  "Über uns": "About us",
  "App installieren": "Install app",
  Profil: "Profile",
  Datenschutz: "Privacy",
  Mehr: "More",
};

export function Nav() {
  const tx = useTranslation();
  const label = (value: string) => tx(value, NAV_ENGLISH[value] ?? value);
  const loc = useLocation();
  const path = loc.pathname;
  const detected = useMemo(() => groupForPath(path), [path]);
  const [openGroup, setOpenGroup] = useState<string | null>(detected);
  const rowRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setOpenGroup(detected);
  }, [detected]);

  const active = NAV_GROUPS.find((g) => g.id === openGroup) ?? null;

  return (
    <header className="site-header sticky top-0 z-40 border-b border-border/70 bg-background/92 backdrop-blur-md [background-image:linear-gradient(180deg,oklch(1_0_0_/_0.05),transparent_60%)]">
      <div className="mx-auto max-w-6xl px-3 sm:px-4 h-14 flex items-center gap-1.5 sm:gap-3">
        <Link
          to="/"
          className="flex items-center gap-2.5 shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary/60"
          aria-label={tx("Rave Safe – zur Startseite", "Rave Safe – home")}
        >
          <img
            src={logo64Webp}
            srcSet={`${logo64Webp} 1x, ${logo128Webp} 2x`}
            decoding="async"
            alt=""
            width={32}
            height={32}
            className="h-8 w-8 rounded-lg object-cover shadow-sm"
            aria-hidden="true"
          />
          <span
            className="font-display text-sm font-800 uppercase tracking-[0.2em] whitespace-nowrap"
            style={{ fontFamily: "var(--font-display)", fontWeight: 800 }}
          >
            Rave&nbsp;Safe
          </span>
        </Link>

        <div className="flex-1" />
        <LanguageSwitch compact />

        <div className="hidden md:block shrink-0">
          <DetailLevelSwitch size="sm" />
        </div>
        <button
          onClick={() =>
            window.dispatchEvent(new CustomEvent("ravesave:open-spotlight"))
          }
          className="shrink-0 inline-flex items-center justify-center h-11 w-11 text-muted-foreground hover:text-foreground transition-colors"
          aria-label={tx("Suche öffnen (⌘K)", "Open search (⌘K)")}
          title={tx("Suche (⌘K / Strg+K)", "Search (⌘K / Ctrl+K)")}
        >
          <Search className="h-5 w-5" />
        </button>
        <Link
          to="/notfall"
          aria-label={tx("Notruf 112", "Emergency number 112")}
          className="shrink-0 inline-flex items-center gap-1.5 h-9 px-3 border border-destructive/50 text-destructive text-[11px] font-bold uppercase tracking-[0.14em] hover:bg-destructive/10 transition-colors"
        >
          <ShieldAlert className="h-4 w-4" />{" "}
          <span className="hidden xs:inline sm:inline">112</span>
        </Link>
      </div>

      {/* Primär-Nav */}
      <div
        ref={rowRef}
        className="mx-auto max-w-6xl overflow-x-auto overscroll-x-contain scrollbar-hide edge-fade-x touch-pan-x px-3 sm:px-4 border-t border-border/50"
        aria-label={tx("Hauptnavigation", "Main navigation")}
      >
        <ul className="flex items-center gap-1 w-max">
          <li>
            <Link
              to="/"
              aria-current={path === "/" ? "page" : undefined}
              className={`inline-flex min-h-11 items-center gap-1.5 px-3 text-[13px] font-semibold uppercase tracking-[0.08em] border-b-2 transition-colors ${
                path === "/"
                  ? "border-primary text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              <Home className="h-4 w-4" /> Home
            </Link>
          </li>
          {NAV_GROUPS.map((g) => {
            const t = toneClasses[g.tone];
            const isOpen = openGroup === g.id;
            return (
              <li key={g.id}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenGroup(isOpen ? null : g.id)}
                  className={`inline-flex min-h-11 items-center gap-1.5 px-3 text-[13px] font-semibold uppercase tracking-[0.08em] whitespace-nowrap border-b-2 transition-colors focus-visible:outline-none ${
                    isOpen
                      ? "border-primary text-foreground"
                      : "border-transparent text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <g.icon
                    className={`h-4 w-4 ${isOpen ? "text-primary" : t.iconIdle}`}
                  />
                  <span className="sm:hidden">
                    {label(g.shortLabel ?? g.label)}
                  </span>
                  <span className="hidden sm:inline">{label(g.label)}</span>
                </button>
              </li>
            );
          })}
          <li aria-hidden="true" className="mx-1 h-5 w-px bg-border" />
          <li className="md:hidden pr-1 py-1.5">
            <DetailLevelSwitch size="sm" />
          </li>
        </ul>
      </div>

      {/* Sekundär-Nav */}
      {active && (
        <div className="border-t border-border/50 bg-muted/20">
          <div className="mx-auto max-w-6xl overflow-x-auto scrollbar-hide edge-fade-x touch-pan-x px-3 sm:px-4 py-1.5">
            <ul
              className="flex items-center gap-1 w-max"
              aria-label={`${tx("Unternavigation", "Subnavigation")} ${label(active.label)}`}
            >
              {active.items.map((i) => {
                const isActive = path === i.to;
                return (
                  <li key={`${active.id}-${i.to}`}>
                    <Link
                      to={i.to}
                      aria-current={isActive ? "page" : undefined}
                      className={`inline-flex min-h-11 items-center gap-1.5 px-3 text-sm transition-colors ${
                        isActive
                          ? "text-foreground font-semibold"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <i.icon
                        className={`h-4 w-4 shrink-0 ${isActive ? "text-primary" : ""}`}
                      />
                      {label(i.label)}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      )}
    </header>
  );
}

export function Footer() {
  const tx = useTranslation();
  const label = (value: string) => tx(value, NAV_ENGLISH[value] ?? value);
  const cols: { title: string; items: NavItem[] }[] = [
    ...NAV_GROUPS.filter((g) => g.id !== "andere").map((g) => ({
      title: g.label,
      items: g.items.slice(0, 4),
    })),
    { title: "Mehr", items: META_ITEMS },
  ];

  return (
    <footer className="mx-auto max-w-6xl px-4 py-10 text-sm text-muted-foreground space-y-8 mb-[calc(3.5rem+env(safe-area-inset-bottom,0px))] md:mb-0">
      <nav
        aria-label={tx("Footernavigation", "Footer navigation")}
        className="grid gap-x-6 gap-y-7 grid-cols-2 md:grid-cols-5"
      >
        {cols.map((c) => (
          <div key={label(c.title)}>
            <h2 className="section-label border-b border-border/60 pb-2 text-foreground/70">
              {c.title}
            </h2>
            <ul className="mt-1">
              {c.items.map((i) => (
                <li key={`${c.title}-${i.to}`}>
                  <Link
                    to={i.to}
                    className="inline-flex min-h-10 items-center text-sm link-underline hover:text-foreground transition-colors"
                  >
                    {label(i.label)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="space-y-3 border-t border-border/50 pt-6 text-xs">
        <p className="inline-flex items-center gap-2 border border-secondary/40 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-secondary">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          {tx(
            "Kein Konto · Protokoll & Profil bleiben im Browser",
            "No account · Log & profile stay in your browser",
          )}
        </p>
        <p className="leading-relaxed">
          <strong className="text-foreground">RaveSafe</strong>{" "}
          {tx(
            "ist ein Harm-Reduction-Companion — aktuell in der Open Beta. Dosis-Angaben sind grobe Orientierungswerte aus PsychonautWiki, TripSit, EMCDDA und Fachliteratur — keine medizinische Empfehlung. Start low, go slow. Teste, was du nimmst. Sei nicht allein. Im Notfall:",
            "is a harm reduction companion, currently in Open Beta. Dose information gives rough reference ranges from PsychonautWiki, TripSit, EMCDDA and research literature, not medical recommendations. Start low, go slow. Test what you take. Have someone with you. In an emergency:",
          )}{" "}
          <strong className="text-foreground">112</strong>.
        </p>
        <p className="flex flex-wrap gap-x-4">
          <Link
            to="/impressum"
            className="inline-flex min-h-11 items-center text-[11px] uppercase tracking-[0.16em] text-muted-foreground hover:text-foreground transition-colors"
          >
            {tx("Impressum", "Legal notice")}
          </Link>
          <Link
            to="/datenschutz"
            className="inline-flex min-h-11 items-center text-[11px] uppercase tracking-[0.16em] text-muted-foreground hover:text-foreground transition-colors"
          >
            {tx("Datenschutz", "Privacy")}
          </Link>
        </p>
      </div>
    </footer>
  );
}
