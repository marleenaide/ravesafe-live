import { useEffect, useState } from "react";
import { useText } from "@/lib/i18n";

/**
 * Kurze Begrüßungs-Animation beim App-Start (einmal pro Browser-Session).
 * Wichtig: Das Overlay ist komplett klick-transparent (`pointer-events-none`)
 * und verschwindet sofort bei der ersten Nutzer-Interaktion — Notfall-Buttons
 * (112, Akute Hilfe) sind dadurch ab der ersten Millisekunde bedienbar.
 *
 * Texte sind über die Admin-Textbausteine editierbar:
 *   splash.title / splash.subtitle
 */
const SESSION_KEY = "rs_splash_shown_v1";

export function SplashGreeting() {
  const title = useText("splash.title", "Willkommen bei RaveSave");
  const subtitle = useText("splash.subtitle", "Rave safe, have fun.");
  const [phase, setPhase] = useState<"hidden" | "in" | "out">("hidden");

  useEffect(() => {
    if (typeof window === "undefined") return;
    let skip = false;
    try {
      skip = sessionStorage.getItem(SESSION_KEY) === "1";
    } catch {
      /* ignore */
    }
    if (skip) return;
    try {
      sessionStorage.setItem(SESSION_KEY, "1");
    } catch {
      /* ignore */
    }

    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
    if (reduced) return;

    setPhase("in");
    const t1 = setTimeout(() => setPhase("out"), 1400);
    const t2 = setTimeout(() => setPhase("hidden"), 2000);

    // Erste Interaktion beendet die Animation sofort
    const dismiss = () => {
      clearTimeout(t1);
      clearTimeout(t2);
      setPhase("hidden");
    };
    const opts = { passive: true, once: true } as const;
    window.addEventListener("pointerdown", dismiss, opts);
    window.addEventListener("keydown", dismiss, opts);
    window.addEventListener("touchstart", dismiss, opts);
    window.addEventListener("scroll", dismiss, opts);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      window.removeEventListener("pointerdown", dismiss);
      window.removeEventListener("keydown", dismiss);
      window.removeEventListener("touchstart", dismiss);
      window.removeEventListener("scroll", dismiss);
    };
  }, []);

  if (phase === "hidden") return null;

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 z-[120] grid place-items-center bg-background transition-opacity duration-[600ms] ease-out print:hidden ${
        phase === "out" ? "opacity-0" : "opacity-100"
      }`}
    >
      <div className="pointer-events-none relative w-full max-w-md px-8 animate-fade-in">
        <span className="tag-label">Rave Safe / Harm Reduction</span>
        {/* bewusst kein <h1>: der Splash ist ein Overlay – die Seite darunter behält ihre einzige H1. */}
        <p className="mt-4 text-4xl font-extrabold leading-[0.95] tracking-tight">{title}</p>
        <p className="mt-3 text-sm text-muted-foreground">{subtitle}</p>
        <div className="mt-6 h-px w-full bg-border">
          <div className="h-px bg-primary animate-[splash-line_1.4s_linear_forwards]" />
        </div>
      </div>
    </div>
  );
}
