/**
 * Lädt admin-gepflegte Kombinations-Bewertungen und meldet sie an die
 * Risiko-Engine. Wie bei den Substanz-Patches wird lokal zwischengespeichert,
 * damit die App offline dieselben Bewertungen zeigt.
 */
import { setRuntimePairOverrides, type PairOverrideInput } from "@/lib/substances";
import { getPublicInteractionOverrides } from "@/lib/interactionOverrides.functions";

const CACHE_KEY = "rs_interaction_overrides_v1";

function loadCache(): PairOverrideInput[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? (JSON.parse(raw) as PairOverrideInput[]) : [];
  } catch {
    return [];
  }
}

export function initInteractionOverrides(): void {
  const rows = loadCache();
  if (rows.length) setRuntimePairOverrides(rows);
}

export async function refreshInteractionOverrides(): Promise<void> {
  try {
    const data = (await getPublicInteractionOverrides()) as PairOverrideInput[] | null;
    if (!data) return;
    setRuntimePairOverrides(data);
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(data));
    } catch {
      /* ignore quota */
    }
  } catch {
    /* offline → Cache behalten */
  }
}
