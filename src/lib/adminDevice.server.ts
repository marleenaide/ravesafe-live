import { createHash, randomBytes } from "crypto";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  beginAdminSession,
  validGrant,
  requireAdminCapability,
  requireAdminStepUp,
} from "./adminSession.server";

import { normalizeAdminRole, type AdminRole } from "./adminRoles";
export const RELEASE_DEVICE_LABEL = "Release-Link";

function hashDeviceToken(token: string) {
  return createHash("sha256").update(token.trim()).digest("hex");
}

export async function listDeviceTokens() {
  await requireAdminCapability("access_manage");
  const { data, error } = await supabaseAdmin
    .from("admin_device_tokens")
    .select("id,label,role,created_at,last_used_at,expires_at,revoked")
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function createDeviceToken(label: string, days: number, role: AdminRole) {
  await requireAdminStepUp("access_manage");
  const token = randomBytes(32).toString("base64url");
  const expiresAt = days > 0 ? new Date(Date.now() + days * 86_400_000).toISOString() : null;
  const { error } = await supabaseAdmin.from("admin_device_tokens").insert({
    label,
    role,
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

/** Löscht alle bisherigen Release-Links und legt genau einen neuen an. */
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
    .select("id,role,revoked,expires_at")
    .eq("token_hash", hashDeviceToken(token))
    .maybeSingle();
  if (error) throw new Error("Gerätezugang konnte nicht geprüft werden.");
  if (!row || !validGrant(row)) {
    return { ok: false as const };
  }

  const { error: updateError } = await supabaseAdmin
    .from("admin_device_tokens")
    .update({ last_used_at: new Date().toISOString() })
    .eq("id", row.id);
  if (updateError) throw new Error("Gerätezugang konnte nicht aktualisiert werden.");

  await beginAdminSession(normalizeAdminRole(row.role), { deviceTokenId: row.id });
  return { ok: true as const };
}
