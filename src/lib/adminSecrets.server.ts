import { supabaseAdmin } from "@/integrations/supabase/client.server";

/**
 * Serverseitiger Secret-Store für Werte, die der Admin selbst in der
 * Oberfläche hinterlegen darf (aktuell nur GITHUB_TOKEN). Werte werden
 * ausschliesslich mit der Service-Role gelesen/geschrieben, niemals an den
 * Client gesendet oder geloggt.
 */

export const ADMIN_MANAGED_SECRETS = ["GITHUB_TOKEN", "GROQ_API_KEY", "OPENAI_API_KEY"] as const;
export type AdminManagedSecret = (typeof ADMIN_MANAGED_SECRETS)[number];

export function isAdminManagedSecret(name: string): name is AdminManagedSecret {
  return (ADMIN_MANAGED_SECRETS as readonly string[]).includes(name);
}

export async function readStoredSecret(name: string): Promise<string> {
  try {
    const { data } = await supabaseAdmin
      .from("admin_secrets")
      .select("value")
      .eq("name", name)
      .maybeSingle();
    return (data?.value ?? "").trim();
  } catch {
    return "";
  }
}

export async function writeStoredSecret(name: string, value: string): Promise<void> {
  const { error } = await supabaseAdmin
    .from("admin_secrets")
    .upsert({ name, value, updated_at: new Date().toISOString() }, { onConflict: "name" });
  if (error) throw new Error("Secret konnte nicht gespeichert werden.");
}

export async function deleteStoredSecret(name: string): Promise<void> {
  const { error } = await supabaseAdmin.from("admin_secrets").delete().eq("name", name);
  if (error) throw new Error("Secret konnte nicht gelöscht werden.");
}

/** Gespeicherter Wert hat Vorrang, damit der Admin ohne Deploy nachtragen kann. */
export async function resolveSecret(name: string): Promise<string> {
  const stored = await readStoredSecret(name);
  if (stored) return stored;
  return process.env[name]?.trim() ?? "";
}
