import { useEffect, useState } from "react";
import { readLastChange, clearLastChange, type LastChange } from "@/lib/adminLastChange";

export function AdminLastChangeBar() {
  const [change, setChange] = useState<LastChange | null>(null);

  useEffect(() => {
    setChange(readLastChange());
    const on = () => setChange(readLastChange());
    window.addEventListener("ravesafe-last-change", on);
    return () => window.removeEventListener("ravesafe-last-change", on);
  }, []);

  if (!change || change.items.length === 0) return null;

  const path = change.checkPath ?? "/";
  return (
    <div className="flex flex-wrap items-center gap-2 border border-border px-3 py-2 text-xs">
      <span className="text-muted-foreground">Letzte KI-Änderung:</span>
      <span className="font-medium">{change.items.map((i) => i.summary).join(" · ")}</span>
      <a href={path} target="_blank" rel="noreferrer" className="underline">
        Seite prüfen ({path === "/" ? "Start" : path})
      </a>
      <a href="https://ravesafe-live.vercel.app" target="_blank" rel="noreferrer" className="underline">
        Preview
      </a>
      <button
        type="button"
        onClick={() => {
          window.dispatchEvent(new CustomEvent("ravesafe-undo-last-change"));
        }}
        className="min-h-8 border border-border px-2 font-semibold"
      >
        Rückgängig
      </button>
      <button type="button" onClick={() => { clearLastChange(); setChange(null); }} className="text-muted-foreground">
        ausblenden
      </button>
    </div>
  );
}
