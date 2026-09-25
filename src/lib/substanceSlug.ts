import { SUBSTANCES } from "@/lib/substances";

/**
 * Bildet eine Eingabe (ID, Name oder Alias, z. B. "Ketamin", "ketamin",
 * "Molly") auf die kanonische Substanz-ID ab (z. B. "ketamine", "mdma").
 * Unbekannte Werte werden nur normalisiert (klein, getrimmt) zurückgegeben —
 * so bleiben bewusst neu angelegte Einträge möglich.
 */
let index: Map<string, string> | null = null;

function buildIndex(): Map<string, string> {
  const m = new Map<string, string>();
  const norm = (v: string) => v.trim().toLowerCase();
  // IDs haben Vorrang vor Namen/Aliassen.
  for (const s of SUBSTANCES) m.set(norm(s.id), s.id);
  for (const s of SUBSTANCES) {
    for (const n of [s.name, ...(s.aliases ?? [])]) {
      const k = n ? norm(n) : "";
      if (k && !m.has(k)) m.set(k, s.id);
    }
  }
  return m;
}

export function canonicalSubstanceSlug(input: string): string {
  const key = String(input ?? "")
    .trim()
    .toLowerCase();
  if (!key) return key;
  index ??= buildIndex();
  return index.get(key) ?? index.get(key.replace(/[-_]+/g, " ")) ?? key;
}
