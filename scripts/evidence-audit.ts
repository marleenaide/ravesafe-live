#!/usr/bin/env bun

import { getEvidenceQualitySnapshot } from "../src/lib/evidenceQuality";

const snapshot = getEvidenceQualitySnapshot();

console.log(
  JSON.stringify(
    {
      check: "evidence-quality",
      ok:
        snapshot.coveragePercent >= 95 &&
        snapshot.invalidSourceCount === 0 &&
        snapshot.duplicateIdCount === 0 &&
        snapshot.dataAgeDays <= 180,
      ...snapshot,
    },
    null,
    2,
  ),
);

const failures: string[] = [];
if (snapshot.coveragePercent < 95) {
  failures.push(`source coverage ${snapshot.coveragePercent}% is below 95%`);
}
if (snapshot.invalidSourceCount > 0) {
  failures.push(`${snapshot.invalidSourceCount} evidence URL(s) are invalid or not HTTPS`);
}
if (snapshot.duplicateIdCount > 0) {
  failures.push(`${snapshot.duplicateIdCount} duplicate substance ID(s) detected`);
}
if (snapshot.dataAgeDays > 180) {
  failures.push(`dataset is ${snapshot.dataAgeDays} days old (>180 days)`);
}

if (snapshot.dataAgeDays > 90 && snapshot.dataAgeDays <= 180) {
  console.warn(
    `::warning::Substance dataset is ${snapshot.dataAgeDays} days old. Schedule editorial review.`,
  );
}
if (snapshot.profilesWithoutSources > 0) {
  console.warn(
    `::warning::${snapshot.profilesWithoutSources} profile(s) have no individual source.`,
  );
}

if (failures.length > 0) {
  for (const failure of failures) console.error(`::error::Evidence audit: ${failure}`);
  process.exit(1);
}
