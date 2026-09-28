import { useRouterState } from "@tanstack/react-router";
import { useSiteOverride } from "@/lib/useSiteText";

const MAP: Record<string, { lead: string; extra?: string } > = {
  "/chat": { lead: "ai_info" },
  "/mix": { lead: "mix_lead", extra: "mix_warn" },
  "/notfall": { lead: "notfall_lead", extra: "notfall_extra" },
};

export function StudioRouteNote() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const spec = MAP[pathname];
  const lead = useSiteOverride(spec?.lead ?? "");
  const extra = useSiteOverride(spec?.extra ?? "");
  if (!spec || (!lead && !extra)) return null;
  return (
    <div className="mx-auto max-w-6xl px-4 pt-4">
      {lead ? <p className="text-sm text-muted-foreground">{lead}</p> : null}
      {extra ? <p className="mt-1 text-sm text-amber-400">{extra}</p> : null}
    </div>
  );
}
