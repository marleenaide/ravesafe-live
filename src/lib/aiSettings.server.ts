import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  DEFAULT_AI_SETTINGS,
  FREE_GROQ_MODELS,
  normalizeAiSettings,
  type AiSettings,
} from "@/lib/aiSettings";

let cache: { at: number; value: AiSettings } | null = null;
const TTL_MS = 20_000;

/** Liest die Admin-Einstellungen (mit kurzem Cache); fällt auf Defaults zurück. */
export async function loadAiSettings(): Promise<AiSettings> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.value;
  try {
    const { data, error } = await supabaseAdmin
      .from("ai_settings")
      .select("*")
      .eq("id", "default")
      .maybeSingle();
    if (error || !data) throw error ?? new Error("no row");
    const value = normalizeAiSettings(data as Partial<AiSettings>);
    cache = { at: Date.now(), value };
    return value;
  } catch {
    return DEFAULT_AI_SETTINGS;
  }
}

export function invalidateAiSettingsCache() {
  cache = null;
}

/**
 * Prüft (mit Cache), ob der Groq-Schlüssel akzeptiert wird. Netzwerkfehler
 * zählen NICHT als "kaputt" — nur ein abgelehnter Schlüssel (401/403).
 * Die eigentliche Modell-Kaskade liegt in `aiProviders.server.ts`.
 */
export async function isGroqHealthy(apiKey: string): Promise<boolean> {
  if (!apiKey) return false;
  const { loadGroqModels } = await import("@/lib/aiProviders.server");
  return (await loadGroqModels(apiKey)).status !== "invalid";
}

/** Wunschmodell, falls verfügbar — sonst bestes verfügbares Groq-Modell. */
export async function resolveGroqModel(apiKey: string, preferred: string): Promise<string> {
  const fallback = preferred || FREE_GROQ_MODELS[0].id;
  if (!apiKey) return fallback;
  const { loadGroqModels, groqModelChain } = await import("@/lib/aiProviders.server");
  return groqModelChain(preferred, await loadGroqModels(apiKey))[0] ?? fallback;
}
