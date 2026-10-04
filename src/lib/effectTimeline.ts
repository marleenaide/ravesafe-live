import { modelForSubstance } from "@/lib/session";
import type { Substance } from "@/lib/substances";

export type TimelinePhase = "onset" | "main" | "comedown" | "afterglow";

export type TimelineSegment = {
  phase: TimelinePhase;
  startMin: number;
  endMin: number;
};

export type EffectTimelineModel = {
  route: string | null;
  timingBasis: "route" | "profile";
  onsetText: string;
  durationText: string;
  afterglowText: string | null;
  onsetEndMin: number;
  mainEndMin: number;
  effectEndMin: number;
  afterglowEndMin: number;
  horizonMin: number;
  segments: TimelineSegment[];
};

export function buildEffectTimeline(substance: Substance, route?: string): EffectTimelineModel {
  const selectedDose =
    substance.doses.find((dose) => route && dose.route === route) ?? substance.doses[0] ?? null;
  const model = modelForSubstance(substance, route);
  const onsetEndMin = model.onsetMin;
  const effectEndMin = model.peakEndMin;
  const afterglowEndMin = Math.max(effectEndMin, model.afterglowEndMin);

  // Session tracking already treats roughly the final 30% of the active window
  // as comedown. Keep the public timeline aligned with that model, while
  // preserving a small main-effect interval for very short profiles.
  const mainEndMin = Math.min(
    effectEndMin,
    Math.max(
      onsetEndMin,
      effectEndMin * 0.7,
      onsetEndMin + Math.min(5, effectEndMin - onsetEndMin),
    ),
  );
  const horizonMin = Math.max(effectEndMin, afterglowEndMin, 1);
  const timingBasis =
    selectedDose && (selectedDose.onset || selectedDose.peak || selectedDose.total)
      ? "route"
      : "profile";

  const segments: TimelineSegment[] = [
    { phase: "onset", startMin: 0, endMin: onsetEndMin },
    { phase: "main", startMin: onsetEndMin, endMin: mainEndMin },
    { phase: "comedown", startMin: mainEndMin, endMin: effectEndMin },
  ];

  if (afterglowEndMin > effectEndMin + 1) {
    segments.push({
      phase: "afterglow",
      startMin: effectEndMin,
      endMin: afterglowEndMin,
    });
  }

  return {
    route: selectedDose?.route ?? route ?? null,
    timingBasis,
    onsetText: selectedDose?.onset ?? substance.onset,
    durationText: selectedDose?.total ?? substance.duration,
    afterglowText: selectedDose?.afterglow ?? substance.afterEffects ?? null,
    onsetEndMin,
    mainEndMin,
    effectEndMin,
    afterglowEndMin,
    horizonMin,
    segments,
  };
}

export function timelinePosition(model: EffectTimelineModel, elapsedMin: number): number {
  if (!Number.isFinite(elapsedMin)) return 0;
  return Math.max(0, Math.min(1, elapsedMin / model.horizonMin));
}
