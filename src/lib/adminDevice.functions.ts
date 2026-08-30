import { createServerFn } from "@tanstack/react-start";
import { useSession as getTanstackSession } from "@tanstack/react-start/server";
import { z } from "zod";
import { createHash, randomBytes } from "crypto";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

/**
 * Geräte-Zugangslinks: ein langlebiges Token pro Gerät (z. B. Admin-Tablet).
 * Der Link meldet das Gerät automatisch an, solange er nicht widerrufen wurde.
 * Serverseitig wird nur der SHA-256-Hash gespeichert.
 */

type AdminSession = { admin?: boolean; loginAt?: number };
const SESSION_MAX_AGE = 60 * 60 * 24;

function sessionConfig() {
  const password = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!password || password.length < 32) throw new Error("Server session secret missing");
  return {
    password,
    name: "rs_admin",
    maxAge: SESSION_MAX_AGE,
    cookie: { httpOnly: true, sameSite: "lax" as const, secure: true, path: "/" },
  };
}

async function requireAdmin() {
  const s = await getTanstackSession<AdminSession>(sessionConfig());
  if (!s.data.admin) throw new Error("Nicht angemeldet");
  if (s.data.loginAt && Date.now() - s.data.loginAt > SESSION_MAX_AGE * 1000) {
    await s.clear();
    throw new Error("Nicht angemeldet");
  }
  return s;
}

function hash(token: string) {
  return createHash("sha256").update(token.trim()).digest("hex");
}

export const adminListDeviceTokens = createServerFn({ method: "GET" }).handler(async () => {
  await requireAdmin();
  const { data, error } = await supabaseAdmin
    .from("admin_device_tokens")
    .select("id,label,created_at,last_used_at,expires_at,revoked")
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
});

export const adminCreateDeviceToken = createServerFn({ method: "POST" })
  .inputValidator((d: { label?: string; days?: number }) =>
    z
      .object({
        label: z.string().trim().min(1).max(80).default("Admin-Tablet"),
        days: z.number().int().min(0).max(3650).default(0),
      })
      .parse(d ?? {}),
  )
  .handler(async ({ data }) => {
    await requireAdmin();
    const token = randomBytes(32).toString("base64url");
    const expires_at =
      data.days > 0 ? new Date(Date.now() + data.days * 86400000).toISOString() : null;
    const { error } = await supabaseAdmin.from("admin_device_tokens").insert({
      label: data.label,
      token_hash: hash(token),
      expires_at,
    });
    if (error) throw new Error(error.message);
    // Token wird genau einmal zurückgegeben.
    return { ok: true as const, token };
  });

export const adminRevokeDeviceToken = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string }) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    await requireAdmin();
    const { error } = await supabaseAdmin
      .from("admin_device_tokens")
      .update({ revoked: true })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

export const adminDeleteDeviceToken = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string }) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    await requireAdmin();
    const { error } = await supabaseAdmin.from("admin_device_tokens").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

/** Öffentlicher Endpunkt: Gerätelink gegen Admin-Session tauschen. */
export const adminDeviceLogin = createServerFn({ method: "POST" })
  .inputValidator((d: { token: string }) =>
    z.object({ token: z.string().min(20).max(200) }).parse(d),
  )
  .handler(async ({ data }) => {
    // leichte Verzögerung gegen Brute-Force
    await new Promise((r) => setTimeout(r, 200));
    const { data: row } = await supabaseAdmin
      .from("admin_device_tokens")
      .select("id,revoked,expires_at")
      .eq("token_hash", hash(data.token))
      .maybeSingle();
    if (!row || row.revoked) return { ok: false as const };
    if (row.expires_at && new Date(row.expires_at).getTime() < Date.now()) {
      return { ok: false as const };
    }
    await supabaseAdmin
      .from("admin_device_tokens")
      .update({ last_used_at: new Date().toISOString() })
      .eq("id", row.id);
    const s = await getTanstackSession<AdminSession>(sessionConfig());
    await s.update({ admin: true, loginAt: Date.now() });
    return { ok: true as const };
  });
