import { SUBSTANCES } from "./substances";
import { SUBSTANCES_DATA_DATE } from "./seoIndex";

export type EvidenceFreshness = "current" | "review" | "stale";

export type EvidenceQualitySnapshot = {
  dataDate: string;
  dataAgeDays: number;
  freshness: EvidenceFreshness;
  substanceCount: number;
  profilesWithSources: number;
  profilesWithoutSources: number;
  coveragePercent: number;
  sourceCount: number;
  invalidSourceCount: number;
  duplicateIdCount: number;
};

const DAY_MS = 24 * 60 * 60 * 1000;

export function getEvidenceQualitySnapshot(now = new Date()): EvidenceQualitySnapshot {
  const substanceCount = SUBSTANCES.length;
  const profilesWithSources = SUBSTANCES.filter(
    (substance) => substance.evidence.length > 0,
  ).length;
  const profilesWithoutSources = substanceCount - profilesWithSources;
  const sourceCount = SUBSTANCES.reduce((total, substance) => total + substance.evidence.length, 0);
  const invalidSourceCount = SUBSTANCES.reduce(
    (total, substance) =>
      total +
      substance.evidence.filter((source) => {
        try {
          return new URL(source.url).protocol !== "https:";
        } catch {
          return true;
        }
      }).length,
    0,
  );
  const duplicateIdCount =
    substanceCount - new Set(SUBSTANCES.map((substance) => substance.id)).size;
  const coveragePercent =
    substanceCount === 0 ? 0 : Math.round((profilesWithSources / substanceCount) * 100);

  const dataTimestamp = Date.parse(`${SUBSTANCES_DATA_DATE}T00:00:00Z`);
  const dataAgeDays = Number.isFinite(dataTimestamp)
    ? Math.max(0, Math.floor((now.getTime() - dataTimestamp) / DAY_MS))
    : Number.POSITIVE_INFINITY;
  const freshness: EvidenceFreshness =
    dataAgeDays <= 90 ? "current" : dataAgeDays <= 180 ? "review" : "stale";

  return {
    dataDate: SUBSTANCES_DATA_DATE,
    dataAgeDays,
    freshness,
    substanceCount,
    profilesWithSources,
    profilesWithoutSources,
    coveragePercent,
    sourceCount,
    invalidSourceCount,
    duplicateIdCount,
  };
}
