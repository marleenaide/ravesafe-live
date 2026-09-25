import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { GEMINI_FREE_CHAT_MODELS } from "@/lib/aiSettings";

export { GEMINI_FREE_CHAT_MODELS };

/**
 * Kostenloser Fallback hinter Groq: ein OpenAI-kompatibler Gateway. Standard
 * ist Google Gemini (Free Tier) über
 *   https://generativelanguage.googleapis.com/v1beta/openai
 * mit GEMINI_API_KEY — ohne weitere Konfiguration. Über AI_GATEWAY_BASE_URL,
 * AI_GATEWAY_API_KEY und AI_GATEWAY_MODEL lässt sich ein anderer Gateway
 * (OpenRouter, LiteLLM, eigener Proxy) eintragen. Nur serverseitig verwenden.
 */
export type AiGatewayConfig = {
  baseURL: string;
  apiKey: string;
  /** Erstes Modell (AI_GATEWAY_MODEL), sonst `fallback_model` aus den KI-Einstellungen. */
  model?: string;
  /** Alle Modelle in Fallback-Reihenfolge (inkl. `model`). */
  models: string[];
  isGemini: boolean;
};

export const GEMINI_OPENAI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/openai";

const MAX_GATEWAY_MODELS = 4;

export function getAiGatewayConfig(): AiGatewayConfig | null {
  const envBase = process.env.AI_GATEWAY_BASE_URL?.trim().replace(/\/+$/, "");
  const envKey = process.env.AI_GATEWAY_API_KEY?.trim();
  const gemini = (
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_GENERATIVE_AI_API_KEY ||
    ""
  ).trim();
  const baseURL = envBase || (gemini ? GEMINI_OPENAI_BASE_URL : "");
  const apiKey = envKey || (baseURL === GEMINI_OPENAI_BASE_URL ? gemini : "");
  if (!baseURL || !apiKey) return null;
  const isGemini = baseURL.startsWith("https://generativelanguage.googleapis.com/");
  const model = process.env.AI_GATEWAY_MODEL?.trim() || undefined;
  const extra = (process.env.AI_GATEWAY_FALLBACK_MODELS ?? "")
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean);
  const models = [
    ...new Set([...(model ? [model] : []), ...extra, ...(isGemini ? GEMINI_FREE_CHAT_MODELS : [])]),
  ].slice(0, MAX_GATEWAY_MODELS);
  return { baseURL, apiKey, model: models[0], models, isGemini };
}

export function hasAiGateway(): boolean {
  return getAiGatewayConfig() !== null;
}

export const createAiGatewayProvider = (cfg: AiGatewayConfig) =>
  createOpenAICompatible({
    name: "gateway",
    baseURL: cfg.baseURL,
    apiKey: cfg.apiKey,
  });
