import { lazy, Suspense, useEffect, useState } from "react";

const SpotlightImpl = lazy(() => import("./Spotlight").then((m) => ({ default: m.Spotlight })));

/**
 * Lädt die Suche erst beim ersten Öffnen (Lupe im Header oder ⌘K/Strg+K),
 * damit der Substanz-Index nicht jede Seite ausbremst.
 */
export function SpotlightLazy() {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (armed) return;
    const open = () => setArmed(true);
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setArmed(true);
      }
    };
    window.addEventListener("ravesave:open-spotlight", open);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("ravesave:open-spotlight", open);
      window.removeEventListener("keydown", onKey);
    };
  }, [armed]);
  if (!armed) return null;
  return (
    <Suspense fallback={null}>
      <SpotlightImpl defaultOpen />
    </Suspense>
  );
}
