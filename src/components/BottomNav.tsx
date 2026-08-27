import { Link, useLocation } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { BookOpen, HeartPulse, Home, Menu, Sparkles, X } from "lucide-react";
import { NAV_GROUPS } from "@/components/Nav";
import { DetailLevelSwitch } from "@/components/DetailLevelSwitch";

/**
 * Mobiles Leitsystem: 5 Tabs (Home · Akut · Wissen · Marleen · Mehr).
 * "Mehr" öffnet ein Bottom-Sheet mit allen Gruppen und Unterseiten —
 * es geht also keine Seite verloren, sie ist nur eine Ebene tiefer.
 */

type Tab = {
  id: string;
  to?: string;
  label: string;
  icon: typeof Home;
  /** Tailwind-Klassen für aktiven Zustand */
  tone: string;
  toneBg: string;
};

const TABS: Tab[] = [
  { id: "home", to: "/", label: "Home", icon: Home, tone: "text-primary", toneBg: "bg-primary/20" },
  {
    id: "akut",
    to: "/akut",
    label: "Akut",
    icon: HeartPulse,
    tone: "text-destructive",
    toneBg: "bg-destructive/20",
  },
  {
    id: "wissen",
    to: "/substances",
    label: "Wissen",
    icon: BookOpen,
    tone: "text-secondary",
    toneBg: "bg-secondary/20",
  },
  {
    id: "marleen",
    to: "/chat",
    label: "Marleen",
    icon: Sparkles,
    tone: "text-accent",
    toneBg: "bg-accent/20",
  },
];

const META = [
  { to: "/about", label: "Über uns" },
  { to: "/install", label: "App installieren" },
  { to: "/settings", label: "Profil & Einstellungen" },
  { to: "/notfall", label: "Notfall & 112" },
];

export function BottomNav() {
  const loc = useLocation();
  const path = loc.pathname;
  const [sheet, setSheet] = useState(false);

  useEffect(() => {
    setSheet(false);
  }, [path]);

  useEffect(() => {
    if (!sheet) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setSheet(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sheet]);

  if (
    path.startsWith("/admin") ||
    path.startsWith("/reset-password") ||
    path.startsWith("/onboarding")
  ) {
    return null;
  }

  const isActive = (to: string) => (to === "/" ? path === "/" : path.startsWith(to));

  const tabClass =
    "flex w-full flex-col items-center justify-center gap-1 py-1.5 min-h-14 focus-visible:outline-none";
  const iconWrap =
    "grid h-10 w-10 place-items-center rounded-xl transition-colors border border-transparent";
  const labelBase = "text-[10px] font-bold uppercase tracking-[0.1em]";

  return (
    <>
      {/* Mehr-Sheet */}
      {sheet && (
        <div className="md:hidden fixed inset-0 z-40 print:hidden" role="dialog" aria-modal="true">
          <button
            aria-label="Menü schließen"
            className="absolute inset-0 bg-background/80 backdrop-blur-sm"
            onClick={() => setSheet(false)}
          />
          <div
            className="absolute inset-x-0 bottom-0 max-h-[82vh] overflow-y-auto rounded-t-3xl border-t border-border bg-card shadow-2xl"
            style={{ paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 6rem)" }}
          >
            <div className="sticky top-0 flex items-center justify-between gap-3 border-b border-border/60 bg-card px-4 py-3">
              <span aria-hidden="true" className="h-1 w-10 rounded-full bg-muted" />
              <h2 className="min-w-0 flex-1 truncate text-sm font-bold uppercase tracking-[0.14em]">
                Alle Bereiche
              </h2>
              <button
                type="button"
                onClick={() => setSheet(false)}
                aria-label="Schließen"
                className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-muted/40 text-foreground"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="px-4 py-3">
              <DetailLevelSwitch size="sm" />
            </div>

            <div className="space-y-5 px-4 pb-4">
              {NAV_GROUPS.map((g) => (
                <section key={g.id}>
                  <h3 className="mb-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
                    <span
                      aria-hidden="true"
                      className={`h-4 w-1 rounded-full ${
                        g.tone === "danger"
                          ? "bg-destructive"
                          : g.tone === "accent"
                            ? "bg-accent"
                            : g.tone === "secondary"
                              ? "bg-secondary"
                              : "bg-primary"
                      }`}
                    />
                    {g.label}
                  </h3>
                  <ul className="grid grid-cols-2 gap-2">
                    {g.items.map((i) => (
                      <li key={`${g.id}-${i.to}`}>
                        <Link
                          to={i.to}
                          className="flex min-h-12 items-center gap-2 rounded-2xl border border-border/60 bg-muted/25 px-3 py-2 text-sm font-medium hover:border-primary/50"
                        >
                          <i.icon className="h-4 w-4 shrink-0 text-primary" />
                          <span className="min-w-0 truncate">{i.label}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}

              <section>
                <h3 className="mb-2 text-[11px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
                  Mehr
                </h3>
                <ul className="flex flex-wrap gap-2">
                  {META.map((m) => (
                    <li key={m.to}>
                      <Link
                        to={m.to}
                        className="inline-flex min-h-11 items-center rounded-full border border-border/60 px-4 text-xs font-semibold"
                      >
                        {m.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          </div>
        </div>
      )}

      <nav
        aria-label="Hauptnavigation Mobile"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 print:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
      >
        <div className="border-t border-border bg-card/95 backdrop-blur-xl">
          <ul className="mx-auto grid max-w-sm grid-cols-5 px-2 py-1">
            {TABS.map((t) => {
              const active = isActive(t.to!);
              const Icon = t.icon;
              return (
                <li key={t.id}>
                  <Link
                    to={t.to!}
                    aria-current={active ? "page" : undefined}
                    className={tabClass}
                  >
                    <span
                      className={`${iconWrap} ${
                        active ? `${t.toneBg} ${t.tone} border-current/30` : "bg-muted/30"
                      }`}
                    >
                      <Icon
                        className={`h-5 w-5 ${active ? t.tone : "text-muted-foreground"}`}
                        strokeWidth={active ? 2.2 : 1.8}
                      />
                    </span>
                    <span
                      className={`${labelBase} ${active ? t.tone : "text-muted-foreground"}`}
                    >
                      {t.label}
                    </span>
                  </Link>
                </li>
              );
            })}
            <li>
              <button
                type="button"
                onClick={() => setSheet((s) => !s)}
                aria-expanded={sheet}
                aria-label="Alle Bereiche öffnen"
                className={tabClass}
              >
                <span
                  className={`${iconWrap} ${sheet ? "bg-foreground/15 text-foreground" : "bg-muted/30"}`}
                >
                  {sheet ? (
                    <X className="h-5 w-5 text-foreground" />
                  ) : (
                    <Menu className="h-5 w-5 text-muted-foreground" />
                  )}
                </span>
                <span
                  className={`${labelBase} ${sheet ? "text-foreground" : "text-muted-foreground"}`}
                >
                  Mehr
                </span>
              </button>
            </li>
          </ul>
        </div>
      </nav>
    </>
  );
}
