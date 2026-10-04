export type DrugAlertCountry = "DE" | "AT";
export type DrugAlertKind = "mislabel" | "unexpected-content";

export type DrugAlert = {
  id: string;
  publishedAt: string;
  country: DrugAlertCountry;
  region: string;
  sourceName: string;
  sourceUrl: string;
  kind: DrugAlertKind;
  expected: string[];
  found: string[];
  title: { de: string; en: string };
  summary: { de: string; en: string };
};

export const DRUG_ALERTS_CHECKED_AT = "2026-10-04";

export const DRUG_ALERTS: DrugAlert[] = [
  {
    id: "checkit-2026-09-25-alpha-pvp-cathinones",
    publishedAt: "2026-09-25",
    country: "AT",
    region: "Wien",
    sourceName: "checkit! Wien",
    sourceUrl: "https://checkit.wien/drug-checking-ergebnisse/",
    kind: "mislabel",
    expected: ["3-MMC", "4-MMC"],
    found: ["alpha-PVP"],
    title: {
      de: "alpha-PVP statt 3-MMC bzw. 4-MMC",
      en: "alpha-PVP found instead of 3-MMC / 4-MMC",
    },
    summary: {
      de: "checkit! fand im September in zwei in Wien bezogenen Pulverproben, die als 3-MMC bzw. Mephedron (4-MMC) abgegeben wurden, stattdessen alpha-PVP.",
      en: "checkit! reported two powder samples obtained in Vienna and submitted as 3-MMC or mephedrone (4-MMC) that instead contained alpha-PVP.",
    },
  },
  {
    id: "checkit-2026-09-25-ecstasy-unexpected",
    publishedAt: "2026-09-25",
    country: "AT",
    region: "Wien",
    sourceName: "checkit! Wien",
    sourceUrl: "https://checkit.wien/drug-checking-ergebnisse/",
    kind: "unexpected-content",
    expected: ["MDMA / Ecstasy"],
    found: ["PMMA", "4-Fluorocathinon", "NEP"],
    title: {
      de: "Unerwartete Wirkstoffe in vermeintlichem Ecstasy",
      en: "Unexpected substances in samples sold as ecstasy",
    },
    summary: {
      de: "In den Warnungen für KW 39 meldete checkit! unter anderem PMMA in zwei vermeintlichen Ecstasy-Pillen, 4-Fluorocathinon statt MDMA sowie MDMA zusammen mit NEP.",
      en: "In its week 39 warnings, checkit! reported PMMA in two samples sold as ecstasy, 4-fluorocathinone instead of MDMA, and a sample containing MDMA together with NEP.",
    },
  },
  {
    id: "berlin-2026-09-15-4cmc-as-3mmc",
    publishedAt: "2026-09-15",
    country: "DE",
    region: "Berlin",
    sourceName: "drugchecking.berlin",
    sourceUrl: "https://drugchecking.berlin/aktuelle-warnungen",
    kind: "mislabel",
    expected: ["3-MMC"],
    found: ["4-CMC"],
    title: {
      de: "4-CMC statt 3-MMC",
      en: "4-CMC found instead of 3-MMC",
    },
    summary: {
      de: "drugchecking.berlin meldete eine am 15. September abgegebene Probe, die als 3-MMC erworben worden war, jedoch 4-CMC enthielt. 3-MMC wurde nicht nachgewiesen.",
      en: "drugchecking.berlin reported a sample submitted on 15 September that had been sold as 3-MMC but contained 4-CMC. No 3-MMC was detected.",
    },
  },
  {
    id: "berlin-2026-09-15-nep-as-3mmc",
    publishedAt: "2026-09-15",
    country: "DE",
    region: "Berlin",
    sourceName: "drugchecking.berlin",
    sourceUrl: "https://drugchecking.berlin/aktuelle-warnungen",
    kind: "mislabel",
    expected: ["3-MMC"],
    found: ["NEP"],
    title: {
      de: "NEP statt 3-MMC",
      en: "NEP found instead of 3-MMC",
    },
    summary: {
      de: "Eine weitere Berliner Probe vom 15. September war als 3-MMC erworben worden, enthielt laut Laboranalyse aber N-Ethylpentedron (NEP). 3-MMC wurde nicht nachgewiesen.",
      en: "Another Berlin sample submitted on 15 September had been sold as 3-MMC but laboratory analysis identified N-ethylpentedrone (NEP). No 3-MMC was detected.",
    },
  },
];

const DAY_MS = 24 * 60 * 60 * 1000;

export type DrugAlertSnapshot = {
  checkedAt: string;
  checkedAgeDays: number;
  latestPublishedAt: string | null;
  alertCount: number;
  sourceCount: number;
  invalidSourceCount: number;
  duplicateIdCount: number;
  futureDatedCount: number;
};

export function getDrugAlertSnapshot(now = new Date()): DrugAlertSnapshot {
  const checkedTimestamp = Date.parse(`${DRUG_ALERTS_CHECKED_AT}T00:00:00Z`);
  const checkedAgeDays = Number.isFinite(checkedTimestamp)
    ? Math.max(0, Math.floor((now.getTime() - checkedTimestamp) / DAY_MS))
    : Number.POSITIVE_INFINITY;
  const latestPublishedAt =
    [...DRUG_ALERTS].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))[0]?.publishedAt ??
    null;
  const invalidSourceCount = DRUG_ALERTS.filter((alert) => {
    try {
      return new URL(alert.sourceUrl).protocol !== "https:";
    } catch {
      return true;
    }
  }).length;
  const duplicateIdCount = DRUG_ALERTS.length - new Set(DRUG_ALERTS.map((alert) => alert.id)).size;
  const futureDatedCount = DRUG_ALERTS.filter((alert) => {
    const timestamp = Date.parse(`${alert.publishedAt}T23:59:59Z`);
    return Number.isFinite(timestamp) && timestamp > now.getTime();
  }).length;

  return {
    checkedAt: DRUG_ALERTS_CHECKED_AT,
    checkedAgeDays,
    latestPublishedAt,
    alertCount: DRUG_ALERTS.length,
    sourceCount: new Set(DRUG_ALERTS.map((alert) => alert.sourceUrl)).size,
    invalidSourceCount,
    duplicateIdCount,
    futureDatedCount,
  };
}
