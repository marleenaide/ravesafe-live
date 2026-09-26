import { useCallback, useEffect, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { Sparkles, X, ArrowRight, ShieldAlert, Phone } from "lucide-react";
import ravesafeLogoUrl from "@/assets/brand/logo-64.webp";

/**
 * Erst-Onboarding-Modal — erscheint einmal beim ersten App-Start.
 * Bietet drei Wege: App nutzen, Rundgang, oder KI-Profil.
 * Erscheint nur auf der Startseite (nie über Notfall- oder Tool-Seiten).
 * 112 bleibt im Modal erreichbar — kein Notruf hinter der Primäraktion.
 */

const SEEN_KEY = "ravesave_welcome_seen";

export function WelcomeOnboarding() {
  const router = useRouterState();
  const path = router.location.pathname;
  // Nur auf der Startseite: Wer direkt auf /notfall, /mix o. Ä. landet (oft in
  // Stress), bekommt kein Modal vor den Inhalt geschoben.
  const hidden = path !== "/";

  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<"intro" | "tour">("intro");
  const [tourIdx, setTourIdx] = useState(0);

  useEffect(() => {
    if (hidden) return;
    if (typeof window === "undefined") return;
    try {
      if (window.localStorage.getItem(SEEN_KEY) !== "1") {
        // Warten, bis die Splash-Animation durch ist — sonst überlagern sich beide
        let delay = 600;
        try {
          if (sessionStorage.getItem("rs_splash_shown_v1") !== "1") delay = 2300;
        } catch {
          /* ignore */
        }
        const t = setTimeout(() => setOpen(true), delay);
        return () => clearTimeout(t);
      }
    } catch {
      /* ignore */
    }
  }, [hidden]);

  const dismiss = useCallback(() => {
    try {
      window.localStorage.setItem(SEEN_KEY, "1");
    } catch {
      /* ignore */
    }
    setOpen(false);
  }, []);

  // Escape schließt den Dialog
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") dismiss();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, dismiss]);

  if (hidden || !open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Willkommen bei RaveSafe"
      className="fixed inset-0 z-[95] print:hidden flex items-end sm:items-center justify-center"
    >
      <div
        className="absolute inset-0 bg-background/85 backdrop-blur-sm anim-overlay-in"
        aria-hidden="true"
        onClick={dismiss}
      />
      <div className="relative w-full sm:max-w-md sm:m-4 max-h-[88dvh] overflow-y-auto border border-border bg-card p-5 space-y-4 anim-sheet-in sm:anim-modal-in">
        <div className="flex items-start justify-between gap-2">
          <h2 className="text-lg font-bold flex items-center gap-2">
            <img
              src={ravesafeLogoUrl}
              alt=""
              width={28}
              height={28}
              className="h-7 w-7 rounded-md object-cover"
            />
            Willkommen bei RaveSafe
          </h2>
          <button
            type="button"
            onClick={dismiss}
            aria-label="Schließen"
            className="press p-1.5 text-muted-foreground hover:text-foreground min-h-9 min-w-9 inline-flex items-center justify-center"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {step === "intro" && (
          <>
            <a
              href="tel:112"
              className="press flex items-center justify-between gap-3 border border-destructive/50 bg-destructive/10 px-3 py-2.5 min-h-11 text-destructive"
            >
              <span className="inline-flex items-center gap-2 text-sm font-semibold">
                <Phone className="h-4 w-4" />
                Notfall — 112 anrufen
              </span>
              <span className="text-[11px] uppercase tracking-[0.12em] font-bold">Jetzt</span>
            </a>
            <p className="text-[11px] text-muted-foreground -mt-2">
              Oder{" "}
              <Link to="/notfall" onClick={dismiss} className="underline text-destructive">
                Erste-Hilfe-Schritte öffnen
              </Link>
              . Das Modal blockiert den Notruf nicht.
            </p>

            <p className="text-sm text-muted-foreground leading-relaxed">
              Ich kann dich kurz durch die App führen und dir helfen, ein einfaches
              Sicherheitsprofil einzurichten. Profil und Protokoll werden nur in deinem Browser
              gespeichert; nur wenn du Marleen (KI) fragst, geht deine Frage an einen Server.
            </p>

            <div className="border-l-2 border-secondary/60 bg-muted/20 p-3 text-[11px] text-muted-foreground flex gap-2 leading-relaxed">
              <ShieldAlert className="h-3.5 w-3.5 mt-0.5 shrink-0 text-secondary" />
              <p>
                Wenn du später die KI nutzt, werden deine Eingaben zur Antwort an einen externen
                KI-Anbieter gesendet. Profil- und Protokolldaten werden nur einbezogen, wenn du das
                ausdrücklich aktivierst.
              </p>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={dismiss}
                className="press w-full inline-flex items-center justify-center gap-2 bg-primary px-4 py-2.5 text-xs font-bold uppercase tracking-[0.12em] text-primary-foreground hover:bg-primary/85 min-h-11"
              >
                App nutzen
              </button>
              <button
                type="button"
                onClick={() => {
                  setStep("tour");
                  setTourIdx(0);
                }}
                className="press w-full border border-border px-4 py-2.5 text-sm hover:bg-muted/25 transition-colors min-h-11"
              >
                Nur kurzer App-Rundgang
              </button>

              <Link
                to="/onboarding"
                onClick={dismiss}
                className="press group w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs text-muted-foreground hover:text-foreground min-h-9"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Optional: Profil mit KI-Fragen
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </>
        )}

        {step === "tour" && (
          <Tour idx={tourIdx} onNext={() => setTourIdx((i) => i + 1)} onDone={dismiss} />
        )}
      </div>
    </div>
  );
}

const TOUR_STEPS: Array<{ title: string; body: string }> = [
  {
    title: "Marleen ist dein Harm-Reduction-Companion",
    body: "Marleen ist eine KI-Begleiterin — keine Ärztin, keine Therapeutin. Sie hilft dir dabei, sicherer zu feiern: Risiken einordnen, Mischkonsum verstehen, im Zweifel ruhig durch eine Situation reden.",
  },
  {
    title: "Was Marleen gut kann",
    body: "Risiken erklären, Wechselwirkungen beim Mischkonsum einordnen, Safer-Use-Tipps geben (Pausen, Wasser, Buddy, Drug-Checking) und dich Schritt für Schritt durch eine schwierige Lage begleiten.",
  },
  {
    title: "Was Marleen nicht macht",
    body: "Keine konkreten Dosierungsempfehlungen, keine medizinische Diagnose, keine Tipps zur Beschaffung. Wenn die Datenlage dünn ist, sagt sie das ehrlich, statt zu raten.",
  },
  {
    title: "Im Notfall: 112",
    body: "Bei Bewusstlosigkeit, Krampfanfall, Atemnot, Brustschmerz, starker Überhitzung oder Suizidgedanken: Rettungsdienst hat Priorität. KI ersetzt keinen Notruf.",
  },
];

function Tour({ idx, onNext, onDone }: { idx: number; onNext: () => void; onDone: () => void }) {
  const step = TOUR_STEPS[idx];
  const isLast = idx === TOUR_STEPS.length - 1;

  // Kein setState während des Renderns — schließen erst nach dem Commit
  useEffect(() => {
    if (!step) onDone();
  }, [step, onDone]);

  if (!step) return null;
  return (
    <div className="space-y-4">
      <div
        key={idx}
        className="border-l-2 border-primary/60 bg-muted/20 px-4 py-3 text-sm animate-fade-in"
      >
        <span className="num-marker">{String(idx + 1).padStart(2, "0")}</span>
        <p className="font-semibold mb-1 mt-1">{step.title}</p>
        <p className="text-muted-foreground leading-relaxed">{step.body}</p>
      </div>
      <div className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-1.5" aria-hidden="true">
          {TOUR_STEPS.map((_, i) => (
            <span
              key={i}
              className={`h-0.5 transition-all duration-300 ${
                i === idx ? "w-6 bg-primary" : "w-3 bg-border"
              }`}
            />
          ))}
        </span>
        <button
          type="button"
          onClick={isLast ? onDone : onNext}
          className="press bg-primary px-4 py-2 text-xs font-bold uppercase tracking-[0.12em] text-primary-foreground hover:bg-primary/85 transition-colors min-h-11"
        >
          {isLast ? "Los geht's" : "Weiter"}
        </button>
      </div>
    </div>
  );
}
