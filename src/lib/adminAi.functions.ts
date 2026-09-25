import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { DEFAULT_AI_SETTINGS, normalizeAiSettings, type AiSettings } from "@/lib/aiSettings";

/**
 * Admin-Server-Funktionen für Marleen (KI).
 * - Auth über die gemeinsame Admin-Session (httpOnly-Cookie).
 * - Secrets bleiben serverseitig: Provider-Keys werden nie zurückgegeben.
 * - `supabaseAdmin` wird erst im Handler geladen (kein Client-Bundle-Leak).
 */

const SettingsSchema = z.object({
  enabled: z.boolean(),
  provider: z.enum(["auto", "groq", "gateway", "openai"]),
  model: z.string().trim().min(1).max(120),
  fallback_model: z.string().trim().min(1).max(120),
  temperature: z.number().min(0).max(1.2),
  max_messages: z.number().int().min(2).max(200),
  rate_limit_per_min: z.number().int().min(1).max(120),
  answer_style: z.enum(["einfach", "normal", "experte"]),
  extra_rules: z.string().max(4000),
  blocked_topics: z.string().max(2000),
  disabled_message: z.string().trim().min(1).max(500),
});

export type AdminAiState = {
  settings: AiSettings;
  updated_at: string | null;
  providers: { groq: boolean; gateway: boolean; openai: boolean };
};

/** Welche Anbieter aktuell nutzbar sind (Keys serverseitig, nie im Client). */
async function providerStatus(): Promise<AdminAiState["providers"]> {
  const { resolveGroqApiKey, resolveOpenAiApiKey } = await import("@/lib/resolveAiKey.server");
  return {
    groq: !!(await resolveGroqApiKey()),
    openai: !!(await resolveOpenAiApiKey()),
    gateway: (await import("@/lib/ai-gateway")).hasAiGateway(),
  };
}

export const adminGetAiSettings = createServerFn({ method: "GET" }).handler(
  async (): Promise<AdminAiState | null> => {
    const { isAdminRequest } = await import("@/lib/adminSession.server");
    if (!(await isAdminRequest())) return null;

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("ai_settings")
      .select("*")
      .eq("id", "default")
      .maybeSingle();
    if (error) console.error("[AdminAi] load failed", error.message);

    const row = (data ?? DEFAULT_AI_SETTINGS) as Partial<AiSettings> & { updated_at?: string };
    return {
      settings: normalizeAiSettings(row),
      updated_at: data?.updated_at ?? null,
      providers: await providerStatus(),
    };
  },
);

export const adminUpdateAiSettings = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => SettingsSchema.parse(d))
  .handler(async ({ data }): Promise<AdminAiState> => {
    const { requireAdminSession } = await import("@/lib/adminSession.server");
    await requireAdminSession();

    const clean = normalizeAiSettings(data);
    if (
      clean.provider === "groq" &&
      !(await (await import("@/lib/resolveAiKey.server")).resolveGroqApiKey())
    ) {
      throw new Error(
        "Kein Groq-Key hinterlegt — wähle „Automatisch“ oder trage GROQ_API_KEY ein.",
      );
    }
    if (clean.provider === "gateway" && !(await import("@/lib/ai-gateway")).hasAiGateway()) {
      throw new Error(
        "Kein KI-Gateway konfiguriert (AI_GATEWAY_BASE_URL/AI_GATEWAY_API_KEY) — wähle „Automatisch“ oder „Nur Groq“.",
      );
    }
    if (
      clean.provider === "openai" &&
      !(await (await import("@/lib/resolveAiKey.server")).resolveOpenAiApiKey())
    ) {
      throw new Error("Kein ChatGPT-Schlüssel hinterlegt — trage ihn unter „Keys & Zugänge“ ein.");
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const updated_at = new Date().toISOString();
    const { error } = await supabaseAdmin
      .from("ai_settings")
      .upsert({ id: "default", ...clean, updated_at });
    if (error) {
      console.error("[AdminAi] save failed", error.message);
      throw new Error("Speichern fehlgeschlagen — bitte erneut versuchen.");
    }

    const { invalidateAiSettingsCache } = await import("@/lib/aiSettings.server");
    invalidateAiSettingsCache();

    return {
      settings: clean,
      updated_at,
      providers: await providerStatus(),
    };
  });

/** Live-Test: einmalige Mini-Anfrage an den gewählten Anbieter. */
export const adminTestAiSettings = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        provider: SettingsSchema.shape.provider,
        model: z.string().trim().min(1).max(120),
        fallback_model: z.string().trim().min(1).max(120).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }): Promise<{ ok: boolean; via: string; sample: string }> => {
    const { requireAdminSession } = await import("@/lib/adminSession.server");
    await requireAdminSession();

    const { resolveGroqApiKey, resolveOpenAiApiKey } = await import("@/lib/resolveAiKey.server");
    const groqKey = await resolveGroqApiKey();
    const openaiKey = await resolveOpenAiApiKey();

    // Direkter Live-Test gegen ChatGPT, wenn OpenAI gewählt ist (oder Groq fehlt).
    if ((data.provider === "openai" || (data.provider === "auto" && !groqKey)) && openaiKey) {
      const { OPENAI_BASE_URL, OPENAI_DEFAULT_MODEL } = await import("@/lib/openai-provider");
      const res = await fetch(`${OPENAI_BASE_URL}/chat/completions`, {
        method: "POST",
        headers: { Authorization: `Bearer ${openaiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: data.model.startsWith("gpt-") ? data.model : OPENAI_DEFAULT_MODEL,
          max_tokens: 40,
          messages: [
            { role: "system", content: "Antworte in genau einem kurzen deutschen Satz." },
            { role: "user", content: "Sag kurz Hallo als Marleen." },
          ],
        }),
      });
      if (!res.ok) throw new Error(`ChatGPT antwortet mit Status ${res.status}.`);
      const json = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
      return {
        ok: true,
        via: "chatgpt",
        sample:
          (json.choices?.[0]?.message?.content ?? "").trim().slice(0, 300) || "(leere Antwort)",
      };
    }

    const useGroq = data.provider !== "gateway" && !!groqKey;
    if (!useGroq) {
      const { getAiGatewayConfig } = await import("@/lib/ai-gateway");
      const gw = getAiGatewayConfig();
      if (!gw) throw new Error("Kein Anbieter verfügbar — bitte Key hinterlegen.");
      const res = await fetch(`${gw.baseURL}/chat/completions`, {
        method: "POST",
        headers: { Authorization: `Bearer ${gw.apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: gw.model || data.fallback_model || DEFAULT_AI_SETTINGS.fallback_model,
          max_tokens: 40,
          messages: [
            { role: "system", content: "Antworte in genau einem kurzen deutschen Satz." },
            { role: "user", content: "Sag kurz Hallo als Marleen." },
          ],
        }),
      });
      if (!res.ok) throw new Error(`KI-Gateway antwortet mit Status ${res.status}.`);
      const json = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
      return {
        ok: true,
        via: "gateway",
        sample:
          (json.choices?.[0]?.message?.content ?? "").trim().slice(0, 300) || "(leere Antwort)",
      };
    }

    try {
      const model = await (
        await import("@/lib/aiSettings.server")
      ).resolveGroqModel(groqKey, data.model);
      const { groqExtras } = await import("@/lib/aiProviders.server");
      const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${groqKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model,
          ...groqExtras(model),
          max_tokens: 200,
          messages: [
            { role: "system", content: "Antworte in genau einem kurzen deutschen Satz." },
            { role: "user", content: "Sag kurz Hallo als Marleen." },
          ],
        }),
        signal: AbortSignal.timeout(20_000),
      });
      if (!res.ok) {
        console.error("[AdminAi] groq test failed", res.status);
        throw new Error(`Anbieter antwortet mit Status ${res.status}.`);
      }
      const json = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
      return {
        ok: true,
        via: "groq",
        sample:
          (json.choices?.[0]?.message?.content ?? "").trim().slice(0, 300) || "(leere Antwort)",
      };
    } catch (e) {
      throw new Error(e instanceof Error ? e.message : "Test fehlgeschlagen.");
    }
  });

/** Setzt alle Werte auf die Standardkonfiguration zurück. */
export const adminResetAiSettings = createServerFn({ method: "POST" }).handler(
  async (): Promise<AdminAiState> => {
    const { requireAdminSession } = await import("@/lib/adminSession.server");
    await requireAdminSession();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const updated_at = new Date().toISOString();
    const { error } = await supabaseAdmin
      .from("ai_settings")
      .upsert({ id: "default", ...DEFAULT_AI_SETTINGS, updated_at });
    if (error) throw new Error("Zurücksetzen fehlgeschlagen.");
    const { invalidateAiSettingsCache } = await import("@/lib/aiSettings.server");
    invalidateAiSettingsCache();
    return {
      settings: DEFAULT_AI_SETTINGS,
      updated_at,
      providers: await providerStatus(),
    };
  },
);
