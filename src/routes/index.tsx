import { localize, useTranslation } from "@/lib/locale";
import { useSiteText } from "@/lib/useSiteText";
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
      description: localize(
        "Dein Harm-Reduction-Companion: Substanz-Wissen, Mix-Check, akute Hilfe und KI-Coach. Start low, go slow. Teste, was du nimmst. Sei nicht allein.",
        "Your harm reduction companion: substance knowledge, Mix Check, urgent support and an AI coach. Start low, go slow. Test what you take. Do not be alone.",
      ),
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

const buildPhases = (
  tx: (de: string, en: string) => string,
): {
  id: string;
  label: string;
  hint: string;
  icon: LucideIcon;
  tone: Tone;
  items: { to: string; icon: LucideIcon; title: string; desc: string }[];
}[] => [
  {
    id: "vorher",
    label: tx("Vor dem Rave", "Before the rave"),
    hint: tx("Vorbereiten, testen, absprechen", "Prepare, test, agree a plan"),
    icon: ListChecks,
    tone: "accent",
    items: [
      {
        to: "/checkliste",
        icon: ListChecks,
        title: tx("Checkliste", "Checklist"),
        desc: tx("Set & Setting, Wasser, Kontakte", "Set & setting, water, contacts"),
      },
      {
        to: "/substances",
        icon: BookOpen,
        title: tx("Substanzen", "Substances"),
        desc: tx(`${SUBSTANCES.length}+ Profile`, `${SUBSTANCES.length}+ profiles`),
      },
      {
        to: "/mix",
        icon: GitMerge,
        title: tx("Mix-Check", "Mix Check"),
        desc: tx("Ampel für Mischkonsum", "Traffic light for combinations"),
      },
      {
        to: "/drugchecking",
        icon: MapPin,
        title: tx("Drug-Checking", "Drug checking"),
        desc: tx("Stellen DE / AT / CH", "Services in DE / AT / CH"),
      },
      {
        to: "/reagenztest",
        icon: TestTube,
        title: tx("Reagenztest", "Reagent test"),
        desc: "Marquis, Mecke & Co.",
      },
      {
        to: "/tolerance",
        icon: Clock,
        title: tx("Toleranz", "Tolerance"),
        desc: tx("Wann ist wieder ok?", "Understand breaks and tolerance"),
      },
      {
        to: "/safety-plan",
        icon: Shield,
        title: tx("Safety-Plan", "Safety plan"),
        desc: tx("Vorsätze festhalten", "Record your goals"),
      },
    ],
  },
  {
    id: "waehrend",
    label: tx("Während des Raves", "During the rave"),
    hint: tx("Überblick behalten, nachfragen", "Stay aware, ask questions"),
    icon: Activity,
    tone: "primary",
    items: [
      {
        to: "/festival",
        icon: Activity,
        title: tx("Festival-Modus", "Festival mode"),
        desc: tx("Schnelle Hilfe mit großen Tasten", "Quick support with large buttons"),
      },
      {
        to: "/session/active",
        icon: Activity,
        title: tx("Aktive Session", "Active session"),
        desc: tx("Anflug → Peak → Comedown", "Onset → Peak → Comedown"),
      },
      {
        to: "/mix",
        icon: GitMerge,
        title: tx("Mix-Check", "Mix Check"),
        desc: tx("Bevor du kombinierst", "Before you combine"),
      },
      {
        to: "/knigge",
        icon: HandHeart,
        title: tx("Knigge", "Rave etiquette"),
        desc: tx("Konsens & Rücksicht", "Consent & consideration"),
      },
      {
        to: "/chat",
        icon: MessageCircle,
        title: tx("KI-Chat", "AI chat"),
        desc: tx("Marleen fragen", "Ask Marleen"),
      },
    ],
  },
  {
    id: "danach",
    label: tx("Nach dem Rave", "After the rave"),
    hint: tx("Runterkommen, auffüllen, reflektieren", "Come down, replenish, reflect"),
    icon: Heart,
    tone: "secondary",
    items: [
      {
        to: "/aftercare",
        icon: Heart,
        title: "Aftercare",
        desc: tx("Schlaf, Essen, Mood", "Sleep, food, mood"),
      },
      {
        to: "/log",
        icon: Activity,
        title: tx("Protokoll", "Use log"),
        desc: tx("Konsum & Stimmung", "Use & mood"),
      },
      {
        to: "/stats",
        icon: FlaskConical,
        title: tx("Statistik", "Statistics"),
        desc: tx("Deine Muster", "Your patterns"),
      },
      {
        to: "/erfahrungen",
        icon: Newspaper,
        title: "Blog",
        desc: tx("Berichte & Artikel", "Reports & articles"),
      },
    ],
  },
  {
    id: "andere",
    label: tx("Ich sorge mich um jemanden", "I am worried about someone"),
    hint: tx("Da sein, einschätzen, handeln", "Be there, assess, act"),
    icon: Users,
    tone: "emergency",
    items: [
      {
        to: "/notfall",
        icon: ShieldAlert,
        title: tx("Erste Hilfe", "First aid"),
        desc: tx("112, stabile Seitenlage", "112, recovery position"),
      },
      {
        to: "/akut",
        icon: HeartPulse,
        title: tx("Beruhigen", "Calming support"),
        desc: tx("Atmen, erden, begleiten", "Breathe, ground, support"),
      },
      {
        to: "/risks",
        icon: Shield,
        title: tx("Risiken", "Risks"),
        desc: tx("Was wirklich gefährlich wird", "Understand serious risks"),
      },
      {
        to: "/chat",
        icon: MessageCircle,
        title: tx("Marleen fragen", "Ask Marleen"),
        desc: tx("Einschätzung holen", "Get guidance"),
      },
    ],
  },
];

function Home() {
  const tx = useTranslation();
  const navigate = useNavigate();
  const [showPrompt, setShowPrompt] = useState(false);
  const [open, setOpen] = useState<string | null>("vorher");
  const heroLead = useSiteText(
    "home_hero_lead",
    FALLBACK_HERO_LEAD,
    "Safer use knowledge, urgent support and substance profiles in one place — evidence based and without lectures. Your log and profile stay in your browser.",
  );

  useEffect(() => {
    if (!loadProfile() && !isDismissed()) setShowPrompt(true);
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
            alt={tx(
              "Dunkle Crowd auf einem Rave, Lichtstrahl im Nebel",
              "Dark crowd at a rave, a beam of light through the fog",
            )}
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
              {tx("Deine Nacht.", "Your night.")}
              <br />
              <span className="font-medium text-muted-foreground">
                {tx("Deine Entscheidung.", "Your choice.")}
              </span>
              <br />
              <span className="text-primary">{tx("Deine Sicherheit.", "Your safety.")}</span>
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
            <Shield className="h-3.5 w-3.5" />{" "}
            {tx(
              "Ohne Konto · Protokoll bleibt im Browser",
              "No account · Your log stays in your browser",
            )}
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
          aria-label={tx("Profil einrichten", "Set up your profile")}
          className="mt-6 border-l-2 border-primary/60 bg-muted/20 px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-3"
        >
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold leading-snug">
              {tx("Profil einrichten — ca. 2 Minuten.", "Set up your profile — about 2 minutes.")}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground leading-relaxed">
              {tx(
                "Damit Dosis-Hinweise, Mischkonsum-Checks und KI-Antworten zu dir passen. Das Profil wird nur in deinem Browser gespeichert.",
                "For dose information, combination checks and AI answers that fit your situation. Your profile is stored only in your browser.",
              )}
            </p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={() => navigate({ to: "/onboarding" })}
              className="gloss-chip gloss-sweep inline-flex min-h-10 items-center gap-2 px-4 text-xs font-semibold uppercase tracking-[0.1em] hover:brightness-110 transition-all"
            >
              <Sparkles className="h-3.5 w-3.5" /> {tx("Starten", "Start")}
            </button>
            <button
              onClick={() => {
                dismissOnboarding();
                setShowPrompt(false);
              }}
              className="inline-flex items-center justify-center min-h-10 min-w-10 text-muted-foreground hover:text-foreground transition-colors"
              aria-label={tx("Onboarding-Hinweis schließen", "Close the onboarding prompt")}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      <section
        className="mt-10 grid gap-px bg-border sm:grid-cols-2"
        aria-label={tx("Sofort-Hilfe", "Immediate support")}
      >
        <Link
          to="/akut"
          className="group bg-background p-5 sm:p-6 hover:bg-secondary/10 transition-colors"
        >
          <HeartPulse className="h-6 w-6 text-secondary" strokeWidth={1.5} />
          <h2 className="mt-3 flex items-center gap-2 text-lg sm:text-xl font-bold leading-snug">
            {tx("Ich brauche akute Hilfe", "I need urgent support")}
            <span
              aria-hidden="true"
              className="text-secondary opacity-0 -translate-x-1 transition-all duration-200 group-hover:opacity-100 group-hover:translate-x-0"
            >
              →
            </span>
          </h2>
          <p className="mt-1.5 text-sm text-muted-foreground leading-relaxed">
            {tx(
              "Ruhige Schritte zwischen Alltag und 112: Atmung, Erden, Comedown. Bei echter Gefahr immer 112 rufen.",
              "Calm steps for breathing, grounding and comedowns. In a dangerous situation, always call 112.",
            )}
          </p>
        </Link>
        <Link
          to="/notfall"
          className="group bg-background p-5 sm:p-6 hover:bg-destructive/10 transition-colors"
        >
          <ShieldAlert className="h-6 w-6 text-destructive" strokeWidth={1.5} />
          <h2 className="mt-3 flex items-center gap-2 text-lg sm:text-xl font-bold leading-snug text-destructive">
            {tx("Notfall — 112", "Emergency — 112")}
            <span
              aria-hidden="true"
              className="opacity-0 -translate-x-1 transition-all duration-200 group-hover:opacity-100 group-hover:translate-x-0"
            >
              →
            </span>
          </h2>
          <p className="mt-1.5 text-sm text-muted-foreground leading-relaxed">
            {tx(
              "Bewusstlosigkeit, Krampf, Atemnot, sehr hohe Temperatur: sofort Notruf. Hier stehen die Schritte.",
              "Unconsciousness, a seizure, breathing difficulties or a very high temperature: call emergency services immediately. Find the steps here.",
            )}
          </p>
        </Link>
      </section>

      <section
        className="mt-12 border-t border-border pt-5"
        aria-label={tx("Bereiche nach Situation", "Sections by situation")}
      >
        <h2 className="section-label">{tx("Wo stehst du gerade?", "Where are you right now?")}</h2>
        <div className="mt-3 border-t border-border">
          {buildPhases(tx).map((p) => {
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

      <section
        className="mt-12 border-t border-border"
        aria-label={tx("Grundregeln", "Basic rules")}
      >
        <h2 className="section-label pt-5">{tx("Vier Grundregeln", "Four basic rules")}</h2>
        <div className="mt-3 grid gap-px bg-border sm:grid-cols-2">
          {[
            [
              "Start low, go slow.",
              tx(
                "Niedrig dosieren, besonders bei neuen Chargen. Warte, bevor du nachlegst.",
                "Keep doses low, especially with a new batch. Wait before taking more.",
              ),
            ],
            [
              tx("Test, was du nimmst.", "Test what you take."),
              tx(
                "Drug-Checking oder mindestens ein Reagenztest.",
                "Drug checking or at least a reagent test.",
              ),
            ],
            [
              tx(
                "Mischkonsum ist der größte Risikofaktor.",
                "Combining substances is the biggest risk factor.",
              ),
              tx(
                "Vor allem alles, was die Atmung dämpft.",
                "Especially anything that slows breathing.",
              ),
            ],
            [
              tx("Sei nicht allein.", "Do not be alone."),
              tx(
                "Eine nüchterne Vertrauensperson in der Nähe. Im Notfall: 112.",
                "Have a sober person you trust nearby. In an emergency: 112.",
              ),
            ],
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
        <h2 className="section-label">{tx("Dein Guide", "Your guide")}</h2>
        <div className="mt-3 flex items-start gap-4">
          <div className="h-10 w-10 shrink-0 border border-primary/50 grid place-items-center text-primary">
            <MessageCircle className="h-5 w-5" />
          </div>
          <div className="min-w-0 space-y-2 text-sm leading-relaxed text-muted-foreground">
            <p className="text-foreground">
              {useText(
                "home.marleen.intro",
                "Hi, ich bin Marleen — dein Guide zum Thema Schadensminderung (Harm Reduction).",
                "Hi, I am Marleen — your guide to harm reduction.",
              )}
            </p>
            <p>
              {useText(
                "home.marleen.body",
                "Ich gebe dir einen realistischen Check über Substanzen, Dosierungen und Risiken — ausschließlich neutral, ohne Bevormundung und ohne Ermutigung. Faktenbasiert, auf Grundlage anerkannter Quellen und Studien.",
                "I give you a realistic view of substances, doses and risks — neutral, without judgement or encouragement. Based on facts from recognised sources and studies.",
              )}
            </p>
            <p className="text-foreground font-medium">
              {useText(
                "home.marleen.claim",
                "Ich bin quasi dein Anschnallgurt für Psychonauten.",
                "Think of me as a seatbelt for psychonauts.",
              )}
            </p>
            <Link
              to="/chat"
              className="inline-flex min-h-11 items-center gap-2 border border-primary/50 px-4 text-xs font-bold uppercase tracking-[0.14em] text-primary hover:bg-primary hover:text-primary-foreground transition-colors"
            >
              <MessageCircle className="h-4 w-4" /> {tx("Mit Marleen sprechen", "Talk to Marleen")}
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
