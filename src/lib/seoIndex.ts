// Stabile, sprechende URLs für Substanz- und Mischkonsum-Seiten (SEO).
// Slugs werden aus dem statischen Grundbestand erzeugt (nicht aus Admin-Patches),
// damit sich URLs nicht verschieben, wenn ein Name im Admin angepasst wird.
import { SUBSTANCES, curatedPairKeys, type Substance } from "@/lib/substances";
import { evaluatePair, type MixAssessment } from "@/lib/mixEngine";

/** Datenstand des statischen Substanz-Datensatzes (letzte inhaltliche Überarbeitung). */
export const SUBSTANCES_DATA_DATE = "2026-09-22";

const BASE: readonly Substance[] = SUBSTANCES.slice();

export function nameSlug(name: string): string {
  return name
    .split("(")[0]
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ß/g, "ss")
    .replace(/α/g, "alpha")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const SLUG_BY_ID = new Map<string, string>();
const ID_BY_SLUG = new Map<string, string>();
for (const s of BASE) {
  let slug = nameSlug(s.name) || s.id;
  if (ID_BY_SLUG.has(slug)) slug = s.id;
  SLUG_BY_ID.set(s.id, slug);
  ID_BY_SLUG.set(slug, s.id);
}

export function substanceSlug(id: string): string {
  return SLUG_BY_ID.get(id) ?? id;
}

/** Findet die Basis-Substanz zu Slug oder ID. */
export function findBaseSubstance(slugOrId: string): Substance | undefined {
  const key = slugOrId.toLowerCase();
  const id = ID_BY_SLUG.get(key) ?? key;
  return BASE.find((s) => s.id === id);
}

export function allSubstanceSlugs(): { id: string; slug: string; name: string }[] {
  return BASE.map((s) => ({ id: s.id, slug: substanceSlug(s.id), name: s.name }));
}

// ───────── Mischkonsum ─────────

/** Häufige Party-Substanzen: für diese werden alle Kombinationen als Seite angeboten. */
const COMMON_IDS = [
  "alcohol",
  "mdma",
  "ketamine",
  "cocaine",
  "amphetamine",
  "methamphetamine",
  "cannabis",
  "lsd",
  "psilocybin",
  "ghb",
  "2cb",
  "nitrous",
  "mephedrone",
  "3mmc",
  "alprazolam",
  "diazepam",
  "caffeine",
  "tramadol",
  "poppers",
  "dmt",
  "heroin",
  "nicotine",
];

export type MixPair = { a: string; b: string; slug: string; curated: boolean };

export function mixSlug(a: string, b: string): string {
  const [x, y] = [substanceSlug(a), substanceSlug(b)].sort();
  return `${x}-${y}`;
}

let PAIRS: MixPair[] | null = null;

/** Alle Kombinationen mit belastbarer Datenbasis (Paar, Mechanismus oder Kategorie). */
export function indexedMixPairs(): MixPair[] {
  if (PAIRS) return PAIRS;
  const ids = new Set(BASE.map((s) => s.id));
  const map = new Map<string, MixPair>();
  const add = (a: string, b: string, curated: boolean) => {
    if (a === b || !ids.has(a) || !ids.has(b)) return;
    const slug = mixSlug(a, b);
    const prev = map.get(slug);
    if (prev) {
      if (curated) prev.curated = true;
      return;
    }
    if (evaluatePair(a, b).basis === "none") return;
    map.set(slug, { a, b, slug, curated });
  };
  for (const k of curatedPairKeys()) {
    const [a, b] = k.split("|");
    add(a, b, true);
  }
  for (let i = 0; i < COMMON_IDS.length; i++) {
    for (let j = i + 1; j < COMMON_IDS.length; j++) add(COMMON_IDS[i], COMMON_IDS[j], false);
  }
  PAIRS = [...map.values()].sort((x, y) => x.slug.localeCompare(y.slug));
  return PAIRS;
}

/** Zerlegt "ketamin-alkohol" in zwei bekannte Substanzen (beliebige Reihenfolge). */
export function parseMixSlug(slug: string): { a: Substance; b: Substance } | null {
  const s = slug.toLowerCase();
  for (let i = s.indexOf("-"); i > 0; i = s.indexOf("-", i + 1)) {
    const a = ID_BY_SLUG.get(s.slice(0, i));
    const b = ID_BY_SLUG.get(s.slice(i + 1));
    if (a && b && a !== b) {
      const sa = BASE.find((x) => x.id === a)!;
      const sb = BASE.find((x) => x.id === b)!;
      return { a: sa, b: sb };
    }
  }
  return null;
}

export function mixPairsFor(id: string): MixPair[] {
  return indexedMixPairs().filter((p) => p.a === id || p.b === id);
}

export function isIndexedMix(slug: string): boolean {
  return indexedMixPairs().some((p) => p.slug === slug);
}

export type { MixAssessment };
