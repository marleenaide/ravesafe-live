/**
 * Spotlight-Suche: vereinheitlichter Index über Substanzen, Routen, Inhalte.
 */
import { SUBSTANCES, CATEGORY_LABEL } from "./substances";
import { substanceScore, normalizeSearch } from "./substanceSearch";
import { substanceSlug, mixSlug } from "./seoIndex";

export type SpotlightKind = "substance" | "route" | "action";

export interface SpotlightItem {
  id: string;
  kind: SpotlightKind;
  title: string;
  subtitle?: string;
  to?: string;
  hash?: string;
  /** Optionaler Query-Parameter „s“ (Mix-Auswahl). */
  search?: string;
  keywords: string[];
}

const ROUTES: SpotlightItem[] = [
  {
    id: "r-akut",
    kind: "route",
    title: "Akute Hilfe — runterkommen",
    subtitle: "Panik, Bad Trip, Comedown, zu heiß",
    to: "/akut",
    keywords: ["akut", "panik", "angst", "bad trip", "comedown", "heiss", "hilfe", "beruhigen"],
  },
  {
    id: "r-checkliste",
    kind: "route",
    title: "Pre-Rave-Checkliste",
    to: "/checkliste",
    keywords: ["checkliste", "vorbereitung", "packliste", "vor dem rave"],
  },
  {
    id: "r-blog",
    kind: "route",
    title: "Blog & Erfahrungsberichte",
    to: "/blog",
    keywords: ["blog", "artikel", "bericht", "3-monats-regel"],
  },
  { id: "r-home", kind: "route", title: "Startseite", to: "/", keywords: ["home", "start"] },
  {
    id: "r-mix",
    kind: "route",
    title: "Mischkonsum-Check",
    to: "/mix",
    keywords: ["mix", "kombi", "kombination", "ampel"],
  },
  {
    id: "r-risks",
    kind: "route",
    title: "Risiko-Übersicht",
    to: "/risks",
    keywords: ["risiko", "gefahr"],
  },
  {
    id: "r-substances",
    kind: "route",
    title: "Substanz-Wiki",
    to: "/substances",
    keywords: ["substanz", "wiki", "wirkstoff"],
  },
  {
    id: "r-log",
    kind: "route",
    title: "Konsum-Protokoll",
    to: "/log",
    keywords: ["log", "protokoll", "tagebuch"],
  },
  {
    id: "r-stats",
    kind: "route",
    title: "Statistik",
    to: "/stats",
    keywords: ["stats", "statistik", "trend"],
  },
  {
    id: "r-chat",
    kind: "route",
    title: "Marleen — KI-Chat",
    to: "/chat",
    keywords: ["chat", "marleen", "ki", "ai", "fragen"],
  },
  {
    id: "r-knigge",
    kind: "route",
    title: "Knigge",
    to: "/knigge",
    keywords: ["knigge", "etikette", "verhalten"],
  },
  {
    id: "r-erfahrungen",
    kind: "route",
    title: "Erfahrungen",
    to: "/erfahrungen",
    keywords: ["trip", "report", "erfahrung"],
  },
  {
    id: "r-safety",
    kind: "route",
    title: "Safety-Plan",
    to: "/safety-plan",
    keywords: ["safety", "plan", "vorsatz"],
  },
  {
    id: "r-notfall",
    kind: "route",
    title: "Notfall & Erste Hilfe (112)",
    to: "/notfall",
    keywords: [
      "notfall",
      "112",
      "notruf",
      "hilfe",
      "erste hilfe",
      "bewusstlos",
      "krampf",
      "atmung",
      "überdosis",
      "seitenlage",
      "naloxon",
    ],
  },
  {
    id: "r-settings",
    kind: "route",
    title: "Profil & Einstellungen",
    to: "/settings",
    keywords: ["profil", "settings", "einstellung"],
  },
  {
    id: "r-onboarding",
    kind: "route",
    title: "Onboarding",
    to: "/onboarding",
    keywords: ["onboarding", "intro"],
  },
  // Neue Routen ↓
  {
    id: "r-session",
    kind: "route",
    title: "Aktive Session",
    to: "/session/active",
    keywords: ["session", "trip", "aktiv", "timer", "phase"],
  },
  {
    id: "r-reagents",
    kind: "route",
    title: "Reagent-Test-Guide",
    to: "/reagenztest",
    keywords: ["reagent", "test", "marquis", "mecke", "mandelin", "farbe"],
  },
  {
    id: "r-drugcheck",
    kind: "route",
    title: "Drug-Checking-Anlaufstellen",
    to: "/drugchecking",
    keywords: ["drugchecking", "checkit", "saferparty", "labor", "test"],
  },
  {
    id: "r-aftercare",
    kind: "route",
    title: "Aftercare & Comedown",
    to: "/aftercare",
    keywords: ["aftercare", "comedown", "tag danach", "kater", "tuesday"],
  },
  {
    id: "r-tolerance",
    kind: "route",
    title: "Toleranz & Cooldowns",
    to: "/tolerance",
    keywords: ["toleranz", "cooldown", "abstand", "pause"],
  },
];

const ACTIONS: SpotlightItem[] = [
  {
    id: "a-emergency",
    kind: "action",
    title: "Notfall-Panel öffnen",
    subtitle: "Erste-Hilfe-Schritte",
    keywords: ["112", "notfall", "hilfe"],
  },
  {
    id: "a-marleen",
    kind: "action",
    title: "Marleen fragen",
    subtitle: "KI-Begleiterin öffnen",
    keywords: ["chat", "marleen", "ki", "frage"],
  },
  {
    id: "a-export",
    kind: "action",
    title: "Backup exportieren",
    subtitle: "JSON herunterladen",
    to: "/settings",
    hash: "#daten",
    keywords: ["backup", "export", "download"],
  },
];

export function buildIndex(): SpotlightItem[] {
  const subs: SpotlightItem[] = SUBSTANCES.map((s) => ({
    id: `s-${s.id}`,
    kind: "substance",
    title: s.name,
    subtitle: CATEGORY_LABEL[s.category],
    to: `/substances/${substanceSlug(s.id)}`,
    keywords: [s.name, ...(s.aliases || []), s.id],
  }));
  return [...ACTIONS.slice(0, 1), ...subs, ...ROUTES, ...ACTIONS.slice(1)];
}

const SUB_BY_ITEM = new Map(SUBSTANCES.map((s) => [`s-${s.id}`, s]));

function itemScore(item: SpotlightItem, query: string): number {
  const sub = SUB_BY_ITEM.get(item.id);
  if (sub) return substanceScore(sub, query);
  const q = normalizeSearch(query);
  const title = normalizeSearch(item.title);
  const kws = item.keywords.map(normalizeSearch);
  let score = 0;
  for (const t of q.split(/\s+/).filter(Boolean)) {
    if (title === t || kws.includes(t)) score += 50;
    else if (title.startsWith(t) || kws.some((k) => k.startsWith(t))) score += 30;
    else if (t.length >= 3 && (title.includes(t) || kws.some((k) => k.includes(t)))) score += 10;
    else return 0;
  }
  return score;
}

export function search(index: SpotlightItem[], q: string, limit = 12): SpotlightItem[] {
  const query = q.trim();
  if (!query) {
    // Ohne Eingabe: Notfall zuerst, dann die wichtigsten Seiten.
    const first = ["a-emergency", "r-notfall", "r-akut", "r-mix", "r-substances", "r-chat"];
    return first
      .map((id) => index.find((i) => i.id === id))
      .filter((i): i is SpotlightItem => !!i)
      .slice(0, limit);
  }
  const scored: { item: SpotlightItem; score: number }[] = [];
  for (const item of index) {
    const score = itemScore(item, query);
    // Notfall-Begriffe immer ganz nach oben.
    const boost = item.id === "a-emergency" || item.id === "r-notfall" ? 5 : 0;
    if (score > 0) scored.push({ item, score: score + boost });
  }
  scored.sort((a, b) => b.score - a.score);
  const results = scored.slice(0, limit).map((s) => s.item);

  // Zwei Substanzen in einer Anfrage („GHB Alkohol“, „mdma + koks“) → direkt zum Mix-Check.
  const parts = query.split(/\s*(?:\+|&|\bund\b|\bmit\b|,|\s)\s*/i).filter(Boolean);
  if (parts.length >= 2) {
    const found: string[] = [];
    for (const p of parts) {
      let best: { id: string; score: number } | null = null;
      for (const s of SUBSTANCES) {
        const sc = substanceScore(s, p);
        if (sc >= 60 && (!best || sc > best.score)) best = { id: s.id, score: sc };
      }
      if (best && !found.includes(best.id)) found.push(best.id);
    }
    if (found.length >= 2) {
      const names = found.map((id) => SUBSTANCES.find((s) => s.id === id)?.name ?? id);
      results.unshift({
        id: `m-${found.join("-")}`,
        kind: "action",
        title: `Mix-Check: ${names.join(" + ")}`,
        subtitle: "Einstufung der Kombination ansehen",
        to: found.length === 2 ? `/mix/${mixSlug(found[0], found[1])}` : "/mix",
        keywords: [],
        ...(found.length > 2 ? { search: found.join(",") } : {}),
      } as SpotlightItem);
    }
  }
  return results.slice(0, limit);
}
