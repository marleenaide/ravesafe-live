import { useEffect, useState } from "react";
import { useText } from "@/lib/i18n";
import ravesafeLogoUrl from "@/assets/brand/logo-256.webp";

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
  const title = useText("splash.title", "Willkommen bei RaveSafe", "Welcome to RaveSafe");
  const subtitle = useText("splash.subtitle", "Rave safe, have fun.", "Rave safe, have fun.");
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
    // Nur beim Start über die Startseite: Deep-Links (z. B. /notfall per QR-Code
    // oder Lesezeichen) zeigen sofort den Inhalt — keine Animation davor.
    if (window.location.pathname !== "/") return;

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
      // Hinweis: Die Timeout werden bewusst NICHT im Cleanup gelöscht.
      // React StrictMode führt Effects in der Entwicklung doppelt aus — der
      // zweite Durchlauf springt wegen dem Session-Flag früh raus, und ein
      // Löschen hier würde die Animation für immer einfrieren.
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
        <img
          src={ravesafeLogoUrl}
          alt=""
          width={80}
          height={80}
          className="mb-5 h-20 w-20 rounded-2xl object-cover shadow-lg"
        />
        <span className="tag-label">RaveSafe / Harm Reduction</span>
        <div className="mt-4 text-4xl font-extrabold leading-[0.95] tracking-tight">{title}</div>
        <p className="mt-3 text-sm text-muted-foreground">{subtitle}</p>
        <div className="mt-6 h-px w-full bg-border">
          <div className="h-px bg-primary animate-[splash-line_1.4s_linear_forwards]" />
        </div>
      </div>
    </div>
  );
}
