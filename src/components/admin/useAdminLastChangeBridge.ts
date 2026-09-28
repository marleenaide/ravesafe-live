import { useEffect } from "react";
import { copilotApply } from "@/lib/adminCopilot.functions";
import {
  readLastChange,
  clearLastChange,
  writeLastChange,
  type LastChangeItem,
} from "@/lib/adminLastChange";
import { checkPathForTarget } from "@/lib/adminChangePolicy";

export function rememberApplied(items: LastChangeItem[]) {
  if (!items.length) return;
  writeLastChange({
    at: new Date().toISOString(),
    items,
    checkPath: checkPathForTarget(items[0]!.target),
  });
  window.dispatchEvent(new Event("ravesafe-last-change"));
}

export function useUndoLastChange() {
  useEffect(() => {
    async function onUndo() {
      const last = readLastChange();
      if (!last?.items.length) return;
      if (!window.confirm("Letzte KI-Änderung zurücknehmen?")) return;
      try {
        await copilotApply({
          data: {
            prompt: "Rückgängig letzte KI-Änderung",
            approval: "confirmed",
            proposals: last.items.map((item) => ({
              tool: "set",
              target: item.target,
              old_value: item.new_value,
              new_value: item.old_value ?? "",
              summary: `Rückgängig: ${item.summary}`,
              reason: "Undo letzter KI-Change",
              risk: item.risk,
            })),
          },
        });
        clearLastChange();
        window.dispatchEvent(new Event("ravesafe-last-change"));
        alert("Zurückgenommen. Seite neu laden.");
      } catch (e) {
        alert(e instanceof Error ? e.message : "Rückgängig fehlgeschlagen");
      }
    }
    window.addEventListener("ravesafe-undo-last-change", onUndo);
    return () => window.removeEventListener("ravesafe-undo-last-change", onUndo);
  }, []);
}
