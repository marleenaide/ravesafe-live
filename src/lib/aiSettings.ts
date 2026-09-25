/**
 * Zentrale KI-Einstellungen für Marleen (im Admin-Panel editierbar).
 *
 * Ziel: Marleen läuft immer über ein kostenfreies Modell (Groq) und ist
 * unabhängig von Credits verfügbar. Der Admin steuert Modell, Ton, eigene
 * Regeln, gesperrte Themen und Limits — ohne Deploy.
 */

export type AiSettings = {
  enabled: boolean;
  provider: "auto" | "groq" | "gateway" | "openai";
  model: string;
  fallback_model: string;
  temperature: number;
  max_messages: number;
  rate_limit_per_min: number;
  answer_style: "einfach" | "normal" | "experte";
  extra_rules: string;
  blocked_topics: string;
  disabled_message: string;
};

export const DEFAULT_AI_SETTINGS: AiSettings = {
  enabled: true,
  provider: "auto",
  model: "openai/gpt-oss-120b",
  fallback_model: "openai/gpt-oss-20b",
  temperature: 0.6,
  max_messages: 60,
  rate_limit_per_min: 20,
  answer_style: "normal",
  extra_rules: "",
  blocked_topics: "",
  disabled_message:
    "Marleen ist gerade offline. Die Infos in der App bleiben verfügbar — bei akuter Gefahr: 112.",
};

/**
 * Kostenfrei nutzbare Groq-Modelle (Free-Tier, keine Credits nötig).
 * Das gewählte Modell ist nur der erste Versuch: Bei Überlastung (429),
 * Timeout oder wenn Groq ein Modell abschaltet, probiert Marleen automatisch
 * die weiteren verfügbaren Modelle (siehe aiProviders.server.ts).
 */
export const FREE_GROQ_MODELS: Array<{ id: string; label: string; hint: string }> = [
  {
    id: "openai/gpt-oss-120b",
    label: "GPT-OSS 120B (Standard)",
    hint: "Stärkstes freies Modell — Empfehlung.",
  },
  {
    id: "openai/gpt-oss-20b",
    label: "GPT-OSS 20B",
    hint: "Kompakt und sehr schnell.",
  },
  {
    id: "qwen/qwen3.8-27b",
    label: "Qwen 3.8 27B",
    hint: "Schnelle Alternative, eigenes Minutenlimit.",
  },
  {
    id: "qwen/qwen3-32b",
    label: "Qwen3 32B",
    hint: "Alternative (falls bei Groq verfügbar).",
  },
  {
    id: "llama-3.3-70b-versatile",
    label: "Llama 3.3 70B",
    hint: "Nur falls bei Groq wieder verfügbar.",
  },
];

/**
 * Kostenlose Google-Gemini-Chatmodelle (Free Tier) für den Fallback hinter
 * Groq, in Fallback-Reihenfolge. Jedes Modell hat eigene Minuten-/Tages-
 * kontingente. Die 2.x-Modelle stehen neuen API-Keys nicht mehr zur
 * Verfügung (404) und fehlen deshalb bewusst.
 */
export const GEMINI_FREE_CHAT_MODELS: string[] = [
  "gemini-3.5-flash-lite",
  "gemini-flash-lite-latest",
  "gemini-3.1-flash-lite",
  "gemini-3.5-flash",
  "gemini-flash-latest",
];

export function normalizeAiSettings(row: Partial<AiSettings> | null | undefined): AiSettings {
  const s = { ...DEFAULT_AI_SETTINGS, ...(row ?? {}) } as AiSettings;
  return {
    enabled: !!s.enabled,
    provider:
      s.provider === "groq" || s.provider === "gateway" || s.provider === "openai"
        ? s.provider
        : // Legacy-Wert "lovable" (früherer Fallback-Gateway) -> generischer Gateway.
          (s.provider as string) === "lovable"
          ? "gateway"
          : "auto",
    model: (s.model || DEFAULT_AI_SETTINGS.model).slice(0, 120),
    fallback_model: (s.fallback_model || DEFAULT_AI_SETTINGS.fallback_model).slice(0, 120),
    temperature: Math.min(1.2, Math.max(0, Number(s.temperature) || 0.6)),
    max_messages: Math.min(200, Math.max(2, Math.round(Number(s.max_messages) || 60))),
    rate_limit_per_min: Math.min(120, Math.max(1, Math.round(Number(s.rate_limit_per_min) || 20))),
    answer_style:
      s.answer_style === "einfach" || s.answer_style === "experte" ? s.answer_style : "normal",
    extra_rules: String(s.extra_rules ?? "").slice(0, 4000),
    blocked_topics: String(s.blocked_topics ?? "").slice(0, 2000),
    disabled_message: String(s.disabled_message || DEFAULT_AI_SETTINGS.disabled_message).slice(
      0,
      500,
    ),
  };
}
