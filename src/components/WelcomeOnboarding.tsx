import { useCallback, useEffect, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { Sparkles, X, ArrowRight, ShieldAlert, Phone } from "lucide-react";
import ravesafeLogoUrl from "@/assets/brand/logo-64.webp";

/**
 * Erst-Onboarding-Modal — erscheint einmal beim ersten App-Start.
 * Bietet drei Wege: App nutzen, Rundgang, KI-Profil.
 * Erscheint nur auf der Startseite (nie über Notfall- oder Tool-Seiten).
 * 112 bleibt über dem Overlay klickbar — Modal darf den Notruf nicht verdecken.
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
    <>
      {/* Über dem Modal: Notruf darf nie hinter dem Overlay liegen */}
      <a
        href="tel:112"
        className="fixed top-2 left-1/2 z-[100] -translate-x-1/2 inline-flex items-center gap-2 min-h-11 px-4 border border-destructive/70 bg-background text-destructive text-xs font-bold uppercase tracking-[0.14em] print:hidden"
      >
        <Phone className="h-4 w-4" aria-hidden="true" />
        Notfall 112 anrufen
      </a>

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Willkommen bei RaveSafe"
        className="fixed inset-0 z-[95] print:hidden flex items-end sm:items-center justify-center pt-16"
      >
        <div
          className="absolute inset-0 bg-background/85 backdrop-blur-sm anim-overlay-in"
          aria-hidden="true"
          onClick={dismiss}
        />
        <div className="relative w-full sm:max-w-md sm:m-4 max-h-[80dvh] overflow-y-auto border border-border bg-card p-5 space-y-4 anim-sheet-in sm:anim-modal-in">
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
              <p className="text-sm text-muted-foreground leading-relaxed">
                Harm-Reduction-Infos, Akuthilfe und Substanzprofile. Profil und Protokoll bleiben im
                Browser. Im Notfall zuerst 112 — die App ersetzt keinen Rettungsdienst.
              </p>

              <div className="border-l-2 border-secondary/60 bg-muted/20 p-3 text-[11px] text-muted-foreground flex gap-2 leading-relaxed">
                <ShieldAlert className="h-3.5 w-3.5 mt-0.5 shrink-0 text-secondary" />
                <p>
                  Wenn du später die KI nutzt, gehen deine Eingaben an einen externen Anbieter.
                  Profil- und Protokolldaten nur, wenn du das ausdrücklich aktivierst.
                </p>
              </div>

              <div className="space-y-2">
                <Link
                  to="/notfall"
                  onClick={dismiss}
                  className="press w-full inline-flex items-center justify-between gap-2 border border-destructive/60 px-4 py-2.5 text-xs font-bold uppercase tracking-[0.12em] text-destructive hover:bg-destructive/10 min-h-11"
                >
                  <span className="flex items-center gap-2">
                    <ShieldAlert className="h-4 w-4" /> Akuthilfe &amp; 112
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <button
                  type="button"
                  onClick={dismiss}
                  className="press w-full bg-primary px-4 py-2.5 text-xs font-bold uppercase tracking-[0.12em] text-primary-foreground hover:bg-primary/85 min-h-11"
                >
                  App nutzen — später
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
                  Profil mit KI-Fragen anlegen
                </Link>
              </div>
            </>
          )}

          {step === "tour" && (
            <Tour idx={tourIdx} onNext={() => setTourIdx((i) => i + 1)} onDone={dismiss} />
          )}
        </div>
      </div>
    </>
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
