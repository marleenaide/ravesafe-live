import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

/**
 * Verwaltung des Groq-Zugangs (kostenfreie Modelle) direkt im Admin-Panel.
 * Der Schlüssel wird ausschliesslich serverseitig gespeichert und niemals
 * an den Browser zurückgegeben — nur Status und die letzten vier Zeichen.
 */

const GROQ_SECRET = "GROQ_API_KEY";
const GROQ_BASE_URL = "https://api.groq.com/openai/v1";

export const adminGroqStatus = createServerFn({ method: "GET" }).handler(async () => {
    await (await import("@/lib/adminSession.server")).requireAdminCapability("access_manage");
  const { requireAdminSession } = await import("@/lib/adminSession.server");
  await requireAdminSession();
  const { readStoredSecret, resolveSecret } = await import("@/lib/adminSecrets.server");
  const stored = await readStoredSecret(GROQ_SECRET);
  const effective = await resolveSecret(GROQ_SECRET);
  return {
    storedInDb: stored.length > 0,
    set: effective.length > 0,
    last4: effective.length >= 4 ? effective.slice(-4) : "",
  };
});

export const adminGroqSave = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ value: z.string().min(20).max(300) }).parse(d))
  .handler(async ({ data }) => {
    await (await import("@/lib/adminSession.server")).requireAdminStepUp("access_manage");
    const { requireAdminSession } = await import("@/lib/adminSession.server");
    await requireAdminSession();
    const value = data.value.trim();

    const res = await fetch(`${GROQ_BASE_URL}/models`, {
      headers: { Authorization: `Bearer ${value}` },
    });
    if (!res.ok) throw new Error(`Schlüssel abgelehnt (Groq ${res.status}).`);

    const { writeStoredSecret } = await import("@/lib/adminSecrets.server");
    await writeStoredSecret(GROQ_SECRET, value);
    const { invalidateAiSettingsCache } = await import("@/lib/aiSettings.server");
    invalidateAiSettingsCache();
    return { ok: true, last4: value.slice(-4) };
  });

export const adminGroqDelete = createServerFn({ method: "POST" }).handler(async () => {
    await (await import("@/lib/adminSession.server")).requireAdminStepUp("access_manage");
  const { requireAdminSession } = await import("@/lib/adminSession.server");
  await requireAdminSession();
  const { deleteStoredSecret } = await import("@/lib/adminSecrets.server");
  await deleteStoredSecret(GROQ_SECRET);
  const { invalidateAiSettingsCache } = await import("@/lib/aiSettings.server");
  invalidateAiSettingsCache();
  return { ok: true };
});

export const adminGroqTest = createServerFn({ method: "POST" }).handler(async () => {
    await (await import("@/lib/adminSession.server")).requireAdminCapability("ops_apply");
  const { requireAdminSession } = await import("@/lib/adminSession.server");
  await requireAdminSession();
  const { resolveGroqApiKey } = await import("@/lib/resolveAiKey.server");
  const key = await resolveGroqApiKey();
  if (!key) return { ok: false, message: "Kein Groq-Schlüssel hinterlegt." };

  const res = await fetch(`${GROQ_BASE_URL}/models`, {
    headers: { Authorization: `Bearer ${key}` },
  });
  if (!res.ok) return { ok: false, message: `Groq antwortet mit Status ${res.status}.` };
  const json = (await res.json()) as { data?: Array<{ id?: string }> };
  const count = json.data?.length ?? 0;
  return { ok: true, message: `Verbindung steht: ${count} Modelle verfügbar.` };
});
