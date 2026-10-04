#!/usr/bin/env bun

import { SUBSTANCES } from "../src/lib/substances";
import { buildEffectTimeline, timelinePosition } from "../src/lib/effectTimeline";

const failures: string[] = [];

for (const substance of SUBSTANCES) {
  const routes = substance.doses.length ? substance.doses.map((dose) => dose.route) : [undefined];

  for (const route of routes) {
    const model = buildEffectTimeline(substance, route);
    const values = [
      model.onsetEndMin,
      model.mainEndMin,
      model.effectEndMin,
      model.afterglowEndMin,
      model.horizonMin,
    ];

    if (!values.every((value) => Number.isFinite(value) && value >= 0)) {
      failures.push(`${substance.id}/${route ?? "default"}: non-finite timeline value`);
      continue;
    }
    if (!(model.onsetEndMin <= model.mainEndMin)) {
      failures.push(`${substance.id}/${route ?? "default"}: onset > main end`);
    }
    if (!(model.mainEndMin <= model.effectEndMin)) {
      failures.push(`${substance.id}/${route ?? "default"}: main end > effect end`);
    }
    if (!(model.effectEndMin <= model.afterglowEndMin)) {
      failures.push(`${substance.id}/${route ?? "default"}: effect end > afterglow end`);
    }
    if (!(model.afterglowEndMin <= model.horizonMin)) {
      failures.push(`${substance.id}/${route ?? "default"}: afterglow exceeds horizon`);
    }
  }
}

const lsd = SUBSTANCES.find((substance) => substance.id === "lsd");
if (!lsd) failures.push("LSD fixture missing");
else {
  const model = buildEffectTimeline(lsd, "oral");
  if (model.onsetEndMin < 20 || model.onsetEndMin > 60) {
    failures.push(`LSD onset midpoint outside source range: ${model.onsetEndMin}`);
  }
  if (timelinePosition(model, -10) !== 0) failures.push("negative elapsed marker must clamp to 0");
  if (timelinePosition(model, model.horizonMin * 2) !== 1) {
    failures.push("elapsed marker beyond horizon must clamp to 1");
  }
}

if (failures.length) {
  console.error(JSON.stringify({ check: "effect-timeline", ok: false, failures }, null, 2));
  process.exit(1);
}

console.log(
  JSON.stringify({
    check: "effect-timeline",
    ok: true,
    substances: SUBSTANCES.length,
    note: "Timeline phases are qualitative; no intensity curve is inferred.",
  }),
);
