import { useEffect, useState, type ComponentType } from "react";

/**
 * Lädt den Marleen-Schnellchat (KI-SDK + Markdown-Renderer, ~150 KB) erst nach
 * dem ersten Rendern nach, damit er das Haupt-Bundle nicht aufbläht.
 * Öffnen-Events, die vor dem Nachladen eintreffen, werden gepuffert und danach
 * erneut ausgelöst – der Button funktioniert also ab dem ersten Tippen.
 */
export function AiAskButtonLazy() {
  const [Comp, setComp] = useState<ComponentType | null>(null);

  useEffect(() => {
    let cancelled = false;
    const pending: CustomEvent[] = [];
    const buffer = (e: Event) => pending.push(e as CustomEvent);
    window.addEventListener("ravesave:open-marlene", buffer);
    import("./AiAskButton")
      .then((m) => {
        if (cancelled) return;
        setComp(() => m.AiAskButton);
        // Nach dem Mount (Listener registriert) gepufferte Events erneut senden.
        setTimeout(() => {
          window.removeEventListener("ravesave:open-marlene", buffer);
          for (const e of pending) {
            window.dispatchEvent(new CustomEvent(e.type, { detail: e.detail }));
          }
        }, 50);
      })
      .catch(() => window.removeEventListener("ravesave:open-marlene", buffer));
    return () => {
      cancelled = true;
      window.removeEventListener("ravesave:open-marlene", buffer);
    };
  }, []);

  return Comp ? <Comp /> : null;
}
