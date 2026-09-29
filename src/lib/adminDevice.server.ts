import { createHash, randomBytes } from "crypto";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { normalizeAdminRole, type AdminRole } from "./adminRoles";
import {
  getAdminSession,
  requireAdminCapability,
  requireAdminStepUp,
} from "./adminSession.server";

export const RELEASE_DEVICE_LABEL = "Release-Link";

function hashDeviceToken(token: string) {
  return createHash("sha256").update(token.trim()).digest("hex");
}

export async function listDeviceTokens() {
  await requireAdminCapability("access_manage");
  const { data, error } = await supabaseAdmin
    .from("admin_device_tokens")
    .select("id,label,created_at,last_used_at,expires_at,revoked,role")
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function createDeviceToken(label: string, days: number, role: AdminRole = "viewer") {
  await requireAdminStepUp("access_manage");
  const token = randomBytes(32).toString("base64url");
  const expiresAt = days > 0 ? new Date(Date.now() + days * 86_400_000).toISOString() : null;
  const { error } = await supabaseAdmin.from("admin_device_tokens").insert({
    label,
    role: normalizeAdminRole(role),
    token_hash: hashDeviceToken(token),
    expires_at: expiresAt,
  });
  if (error) throw new Error(error.message);
  return { ok: true as const, token };
}

export async function revokeDeviceToken(id: string) {
  await requireAdminStepUp("access_manage");
  const { error } = await supabaseAdmin
    .from("admin_device_tokens")
    .update({ revoked: true })
    .eq("id", id);
  if (error) throw new Error(error.message);
  return { ok: true as const };
}

export async function deleteDeviceToken(id: string) {
  await requireAdminStepUp("access_manage");
  const { error } = await supabaseAdmin.from("admin_device_tokens").delete().eq("id", id);
  if (error) throw new Error(error.message);
  return { ok: true as const };
}

/** Löscht alle bisherigen Release-Links und legt genau einen technischen Link an. */
export async function rotateReleaseDeviceToken(days = 90) {
  await requireAdminStepUp("access_manage");
  const { error: delError } = await supabaseAdmin
    .from("admin_device_tokens")
    .delete()
    .eq("label", RELEASE_DEVICE_LABEL);
  if (delError) throw new Error(delError.message);

  const token = randomBytes(32).toString("base64url");
  const expiresAt = days > 0 ? new Date(Date.now() + days * 86_400_000).toISOString() : null;
  const { error } = await supabaseAdmin.from("admin_device_tokens").insert({
    label: RELEASE_DEVICE_LABEL,
    role: "tech",
    token_hash: hashDeviceToken(token),
    expires_at: expiresAt,
  });
  if (error) throw new Error(error.message);
  return { ok: true as const, token, expiresAt };
}

export async function loginWithDeviceToken(token: string) {
  await new Promise((resolve) => setTimeout(resolve, 200));
  const { data: row, error } = await supabaseAdmin
    .from("admin_device_tokens")
    .select("id,revoked,expires_at,role")
    .eq("token_hash", hashDeviceToken(token))
    .maybeSingle();
  if (error) throw new Error("Gerätezugang konnte nicht geprüft werden.");
  if (!row || row.revoked) return { ok: false as const };
  if (row.expires_at && !(new Date(row.expires_at).getTime() > Date.now())) {
    return { ok: false as const };
  }

  const { error: updateError } = await supabaseAdmin
    .from("admin_device_tokens")
    .update({ last_used_at: new Date().toISOString() })
    .eq("id", row.id);
  if (updateError) throw new Error("Gerätezugang konnte nicht aktualisiert werden.");

  const session = await getAdminSession();
  await session.clear();
  await session.update({
    admin: true,
    loginAt: Date.now(),
    deviceTokenId: row.id,
    role: normalizeAdminRole(row.role),
  });
  return { ok: true as const };
}
