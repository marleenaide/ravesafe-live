#!/usr/bin/env bun

import { getDrugAlertSnapshot } from "../src/lib/drugAlerts";

const snapshot = getDrugAlertSnapshot();
const failures: string[] = [];

if (snapshot.invalidSourceCount > 0) {
  failures.push(`${snapshot.invalidSourceCount} alert source URL(s) are invalid or not HTTPS`);
}
if (snapshot.duplicateIdCount > 0) {
  failures.push(`${snapshot.duplicateIdCount} duplicate alert ID(s) detected`);
}
if (snapshot.futureDatedCount > 0) {
  failures.push(`${snapshot.futureDatedCount} alert(s) are dated in the future`);
}
if (snapshot.checkedAgeDays > 90) {
  failures.push(`alert sources were last reviewed ${snapshot.checkedAgeDays} days ago (>90 days)`);
}

if (snapshot.checkedAgeDays > 30 && snapshot.checkedAgeDays <= 90) {
  console.warn(
    `::warning::Drug-alert sources were last reviewed ${snapshot.checkedAgeDays} days ago. Refresh the curated alerts.`,
  );
}

console.log(
  JSON.stringify(
    {
      check: "drug-alerts",
      ok: failures.length === 0,
      ...snapshot,
    },
    null,
    2,
  ),
);

if (failures.length > 0) {
  for (const failure of failures) console.error(`::error::Drug-alert audit: ${failure}`);
  process.exit(1);
}
