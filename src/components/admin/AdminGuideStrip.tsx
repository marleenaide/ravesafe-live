import { useState } from "react";
import { ALLOWED_ZONE, FORBIDDEN_ZONE, COPILOT_ANSWER_SHAPE } from "@/lib/adminChangePolicy";
import { AdminLastChangeBar } from "@/components/admin/AdminLastChangeBar";

export function AdminGuideStrip() {
  const [open, setOpen] = useState(false);
  return (
    <div className="w-full space-y-2">
      <div className="border border-border bg-muted/10 px-3 py-2 text-xs leading-relaxed text-muted-foreground">
        <span className="text-foreground font-medium">Seite ändern</span>
        {" → Lange Texte · "}
        <span className="text-foreground font-medium">KI für Besucher</span>
        {" → Marleen · "}
        <span className="text-foreground font-medium">Etwas ist kaputt</span>
        {" → Fehler beheben"}
        <button type="button" onClick={() => setOpen((v) => !v)} className="ml-2 underline text-foreground">
          {open ? "weniger" : "Zonen & KI-Form"}
        </button>
      </div>
      {open && (
        <div className="grid gap-2 sm:grid-cols-2 border border-border p-3 text-xs">
          <div>
            <p className="font-semibold text-foreground mb-1">Darf die KI (nach Ja)</p>
            <ul className="space-y-1 text-muted-foreground">
              {ALLOWED_ZONE.map((z) => (
                <li key={z.label}>
                  <span className="text-foreground">{z.label}</span> — {z.hint}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="font-semibold text-foreground mb-1">Nie allein</p>
            <ul className="space-y-1 text-muted-foreground">
              {FORBIDDEN_ZONE.map((z) => (
                <li key={z.label}>
                  <span className="text-foreground">{z.label}</span> — {z.hint}
                </li>
              ))}
            </ul>
          </div>
          <p className="sm:col-span-2 text-muted-foreground whitespace-pre-wrap">
            Interne KI antwortet in drei Teilen:{"\n"}
            {COPILOT_ANSWER_SHAPE}
          </p>
        </div>
      )}
      <AdminLastChangeBar />
    </div>
  );
}
