/**
 * Applies admin-defined patches to the static SUBSTANCES list at runtime.
 *
 * - Fetched once on app boot from `substance_overrides`.
 * - Cached in localStorage so the patch survives offline restarts.
 * - Patches are shallow-merged onto the matching substance (by `id` /
 *   slug). Arrays are replaced as a whole.
 * - `__hidden: true` blendet einen Eintrag komplett aus.
 * - Ein Patch auf einen unbekannten Slug legt einen neuen Eintrag an.
 */
import { SUBSTANCES, type Substance, type SubstanceCategory } from "@/lib/substances";
import { getPublicSubstanceOverrides } from "@/lib/substanceOverrides.functions";

const CACHE_KEY = "rs_substance_overrides_v1";

export type Patch = Partial<Substance> & Record<string, unknown>;
type CacheRow = { slug: string; patch: Patch };

/** Unveränderter Grundbestand – Basis für jede Neuberechnung. */
const BASE: Substance[] = SUBSTANCES.slice();

function loadCache(): CacheRow[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? (JSON.parse(raw) as CacheRow[]) : [];
  } catch {
    return [];
  }
}
function saveCache(rows: CacheRow[]) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(rows));
  } catch {
    /* ignore */
  }
}

function cleanPatch(patch: Patch): Partial<Substance> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(patch)) {
    if (k.startsWith("__")) continue;
    if (v === undefined || v === null || v === "") continue;
    out[k] = v;
  }
  return out as Partial<Substance>;
}

function createSubstance(slug: string, patch: Patch): Substance {
  const p = cleanPatch(patch) as Partial<Substance>;
  return {
    id: slug,
    name: p.name ?? slug,
    aliases: p.aliases ?? [],
    category: (p.category as SubstanceCategory) ?? "other",
    shortDescription: p.shortDescription ?? "",
    mechanism: p.mechanism ?? "",
    duration: p.duration ?? "unbekannt",
    onset: p.onset ?? "unbekannt",
    doses: p.doses ?? [],
    evidence: p.evidence ?? [],
    warnings: p.warnings ?? [],
    ...(p.afterEffects ? { afterEffects: p.afterEffects } : {}),
    ...(p.expert ? { expert: p.expert } : {}),
  };
}

function applyAll(rows: CacheRow[]) {
  const map = new Map<string, Patch>();
  // Aliasse ("ketamin") auf die kanonische ID ("ketamine") abbilden, damit der
  // Patch den bestehenden Eintrag trifft statt ins Leere zu laufen.
  const aliasToId = new Map<string, string>();
  for (const b of BASE) {
    aliasToId.set(b.id.toLowerCase(), b.id.toLowerCase());
    for (const n of [b.name, ...(b.aliases ?? [])]) {
      const k = n?.trim().toLowerCase();
      if (k && !aliasToId.has(k)) aliasToId.set(k, b.id.toLowerCase());
    }
  }
  for (const r of rows) {
    if (!r?.slug) continue;
    const key = aliasToId.get(r.slug.toLowerCase()) ?? r.slug.toLowerCase();
    map.set(key, { ...(map.get(key) ?? {}), ...(r.patch ?? {}) });
  }

  const next: Substance[] = [];
  for (const base of BASE) {
    const key = base.id.toLowerCase();
    const patch = map.get(key);
    if (!patch) {
      next.push(base);
      continue;
    }
    map.delete(key);
    if (patch["__hidden"]) continue;
    next.push({ ...base, ...cleanPatch(patch) });
  }

  for (const [slug, patch] of map) {
    if (patch["__hidden"]) continue;
    if (!patch["name"]) continue;
    next.push(createSubstance(slug, patch));
  }

  SUBSTANCES.length = 0;
  SUBSTANCES.push(...next);
}

export function initSubstanceOverrides(): void {
  applyAll(loadCache());
}

export async function refreshSubstanceOverrides(): Promise<void> {
  try {
    const data = await getPublicSubstanceOverrides();
    if (!data) return;
    const rows = data as CacheRow[];
    saveCache(rows);
    applyAll(rows);
  } catch {
    /* offline → keep cache */
  }
}
