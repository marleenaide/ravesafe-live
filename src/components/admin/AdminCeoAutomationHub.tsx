import {
  Activity,
  Bot,
  FileText,
  Rocket,
  ShieldCheck,
  Sparkles,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import type { GuidedPresetId } from "@/components/admin/AdminGuidedWorkflow";

export type CeoAutomationRecipe = {
  id: string;
  title: string;
  description: string;
  action: string;
  preset: GuidedPresetId;
  task: string;
  icon: LucideIcon;
};

const RECIPES: CeoAutomationRecipe[] = [
  {
    id: "daily-check",
    title: "RaveSafe prüfen",
    description: "Systemlage, Marleen, deaktivierte Funktionen und offene Hinweise prüfen lassen.",
    action: "Tagescheck starten",
    preset: "repair",
    task: "Prüfe den aktuellen RaveSafe-Zustand. Priorisiere harte Fehler, Marleen-Verfügbarkeit, deaktivierte Besucherfunktionen und auffällige Änderungen. Ändere noch nichts, sondern liefere einen klaren Plan.",
    icon: ShieldCheck,
  },
  {
    id: "fix-problem",
    title: "Problem beheben",
    description: "Ein technisches oder sichtbares Problem diagnostizieren und sicher lösen lassen.",
    action: "Problem beschreiben",
    preset: "repair",
    task: "",
    icon: Wrench,
  },
  {
    id: "release-check",
    title: "Release prüfen",
    description: "Aktuellen Release und Risiken vor der nächsten Veröffentlichung zusammenfassen.",
    action: "Release-Check",
    preset: "repair",
    task: "Prüfe die Release-Bereitschaft. Berücksichtige Systemstatus, letzte Änderungen, Datenbank, Marleen und offene Warnungen. Keine Veröffentlichung und keine Änderung ohne meine Freigabe.",
    icon: Rocket,
  },
  {
    id: "marleen-check",
    title: "Marleen prüfen",
    description: "Öffentliche KI auf Verfügbarkeit, Konfiguration und sinnvolle Fallbacks prüfen.",
    action: "Marleen prüfen",
    preset: "marleen",
    task: "Prüfe Marleens aktuelle Konfiguration und Verfügbarkeit. Zeige nur notwendige Änderungen und lasse Sicherheitsregeln unverändert.",
    icon: Bot,
  },
  {
    id: "content-task",
    title: "Inhalt ändern",
    description: "Eine redaktionelle Änderung in einen kontrollierten Vorschlag übersetzen.",
    action: "Inhalt beauftragen",
    preset: "text",
    task: "",
    icon: FileText,
  },
  {
    id: "improve",
    title: "Verbesserung planen",
    description: "Eine Idee analysieren und in kleine, überprüfbare Schritte zerlegen.",
    action: "Verbesserung planen",
    preset: "repair",
    task: "",
    icon: Sparkles,
  },
];

export function AdminCeoAutomationHub({
  onRun,
}: {
  onRun: (preset: GuidedPresetId, task: string) => void;
}) {
  return (
    <section
      className="space-y-3 border border-primary/25 bg-primary/5 p-4"
      aria-labelledby="ceo-automation-title"
    >
      <div className="flex items-start gap-3">
        <Activity className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
        <div>
          <p className="tag-label">CEO-Automation</p>
          <h2 id="ceo-automation-title" className="text-base font-semibold">
            Auftrag statt Werkzeug
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Wähle das Ziel. RaveSafe erstellt zuerst einen Plan; Änderungen bleiben an die
            bestehenden Risiko- und Freigaberegeln gebunden.
          </p>
        </div>
      </div>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {RECIPES.map((recipe) => {
          const Icon = recipe.icon;
          return (
            <button
              key={recipe.id}
              type="button"
              onClick={() => onRun(recipe.preset, recipe.task)}
              className="flex min-h-28 flex-col items-start border border-border bg-background p-3 text-left transition-colors hover:border-primary/60"
            >
              <Icon className="h-4 w-4 text-primary" />
              <span className="mt-2 text-sm font-semibold">{recipe.title}</span>
              <span className="mt-1 flex-1 text-[11px] leading-relaxed text-muted-foreground">
                {recipe.description}
              </span>
              <span className="mt-2 text-[11px] font-semibold text-primary">{recipe.action} →</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
