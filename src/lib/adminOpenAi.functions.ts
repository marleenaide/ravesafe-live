import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

/**
 * Verwaltung des ChatGPT-Zugangs (OpenAI-API-Key) direkt im Admin-Panel.
 * Der Schlüssel wird ausschliesslich serverseitig gespeichert und niemals
 * an den Browser zurückgegeben — nur Status und die letzten vier Zeichen.
 */

const OPENAI_SECRET = "OPENAI_API_KEY";

export const adminOpenAiStatus = createServerFn({ method: "GET" }).handler(async () => {
  const { requireAdminSession } = await import("@/lib/adminSession.server");
  await requireAdminSession();
  const { readStoredSecret, resolveSecret } = await import("@/lib/adminSecrets.server");
  const stored = await readStoredSecret(OPENAI_SECRET);
  const effective = await resolveSecret(OPENAI_SECRET);
  return {
    storedInDb: stored.length > 0,
    set: effective.length > 0,
    last4: effective.length >= 4 ? effective.slice(-4) : "",
  };
});

export const adminOpenAiSave = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ value: z.string().min(20).max(300) }).parse(d))
  .handler(async ({ data }) => {
    const { requireAdminSession } = await import("@/lib/adminSession.server");
    await requireAdminSession();
    const value = data.value.trim();

    const { OPENAI_BASE_URL } = await import("@/lib/openai-provider");
    const res = await fetch(`${OPENAI_BASE_URL}/models`, {
      headers: { Authorization: `Bearer ${value}` },
    });
    if (!res.ok) throw new Error(`Schlüssel abgelehnt (OpenAI ${res.status}).`);

    const { writeStoredSecret } = await import("@/lib/adminSecrets.server");
    await writeStoredSecret(OPENAI_SECRET, value);
    const { invalidateAiSettingsCache } = await import("@/lib/aiSettings.server");
    invalidateAiSettingsCache();
    return { ok: true, last4: value.slice(-4) };
  });

export const adminOpenAiDelete = createServerFn({ method: "POST" }).handler(async () => {
  const { requireAdminSession } = await import("@/lib/adminSession.server");
  await requireAdminSession();
  const { deleteStoredSecret } = await import("@/lib/adminSecrets.server");
  await deleteStoredSecret(OPENAI_SECRET);
  const { invalidateAiSettingsCache } = await import("@/lib/aiSettings.server");
  invalidateAiSettingsCache();
  return { ok: true };
});

export const adminOpenAiTest = createServerFn({ method: "POST" }).handler(async () => {
  const { requireAdminSession } = await import("@/lib/adminSession.server");
  await requireAdminSession();
  const { resolveOpenAiApiKey } = await import("@/lib/resolveAiKey.server");
  const key = await resolveOpenAiApiKey();
  if (!key) return { ok: false, message: "Kein ChatGPT-Schlüssel hinterlegt." };

  const { OPENAI_BASE_URL, OPENAI_DEFAULT_MODEL } = await import("@/lib/openai-provider");
  const res = await fetch(`${OPENAI_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: OPENAI_DEFAULT_MODEL,
      max_tokens: 30,
      messages: [{ role: "user", content: "Antworte mit genau einem kurzen deutschen Satz." }],
    }),
  });
  if (!res.ok) return { ok: false, message: `ChatGPT antwortet mit Status ${res.status}.` };
  const json = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
  return {
    ok: true,
    message: `Verbindung steht: ${(json.choices?.[0]?.message?.content ?? "").trim().slice(0, 160)}`,
  };
});
