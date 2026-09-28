// RaveSafe — Harm-Reduction-Companion (build: production refresh)
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  Activity,
  BookOpen,
  ChevronDown,
  Clock,
  FlaskConical,
  GitMerge,
  HandHeart,
  Heart,
  HeartPulse,
  ListChecks,
  MapPin,
  MessageCircle,
  Newspaper,
  Shield,
  ShieldAlert,
  Sparkles,
  TestTube,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
import { SUBSTANCES } from "@/lib/substances";
import { loadProfile, isDismissed, dismissOnboarding } from "@/lib/profile";
import { DetailLevelSwitch } from "@/components/DetailLevelSwitch";
import { useText } from "@/lib/i18n";
import { supabase } from "@/integrations/supabase/client";
import hero640 from "@/assets/hero-rave-640.webp";
import hero960 from "@/assets/hero-rave-960.webp";
import hero1280 from "@/assets/hero-rave-1280.webp";
import hero1600 from "@/assets/hero-rave-1600.webp";
import { pageMeta } from "@/lib/seo";

const HERO_SRCSET = `${hero640} 640w, ${hero960} 960w, ${hero1280} 1280w, ${hero1600} 1600w`;
const HERO_SIZES = "(min-width: 1056px) 1024px, calc(100vw - 2rem)";
const FALLBACK_HERO_LEAD =
  "Safer-Use-Wissen, akute Hilfe und Substanzprofile an einem Ort — evidenzbasiert und ohne Belehrung. Protokoll und Profil bleiben in deinem Browser.";

export const Route = createFileRoute("/")({
  component: Home,
  head: () => {
    const base = pageMeta({
      title: "RaveSafe — Harm-Reduction-Companion",
      description:
        "Dein Harm-Reduction-Companion: Substanz-Wissen, Mix-Check, akute Hilfe und KI-Coach. Start low, go slow. Teste, was du nimmst. Sei nicht allein.",
      path: "/",
    });
    return {
      meta: base.meta,
      links: [
        ...base.links,
        {
          rel: "preload",
          as: "image",
          href: hero960,
          imageSrcSet: HERO_SRCSET,
          imageSizes: HERO_SIZES,
          fetchPriority: "high",
        },
      ],
    };
  },
});

type Tone = "primary" | "secondary" | "accent" | "emergency";

const PHASES: {
  id: string;
  label: string;
  hint: string;
  icon: LucideIcon;
  tone: Tone;
  items: { to: string; icon: LucideIcon; title: string; desc: string }[];
}[] = [
  {
    id: "vorher",
    label: "Vor dem Rave",
    hint: "Vorbereiten, testen, absprechen",
    icon: ListChecks,
    tone: "accent",
    items: [
      {
        to: "/checkliste",
        icon: ListChecks,
        title: "Checkliste",
        desc: "Set & Setting, Wasser, Kontakte",
      },
      {
        to: "/substances",
        icon: BookOpen,
        title: "Substanzen",
        desc: `${SUBSTANCES.length}+ Profile`,
      },
      { to: "/mix", icon: GitMerge, title: "Mix-Check", desc: "Ampel für Mischkonsum" },
      { to: "/drugchecking", icon: MapPin, title: "Drug-Checking", desc: "Stellen DE / AT / CH" },
      { to: "/reagenztest", icon: TestTube, title: "Reagenztest", desc: "Marquis, Mecke & Co." },
      { to: "/tolerance", icon: Clock, title: "Toleranz", desc: "Wann ist wieder ok?" },
      { to: "/safety-plan", icon: Shield, title: "Safety-Plan", desc: "Vorsätze festhalten" },
    ],
  },
  {
    id: "waehrend",
    label: "Während des Raves",
    hint: "Überblick behalten, nachfragen",
    icon: Activity,
    tone: "primary",
    items: [
      {
        to: "/festival",
        icon: Activity,
        title: "Festival-Modus",
        desc: "Schnelle Hilfe mit großen Tasten",
      },
      {
        to: "/session/active",
        icon: Activity,
        title: "Aktive Session",
        desc: "Anflug → Peak → Comedown",
      },
      { to: "/mix", icon: GitMerge, title: "Mix-Check", desc: "Bevor du kombinierst" },
      { to: "/knigge", icon: HandHeart, title: "Knigge", desc: "Konsens & Rücksicht" },
      { to: "/chat", icon: MessageCircle, title: "KI-Chat", desc: "Marleen fragen" },
    ],
  },
  {
    id: "danach",
    label: "Nach dem Rave",
    hint: "Runterkommen, auffüllen, reflektieren",
    icon: Heart,
    tone: "secondary",
    items: [
      { to: "/aftercare", icon: Heart, title: "Aftercare", desc: "Schlaf, Essen, Mood" },
      { to: "/log", icon: Activity, title: "Protokoll", desc: "Konsum & Stimmung" },
      { to: "/stats", icon: FlaskConical, title: "Statistik", desc: "Deine Muster" },
      { to: "/erfahrungen", icon: Newspaper, title: "Blog", desc: "Berichte & Artikel" },
    ],
  },
  {
    id: "andere",
    label: "Ich sorge mich um jemanden",
    hint: "Da sein, einschätzen, handeln",
    icon: Users,
    tone: "emergency",
    items: [
      { to: "/notfall", icon: ShieldAlert, title: "Erste Hilfe", desc: "112, stabile Seitenlage" },
      { to: "/akut", icon: HeartPulse, title: "Beruhigen", desc: "Atmen, erden, begleiten" },
      { to: "/risks", icon: Shield, title: "Risiken", desc: "Was wirklich gefährlich wird" },
      { to: "/chat", icon: MessageCircle, title: "Marleen fragen", desc: "Einschätzung holen" },
    ],
  },
];

function Home() {
  const navigate = useNavigate();
  const [showPrompt, setShowPrompt] = useState(false);
  const [open, setOpen] = useState<string | null>("vorher");
  const [heroLead, setHeroLead] = useState(FALLBACK_HERO_LEAD);

  useEffect(() => {
    if (!loadProfile() && !isDismissed()) setShowPrompt(true);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void supabase
      .from("site_content")
      .select("content")
      .eq("key", "home_hero_lead")
      .maybeSingle()
      .then(({ data }) => {
        if (!cancelled && data?.content) setHeroLead(data.content);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="mx-auto max-w-5xl px-4 pb-12">
      <header className="mt-5">
        <div className="gloss-edge relative overflow-hidden border border-border">
          <img
            src={hero960}
            srcSet={HERO_SRCSET}
            sizes={HERO_SIZES}
            fetchPriority="high"
            decoding="async"
            alt="Dunkle Crowd auf einem Rave, Lichtstrahl im Nebel"
            width={1600}
            height={1104}
            className="h-[34vh] min-h-[220px] sm:h-[40vh] w-full object-cover opacity-70"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(to top, var(--background) 8%, oklch(0.15 0.006 285 / 0.75) 55%, oklch(0.15 0.006 285 / 0.35))",
            }}
            aria-hidden="true"
          />
          <div className="absolute inset-0 flex flex-col justify-end p-5 sm:p-8">
            <span className="tag-label">Rave Safe / Harm Reduction</span>
            <h1 className="mt-2.5 text-[2rem] sm:text-5xl font-extrabold leading-[0.95] tracking-tight">
              Deine Nacht.
              <br />
              <span className="font-medium text-muted-foreground">Deine Entscheidung.</span>
              <br />
              <span className="text-primary">Deine Sicherheit.</span>
            </h1>
          </div>
        </div>

        <p className="mt-4 max-w-xl text-sm sm:text-base text-muted-foreground leading-relaxed">
          {heroLead}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
          <Link
            to="/datenschutz"
            className="inline-flex items-center gap-1.5 text-xs text-secondary hover:underline"
          >
            <Shield className="h-3.5 w-3.5" /> Ohne Konto · Protokoll bleibt im Browser
          </Link>
          <span className="text-border" aria-hidden="true">
            ·
          </span>
          <DetailLevelSwitch size="sm" />
        </div>
      </header>

      {showPrompt && (
        <div
          role="region"
          aria-label="Profil einrichten"
          className="mt-6 border-l-2 border-primary/60 bg-muted/20 px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-3"
        >
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold leading-snug">Profil einrichten — ca. 2 Minuten.</p>
            <p className="mt-0.5 text-xs text-muted-foreground leading-relaxed">
              Damit Dosis-Hinweise, Mischkonsum-Checks und KI-Antworten zu dir passen. Das Profil
              wird nur in deinem Browser gespeichert.
            </p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={() => navigate({ to: "/onboarding" })}
              className="gloss-chip gloss-sweep inline-flex min-h-10 items-center gap-2 px-4 text-xs font-semibold uppercase tracking-[0.1em] hover:brightness-110 transition-all"
            >
              <Sparkles className="h-3.5 w-3.5" /> Starten
            </button>
            <button
              onClick={() => {
                dismissOnboarding();
                setShowPrompt(false);
              }}
              className="inline-flex items-center justify-center min-h-10 min-w-10 text-muted-foreground hover:text-foreground transition-colors"
              aria-label="Onboarding-Hinweis schließen"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      <section className="mt-10 grid gap-px bg-border sm:grid-cols-2" aria-label="Sofort-Hilfe">
        <Link
          to="/akut"
          className="group bg-background p-5 sm:p-6 hover:bg-secondary/10 transition-colors"
        >
          <HeartPulse className="h-6 w-6 text-secondary" strokeWidth={1.5} />
          <h2 className="mt-3 flex items-center gap-2 text-lg sm:text-xl font-bold leading-snug">
            Ich brauche akute Hilfe
            <span
              aria-hidden="true"
              className="text-secondary opacity-0 -translate-x-1 transition-all duration-200 group-hover:opacity-100 group-hover:translate-x-0"
            >
              →
            </span>
          </h2>
          <p className="mt-1.5 text-sm text-muted-foreground leading-relaxed">
            Ruhige Schritte zwischen Alltag und 112: Atmung, Erden, Comedown. Bei echter Gefahr
            immer 112 rufen.
          </p>
        </Link>
        <Link
          to="/notfall"
          className="group bg-background p-5 sm:p-6 hover:bg-destructive/10 transition-colors"
        >
          <ShieldAlert className="h-6 w-6 text-destructive" strokeWidth={1.5} />
          <h2 className="mt-3 flex items-center gap-2 text-lg sm:text-xl font-bold leading-snug text-destructive">
            Notfall — 112
            <span
              aria-hidden="true"
              className="opacity-0 -translate-x-1 transition-all duration-200 group-hover:opacity-100 group-hover:translate-x-0"
            >
              →
            </span>
          </h2>
          <p className="mt-1.5 text-sm text-muted-foreground leading-relaxed">
            Bewusstlosigkeit, Krampf, Atemnot, sehr hohe Temperatur: sofort Notruf. Hier stehen die
            Schritte.
          </p>
        </Link>
      </section>

      <section className="mt-12 border-t border-border pt-5" aria-label="Bereiche nach Situation">
        <h2 className="section-label">Wo stehst du gerade?</h2>
        <div className="mt-3 border-t border-border">
          {PHASES.map((p) => {
            const isOpen = open === p.id;
            return (
              <div key={p.id} className="border-b border-border">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpen(isOpen ? null : p.id)}
                  className="press w-full min-h-14 py-3.5 flex items-center gap-3.5 text-left hover:bg-muted/20 transition-colors"
                >
                  <span
                    className={`h-9 w-9 shrink-0 grid place-items-center border transition-colors ${TILE_TONES[p.tone].chip}`}
                  >
                    <p.icon className="h-4.5 w-4.5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold leading-snug">{p.label}</span>
                    <span className="block text-xs text-muted-foreground">{p.hint}</span>
                  </span>
                  <ChevronDown
                    className={`h-5 w-5 shrink-0 text-muted-foreground transition-transform duration-300 ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
                <div className="collapsible" data-open={isOpen ? "true" : "false"}>
                  <div>
                    <div className="pb-4">
                      <div className="grid gap-px bg-border grid-cols-2 lg:grid-cols-4 border-t border-border">
                        {p.items.map((i) => (
                          <QuickTile key={`${p.id}-${i.to}`} {...i} tone={p.tone} />
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="mt-12 border-t border-border" aria-label="Grundregeln">
        <h2 className="section-label pt-5">Vier Grundregeln</h2>
        <div className="mt-3 grid gap-px bg-border sm:grid-cols-2">
          {[
            [
              "Start low, go slow.",
              "Niedrig dosieren, besonders bei neuen Chargen. Warte, bevor du nachlegst.",
            ],
            ["Test, was du nimmst.", "Drug-Checking oder mindestens ein Reagenztest."],
            ["Mischkonsum ist der größte Risikofaktor.", "Vor allem alles, was die Atmung dämpft."],
            ["Sei nicht allein.", "Eine nüchterne Vertrauensperson in der Nähe. Im Notfall: 112."],
          ].map(([title, body], idx) => (
            <div key={title} className="bg-background px-5 py-4">
              <span className="num-marker">{String(idx + 1).padStart(2, "0")}</span>
              <p className="mt-1.5 text-base font-bold leading-snug">{title}</p>
              <p className="mt-1 text-sm text-muted-foreground leading-relaxed">{body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-12 border-t border-border pt-5">
        <h2 className="section-label">Dein Guide</h2>
        <div className="mt-3 flex items-start gap-4">
          <div className="h-10 w-10 shrink-0 border border-primary/50 grid place-items-center text-primary">
            <MessageCircle className="h-5 w-5" />
          </div>
          <div className="min-w-0 space-y-2 text-sm leading-relaxed text-muted-foreground">
            <p className="text-foreground">
              {useText(
                "home.marleen.intro",
                "Hi, ich bin Marleen — dein Guide zum Thema Schadensminderung (Harm Reduction).",
              )}
            </p>
            <p>
              {useText(
                "home.marleen.body",
                "Ich gebe dir einen realistischen Check über Substanzen, Dosierungen und Risiken — ausschließlich neutral, ohne Bevormundung und ohne Ermutigung. Faktenbasiert, auf Grundlage anerkannter Quellen und Studien.",
              )}
            </p>
            <p className="text-foreground font-medium">
              {useText("home.marleen.claim", "Ich bin quasi dein Anschnallgurt für Psychonauten.")}
            </p>
            <Link
              to="/chat"
              className="inline-flex min-h-11 items-center gap-2 border border-primary/50 px-4 text-xs font-bold uppercase tracking-[0.14em] text-primary hover:bg-primary hover:text-primary-foreground transition-colors"
            >
              <MessageCircle className="h-4 w-4" /> Mit Marleen sprechen
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

const TILE_TONES: Record<Tone, { chip: string; ring: string; text: string }> = {
  emergency: {
    chip: "border-destructive/45 text-destructive",
    ring: "hover:bg-destructive/10",
    text: "text-destructive",
  },
  primary: {
    chip: "border-primary/45 text-primary",
    ring: "hover:bg-primary/10",
    text: "text-primary",
  },
  secondary: {
    chip: "border-secondary/45 text-secondary",
    ring: "hover:bg-secondary/10",
    text: "text-secondary",
  },
  accent: {
    chip: "border-accent/45 text-accent",
    ring: "hover:bg-accent/10",
    text: "text-accent",
  },
};

function QuickTile({
  to,
  icon: Icon,
  title,
  desc,
  tone = "primary",
}: {
  to: string;
  icon: LucideIcon;
  title: string;
  desc: string;
  tone?: Tone;
}) {
  const t = TILE_TONES[tone];
  return (
    <Link
      to={to}
      className={`press group bg-background p-4 transition-colors flex flex-col gap-3 min-h-[108px] ${t.ring}`}
    >
      <Icon
        className={`h-5 w-5 shrink-0 transition-transform duration-200 group-hover:scale-110 ${t.text}`}
        strokeWidth={1.5}
      />

      <div className="min-w-0">
        <div className="font-semibold text-sm leading-tight">{title}</div>
        <div className="mt-0.5 text-xs text-muted-foreground leading-snug">{desc}</div>
      </div>
    </Link>
  );
}
