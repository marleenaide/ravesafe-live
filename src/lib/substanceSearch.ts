/**
 * Gemeinsame Substanz-Suche für Wiki, Mix-Check und Spotlight.
 * - ignoriert Groß-/Kleinschreibung, Akzente, Bindestriche und Leerzeichen
 *   („2cb“ findet „2C-B“, „3 mmc“ findet „3-MMC“)
 * - kennt gängige Szene-Namen, die nicht als offizielle Alias gepflegt sind
 */
import type { Substance } from "@/lib/substances";

/** Zusätzliche Suchbegriffe (Szene-Sprache DACH) — nur für die Suche, nicht zur Anzeige. */
export const SEARCH_SLANG: Record<string, string[]> = {
  mdma: ["xtc", "teile", "emma", "pillen", "kristalle", "mandy", "ecstasy", "molly"],
  amphetamine: ["pepp", "amphe", "paste", "base", "speed"],
  cocaine: ["schnee", "kokse", "blow", "line"],
  ketamine: ["kitty", "keta", "k"],
  ghb: ["liquid", "gbl", "gina", "g"],
  cannabis: ["kiffen", "joint", "haschisch", "dope", "ott", "marihuana", "gras", "thc"],
  methamphetamine: ["tina", "crystal meth", "pervitin"],
  "2cb": ["venus", "2cb"],
  nitrous: ["ballon", "ballons", "distickstoffmonoxid"],
  lsd: ["trip", "trips", "blotter", "pappen"],
  psilocybin: ["pilze", "zauberpilze", "truffel", "trueffel", "magic truffles"],
  mephedrone: ["mephi", "m-cat", "mcat"],
  alcohol: ["bier", "wein", "schnaps", "wodka", "vodka", "saufen", "drinks", "sekt"],
  heroin: ["braunes", "shore"],
  alprazolam: ["benzos"],
  diazepam: ["benzos"],
  poppers: ["rush"],
  caffeine: ["kaffee", "energy", "energydrink", "red bull", "mate"],
  nicotine: ["zigarette", "kippe", "rauchen", "vape", "snus"],
  ssri: ["antidepressiva", "depression"],
  pde5: ["potenzmittel"],
};

export function normalizeSearch(v: string): string {
  return v
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ß/g, "ss")
    .trim();
}

/** Ohne Trennzeichen: „2C-B“ → „2cb“, „Special K“ → „specialk“. */
function compact(v: string): string {
  return normalizeSearch(v).replace(/[^a-z0-9]+/g, "");
}

/**
 * Relevanz einer Substanz für die Suchanfrage (0 = kein Treffer).
 * Exakter Name/Alias > Wortanfang > enthalten > nur in Beschreibung.
 */
export function substanceScore(s: Substance, query: string, extra: string[] = []): number {
  const q = normalizeSearch(query);
  if (!q) return 1;
  const qc = compact(q);
  const names = [s.name, s.name.split("(")[0], s.id, ...s.aliases, ...(SEARCH_SLANG[s.id] ?? [])];
  let best = 0;
  for (const n of names) {
    const nn = normalizeSearch(n);
    const nc = compact(n);
    if (!nc) continue;
    if (nn === q || nc === qc) best = Math.max(best, 100);
    else if (nn.startsWith(q) || (qc.length >= 2 && nc.startsWith(qc))) best = Math.max(best, 60);
    else if (q.length >= 3 && (nn.includes(q) || nc.includes(qc))) best = Math.max(best, 30);
  }
  if (best === 0 && q.length >= 3) {
    const hay = normalizeSearch([s.shortDescription, s.mechanism, ...extra].join(" "));
    if (hay.includes(q)) best = 5;
  }
  return best;
}

/** Sortierte Treffer (beste zuerst, bei Gleichstand alphabetisch). */
export function searchSubstances<T extends Substance>(list: T[], query: string): T[] {
  if (!normalizeSearch(query)) return list;
  return list
    .map((s) => ({ s, score: substanceScore(s, query) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.s.name.localeCompare(b.s.name, "de"))
    .map((x) => x.s);
}
