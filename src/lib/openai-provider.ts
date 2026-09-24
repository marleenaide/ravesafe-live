import { createOpenAICompatible } from "@ai-sdk/openai-compatible";

/**
 * OpenAI (ChatGPT) — direkter Zugang mit eigenem API-Key, der im Admin-Panel
 * hinterlegt wird. Läuft unabhängig von Groq und vom Lovable-Guthaben.
 */
export const OPENAI_BASE_URL = "https://api.openai.com/v1";
export const OPENAI_DEFAULT_MODEL = "gpt-4o-mini";

/** Auswahl für das Admin-Panel. */
export const OPENAI_MODELS: Array<{ id: string; label: string; hint: string }> = [
  {
    id: "gpt-4o-mini",
    label: "GPT-4o mini (Empfehlung)",
    hint: "Schnell und sehr günstig — guter Standard für Marleen.",
  },
  {
    id: "gpt-4o",
    label: "GPT-4o",
    hint: "Deutlich stärker, etwas teurer und langsamer.",
  },
  {
    id: "gpt-4.1-mini",
    label: "GPT-4.1 mini",
    hint: "Guter Kompromiss aus Tempo und Tiefe.",
  },
  {
    id: "gpt-4.1",
    label: "GPT-4.1",
    hint: "Für sehr anspruchsvolle Fachfragen.",
  },
];

export const createOpenAiProvider = (apiKey: string) =>
  createOpenAICompatible({
    name: "openai",
    baseURL: OPENAI_BASE_URL,
    headers: { Authorization: `Bearer ${apiKey}` },
  });
