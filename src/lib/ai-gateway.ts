import { createOpenAICompatible } from "@ai-sdk/openai-compatible";

/**
 * Optionaler, generischer OpenAI-kompatibler KI-Gateway (z. B. OpenRouter,
 * Vercel AI Gateway, LiteLLM, eigener Proxy). Wird nur genutzt, wenn
 * AI_GATEWAY_BASE_URL und AI_GATEWAY_API_KEY gesetzt sind — sonst bleibt
 * die Kaskade bei Groq -> OpenAI. Nur serverseitig verwenden.
 */
export type AiGatewayConfig = {
  baseURL: string;
  apiKey: string;
  /** Optionales Standardmodell (AI_GATEWAY_MODEL), sonst `fallback_model` aus den KI-Einstellungen. */
  model?: string;
};

export function getAiGatewayConfig(): AiGatewayConfig | null {
  const baseURL = process.env.AI_GATEWAY_BASE_URL?.trim().replace(/\/+$/, "");
  const apiKey = process.env.AI_GATEWAY_API_KEY?.trim();
  if (!baseURL || !apiKey) return null;
  const model = process.env.AI_GATEWAY_MODEL?.trim() || undefined;
  return { baseURL, apiKey, model };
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
