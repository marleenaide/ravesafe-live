import { useMemo, useState } from "react";
import { Clock3 } from "lucide-react";
import { buildEffectTimeline, timelinePosition, type TimelinePhase } from "@/lib/effectTimeline";
import { formatMin } from "@/lib/session";
import type { Substance } from "@/lib/substances";
import { useTranslation } from "@/lib/locale";

const PHASE_CLASS: Record<TimelinePhase, string> = {
  onset: "bg-secondary/55",
  main: "bg-primary/75",
  comedown: "bg-accent/55",
  afterglow: "bg-muted-foreground/35",
};

export function EffectTimeline({
  substance,
  route,
  elapsedMin,
  compact = false,
}: {
  substance: Substance;
  route?: string;
  elapsedMin?: number;
  compact?: boolean;
}) {
  const tx = useTranslation();
  const availableRoutes = useMemo(
    () => Array.from(new Set(substance.doses.map((dose) => dose.route).filter(Boolean))),
    [substance.doses],
  );
  const [selectedRoute, setSelectedRoute] = useState(route ?? availableRoutes[0] ?? "");
  const effectiveRoute = route ?? selectedRoute;
  const model = buildEffectTimeline(substance, effectiveRoute || undefined);
  const showAfterglow = model.segments.some((segment) => segment.phase === "afterglow");
  const position =
    typeof elapsedMin === "number" ? timelinePosition(model, elapsedMin) * 100 : undefined;

  const phaseLabel = (phase: TimelinePhase) =>
    ({
      onset: tx("Anflug", "Onset"),
      main: tx("Hauptwirkung", "Main effects"),
      comedown: tx("Runterkommen", "Comedown"),
      afterglow: tx("Nachwirkung", "After-effects"),
    })[phase];

  return (
    <section
      className={compact ? "space-y-2" : "space-y-3 border border-border/70 bg-card/35 p-4"}
      aria-label={tx("Geschätzter Wirkungsverlauf", "Estimated effects timeline")}
    >
      {!compact && (
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <Clock3 className="h-4 w-4 text-secondary" />
              <h2 className="text-lg font-bold">{tx("Wirkungsverlauf", "Effects timeline")}</h2>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              {tx(
                "Qualitative Zeitachse aus den hinterlegten Spannweiten — keine Vorhersage der Wirkstärke.",
                "Qualitative timeline from the stored time ranges — not a prediction of effect intensity.",
              )}
            </p>
          </div>
          <span className="border border-border/70 px-2 py-1 text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
            {model.timingBasis === "route"
              ? tx("Route-spezifisch", "Route-specific")
              : tx("Profil-Schätzung", "Profile estimate")}
          </span>
        </div>
      )}

      {!route && availableRoutes.length > 1 && (
        <div className="flex flex-wrap gap-1.5" aria-label={tx("Konsumform", "Route")}>
          {availableRoutes.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setSelectedRoute(item)}
              aria-pressed={effectiveRoute === item}
              className={
                effectiveRoute === item
                  ? "min-h-9 border border-primary/60 bg-primary/10 px-3 text-xs font-semibold"
                  : "min-h-9 border border-border px-3 text-xs text-muted-foreground hover:text-foreground"
              }
            >
              {item}
            </button>
          ))}
        </div>
      )}

      <div
        className="relative overflow-hidden border border-border/70 bg-muted/15"
        role="img"
        aria-label={tx(
          `Geschätzter Verlauf: Anflug bis ungefähr ${formatMin(model.onsetEndMin)}, Wirkung bis ungefähr ${formatMin(model.effectEndMin)}.`,
          `Estimated timeline: onset until about ${formatMin(model.onsetEndMin)}, effects until about ${formatMin(model.effectEndMin)}.`,
        )}
      >
        <div className="flex h-4">
          {model.segments.map((segment) => {
            const width = Math.max(
              1.5,
              ((segment.endMin - segment.startMin) / model.horizonMin) * 100,
            );
            return (
              <div
                key={segment.phase}
                className={PHASE_CLASS[segment.phase]}
                style={{ width: `${width}%` }}
                title={phaseLabel(segment.phase)}
              />
            );
          })}
        </div>
        {typeof position === "number" && (
          <div
            className="absolute inset-y-0 w-0.5 bg-foreground shadow-[0_0_0_1px_var(--background)]"
            style={{ left: `calc(${position}% - 1px)` }}
            aria-hidden="true"
          />
        )}
      </div>

      <div
        className={`grid gap-1 text-[10px] text-muted-foreground ${showAfterglow ? "grid-cols-4" : "grid-cols-3"}`}
      >
        <span>{phaseLabel("onset")}</span>
        <span className="text-center">{phaseLabel("main")}</span>
        <span className={showAfterglow ? "text-center" : "text-right"}>
          {phaseLabel("comedown")}
        </span>
        {showAfterglow && <span className="text-right">{phaseLabel("afterglow")}</span>}
      </div>

      <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
        <span>
          {tx("Eintritt", "Onset")}:{" "}
          <strong className="text-foreground/80">{model.onsetText}</strong>
        </span>
        <span>
          {tx("Wirkdauer", "Duration")}:{" "}
          <strong className="text-foreground/80">{model.durationText}</strong>
        </span>
        {model.afterglowText && !compact && (
          <span className="w-full">
            {tx("Nachwirkung", "After-effects")}:{" "}
            <strong className="font-medium text-foreground/80">{model.afterglowText}</strong>
          </span>
        )}
      </div>

      {typeof elapsedMin === "number" && (
        <p className="text-[11px] text-muted-foreground">
          {tx("Aktueller Marker", "Current marker")}:{" "}
          <strong className="text-foreground/80">{formatMin(Math.max(0, elapsedMin))}</strong>{" "}
          {tx(
            "nach dem protokollierten Zeitpunkt. Individuelle Abweichungen sind häufig.",
            "after the logged time. Individual variation is common.",
          )}
        </p>
      )}

      {!compact && (
        <p className="text-[11px] leading-relaxed text-muted-foreground">
          {tx(
            "Die Abschnitte zeigen Zeitphasen, nicht Intensität. Reinheit, tatsächlicher Wirkstoffgehalt, Konsumform, Mageninhalt, Medikamente und individuelle Faktoren können den Verlauf deutlich verschieben.",
            "The segments show time phases, not intensity. Purity, actual potency, route, food, medication and individual factors can shift the timeline substantially.",
          )}
        </p>
      )}
    </section>
  );
}
