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
 * Prüft (mit 5-Minuten-Cache), ob der kostenfreie Groq-Zugang gerade
 * funktioniert. So kann der Chat bei ungültigem/abgelaufenem Key automatisch
 * auf den Fallback-Anbieter wechseln, statt eine Fehlermeldung zu streamen.
 */
const HEALTH_TTL_MS = 5 * 60_000;
let groqModels: { at: number; key: string; ok: boolean; ids: string[] } | null = null;

async function loadGroqModels(apiKey: string) {
  if (groqModels && groqModels.key === apiKey && Date.now() - groqModels.at < HEALTH_TTL_MS) {
    return groqModels;
  }
  let ok = false;
  let ids: string[] = [];
  try {
    const res = await fetch("https://api.groq.com/openai/v1/models", {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    ok = res.ok;
    if (ok) {
      const json = (await res.json()) as { data?: { id?: string; active?: boolean }[] };
      ids = (json.data ?? [])
        .filter((m) => m.id && m.active !== false)
        .map((m) => m.id as string);
    }
  } catch {
    ok = false;
  }
  groqModels = { at: Date.now(), key: apiKey, ok, ids };
  return groqModels;
}

export async function isGroqHealthy(apiKey: string): Promise<boolean> {
  if (!apiKey) return false;
  return (await loadGroqModels(apiKey)).ok;
}

/** Wunschmodell, falls verfügbar — sonst bestes verfügbares Free-Modell. */
export async function resolveGroqModel(apiKey: string, preferred: string): Promise<string> {
  const fallback = preferred || FREE_GROQ_MODELS[0].id;
  if (!apiKey) return fallback;
  const { ok, ids } = await loadGroqModels(apiKey);
  if (!ok || ids.length === 0 || ids.includes(fallback)) return fallback;
  return FREE_GROQ_MODELS.find((m) => ids.includes(m.id))?.id ?? fallback;
}
