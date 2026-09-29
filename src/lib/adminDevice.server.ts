import { createHash, randomBytes } from "crypto";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { normalizeAdminRole, type AdminRole } from "./adminRoles";
import {
  getAdminSession,
  requireAdminCapability,
  requireAdminStepUp,
} from "./adminSession.server";

export const RELEASE_DEVICE_LABEL = "Release-Link";
const DEVICE_TOKEN_VERSION = "rsdt1";

function hashDeviceToken(token: string) {
  return createHash("sha256").update(token.trim()).digest("hex");
}

function createRawDeviceToken(role: AdminRole) {
  return `${DEVICE_TOKEN_VERSION}.${normalizeAdminRole(role)}.${randomBytes(32).toString("base64url")}`;
}

function roleFromDeviceToken(token: string): AdminRole {
  const [version, role, random, ...rest] = token.trim().split(".");
  if (
    version !== DEVICE_TOKEN_VERSION ||
    !random ||
    rest.length > 0 ||
    !["ceo", "tech", "editor", "viewer"].includes(role)
  ) {
    // Legacy tokens were never role-bound. Fail closed instead of inheriting CEO.
    return "viewer";
  }
  return normalizeAdminRole(role);
}

export async function listDeviceTokens() {
  await requireAdminCapability("access_manage");
  const { data, error } = await supabaseAdmin
    .from("admin_device_tokens")
    .select("id,label,created_at,last_used_at,expires_at,revoked")
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function createDeviceToken(
  label: string,
  days: number,
  role: AdminRole = "viewer",
) {
  await requireAdminStepUp("access_manage");
  const token = createRawDeviceToken(role);
  const expiresAt = days > 0 ? new Date(Date.now() + days * 86_400_000).toISOString() : null;
  const { error } = await supabaseAdmin.from("admin_device_tokens").insert({
    label,
    token_hash: hashDeviceToken(token),
    expires_at: expiresAt,
  });
  if (error) throw new Error(error.message);
  return { ok: true as const, token, role: normalizeAdminRole(role), expiresAt };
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

/** Löscht alle bisherigen Release-Links und legt genau einen neuen Technik-Link an. */
export async function rotateReleaseDeviceToken(days = 90) {
  await requireAdminStepUp("access_manage");
  const { error: delError } = await supabaseAdmin
    .from("admin_device_tokens")
    .delete()
    .eq("label", RELEASE_DEVICE_LABEL);
  if (delError) throw new Error(delError.message);

  const token = createRawDeviceToken("tech");
  const expiresAt = days > 0 ? new Date(Date.now() + days * 86_400_000).toISOString() : null;
  const { error } = await supabaseAdmin.from("admin_device_tokens").insert({
    label: RELEASE_DEVICE_LABEL,
    token_hash: hashDeviceToken(token),
    expires_at: expiresAt,
  });
  if (error) throw new Error(error.message);
  return { ok: true as const, token, role: "tech" as const, expiresAt };
}

export async function loginWithDeviceToken(token: string) {
  await new Promise((resolve) => setTimeout(resolve, 200));
  const { data: row, error } = await supabaseAdmin
    .from("admin_device_tokens")
    .select("id,revoked,expires_at")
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
    role: roleFromDeviceToken(token),
  });
  return { ok: true as const };
}
