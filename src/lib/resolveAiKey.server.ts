import { resolveSecret } from "@/lib/adminSecrets.server";

/**
 * Groq-API-Key: zuerst der im Admin hinterlegte Wert (serverseitig in
 * admin_secrets), sonst die Environment Variable. Nie an den Client.
 */
export function invalidateGroqKeyCache() {
  /* no cache — kept for API compatibility */
}

export async function resolveGroqApiKey(): Promise<string> {
  return (await resolveSecret("GROQ_API_KEY")).trim();
}

/**
 * OpenAI-API-Key (ChatGPT): zuerst der im Admin hinterlegte Wert, sonst die
 * Environment Variable. Verlässt niemals den Server.
 */
export async function resolveOpenAiApiKey(): Promise<string> {
  return (await resolveSecret("OPENAI_API_KEY")).trim();
}
