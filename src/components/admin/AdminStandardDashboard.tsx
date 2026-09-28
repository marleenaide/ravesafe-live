import { BarChart3, FileText, Inbox, Sparkles, Stethoscope, type LucideIcon } from "lucide-react";
import { AdminLastChangeBar } from "@/components/admin/AdminLastChangeBar";
import { AdminCeoControlCenter } from "@/components/admin/AdminCeoControlCenter";
import { AdminCeoAutomationHub } from "@/components/admin/AdminCeoAutomationHub";
import type { GuidedPresetId } from "@/components/admin/AdminGuidedWorkflow";

type StandardTarget = "submissions" | "stats" | "posts" | "sessions";

type Card = {
  id: string;
  title: string;
  description: string;
  action: string;
  icon: LucideIcon;
  workflow?: GuidedPresetId;
  target?: StandardTarget;
};

const CARDS: Card[] = [
  {
    id: "content",
    title: "Inhalt ändern",
    description: "Text beschreiben, Vorschlag prüfen und erst dann veröffentlichen.",
    action: "Geführt ändern",
    icon: FileText,
    workflow: "text",
  },
  {
    id: "marleen",
    title: "Marleen anpassen",
    description: "Ton und Verhalten ändern, ohne technische Provider-Details.",
    action: "Geführt anpassen",
    icon: Sparkles,
    workflow: "marleen",
  },
  {
    id: "repair",
    title: "App prüfen oder Problem lösen",
    description: "Problem beschreiben, Vorschlag prüfen und kontrolliert freigeben.",
    action: "Geführt starten",
    icon: Stethoscope,
    workflow: "repair",
  },
  {
    id: "submissions",
    title: "Einsendungen prüfen",
    description: "Neue Beiträge ansehen und redaktionell bearbeiten.",
    action: "Einsendungen öffnen",
    icon: Inbox,
    target: "submissions",
  },
  {
    id: "stats",
    title: "Zahlen ansehen",
    description: "Besuche und Nutzung prüfen, ohne technische Details durchsuchen zu müssen.",
    action: "Statistik öffnen",
    icon: BarChart3,
    target: "stats",
  },
];

export function AdminStandardDashboard({
  onSelect,
  onWorkflow,
  onOpenPro,
}: {
  onSelect: (target: StandardTarget) => void;
  onWorkflow: (preset: GuidedPresetId, task?: string) => void;
  onOpenPro: () => void;
}) {
  return (
    <section className="space-y-4" aria-labelledby="standard-dashboard-title">
      <AdminCeoControlCenter
        variant="compact"
        onAction={(action) => {
          if (action === "marleen") onWorkflow("marleen");
          else if (action === "submissions" || action === "stats") onSelect(action);
          else onOpenPro();
        }}
      />

      <div className="flex flex-wrap items-end justify-between gap-2 border-t border-border pt-4">
        <div>
          <p className="tag-label">Schnellstart</p>
          <h2 id="standard-dashboard-title" className="text-lg font-semibold">
            Was möchtest du erledigen?
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Wähle ein Ziel. RaveSafe zeigt dir nur die dafür nötigen Werkzeuge.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenPro}
          className="min-h-10 border border-border px-3 text-xs font-semibold text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground"
        >
          Erweiterte Werkzeuge
        </button>
      </div>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {CARDS.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() =>
                card.workflow
                  ? onWorkflow(card.workflow)
                  : card.target
                    ? onSelect(card.target)
                    : undefined
              }
              className="group flex min-h-32 flex-col items-start border border-border bg-background p-4 text-left transition-colors hover:border-primary/60 hover:bg-muted/30"
            >
              <Icon className="h-5 w-5 text-primary" />
              <span className="mt-3 text-sm font-semibold">{card.title}</span>
              <span className="mt-1 flex-1 text-[11px] leading-relaxed text-muted-foreground">
                {card.description}
              </span>
              <span className="mt-3 text-[11px] font-semibold text-primary">{card.action} →</span>
            </button>
          );
        })}
      </div>

      <details className="border border-border bg-muted/10">
        <summary className="cursor-pointer list-none px-3 py-2.5 text-xs font-semibold">
          Weitere Aufgaben
        </summary>
        <div className="grid gap-2 border-t border-border p-3 sm:grid-cols-2 lg:grid-cols-4">
          <button
            type="button"
            onClick={() => onWorkflow("publish")}
            className="min-h-10 border border-border px-3 text-left text-xs hover:border-primary/50"
          >
            Seite veröffentlichen
          </button>
          <button
            type="button"
            onClick={() => onWorkflow("design")}
            className="min-h-10 border border-border px-3 text-left text-xs hover:border-primary/50"
          >
            Design ändern
          </button>
          <button
            type="button"
            onClick={() => onSelect("posts")}
            className="min-h-10 border border-border px-3 text-left text-xs hover:border-primary/50"
          >
            Beiträge verwalten
          </button>
          <button
            type="button"
            onClick={() => onSelect("sessions")}
            className="min-h-10 border border-border px-3 text-left text-xs hover:border-primary/50"
          >
            Live-Sessions ansehen
          </button>
        </div>
      </details>

      <details className="border border-primary/20 bg-primary/5">
        <summary className="cursor-pointer list-none px-3 py-2.5 text-xs font-semibold">
          Automatisierte Aufträge
          <span className="ml-2 font-normal text-muted-foreground">
            RaveSafe prüfen · Release prüfen · Verbesserung planen
          </span>
        </summary>
        <div className="border-t border-primary/15 p-3">
          <AdminCeoAutomationHub onRun={(preset, task) => onWorkflow(preset, task)} />
        </div>
      </details>

      <AdminLastChangeBar />
    </section>
  );
}
