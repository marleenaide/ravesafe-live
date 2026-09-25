import { createOpenAICompatible } from "@ai-sdk/openai-compatible";

/**
 * Groq Cloud — kostenfreier OpenAI-kompatibler Endpoint mit großzügigen
 * Rate-Limits. Default: `openai/gpt-oss-120b` (Kaskade: aiProviders.server.ts).
 */
export const GROQ_BASE_URL = "https://api.groq.com/openai/v1";
export const GROQ_DEFAULT_MODEL = "openai/gpt-oss-120b";

export const createGroqProvider = (apiKey: string) =>
  createOpenAICompatible({
    name: "groq",
    baseURL: GROQ_BASE_URL,
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
  });
