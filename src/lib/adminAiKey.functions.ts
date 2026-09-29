import { createServerFn } from "@tanstack/react-start";
import { requireAdminSession } from "@/lib/adminSession.server";

/**
 * Read-only Status/Test für den Groq-Key. Der Key selbst wird ausschliesslich
 * serverseitig über Environment Variables (GROQ_API_KEY) bereitgestellt und
 * nie gespeichert, geloggt oder an den Client gesendet.
 */

const requireAdmin = requireAdminSession;

export const adminGetAiKeyStatus = createServerFn({ method: "GET" }).handler(async () => {
    await (await import("@/lib/adminSession.server")).requireAdminCapability("access_manage");
  try {
    await requireAdmin();
  } catch {
    return { authenticated: false, hasEnvKey: false, last4: "" };
  }
  const key = process.env.GROQ_API_KEY?.trim() ?? "";
  return {
    authenticated: true,
    hasEnvKey: key.length > 0,
    last4: key.length >= 4 ? key.slice(-4) : "",
  };
});

export const adminTestAiKey = createServerFn({ method: "POST" }).handler(async () => {
    await (await import("@/lib/adminSession.server")).requireAdminCapability("access_manage");
  await requireAdmin();
  const key = process.env.GROQ_API_KEY?.trim() ?? "";
  if (!key) throw new Error("Kein GROQ_API_KEY in den Server-Umgebungsvariablen hinterlegt.");
  const res = await fetch("https://api.groq.com/openai/v1/models", {
    headers: { Authorization: `Bearer ${key}` },
  });
  if (!res.ok) throw new Error(`Groq antwortet mit Status ${res.status}.`);
  return { ok: true };
});
