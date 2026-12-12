import { useSession as getTanstackSession } from "@tanstack/react-start/server";
import {
  adminRoleCan,
  type AdminCapability,
  normalizeAdminRole,
  type AdminRole,
} from "@/lib/adminRoles";

/**
 * Einheitliche Admin-Session für ALLE Admin-Server-Funktionen.
 * Name und Secret müssen überall identisch sein, sonst kann das beim Login
 * gesetzte Cookie in anderen Modulen nicht entschlüsselt werden.
 */
export const ADMIN_SESSION_MAX_AGE = 60 * 60 * 24; // 24h
export type AdminSession = {
  admin?: boolean;
  loginAt?: number;
  /** Gesetzt, wenn die Sitzung über einen Gerätelink entstanden ist. */
  deviceTokenId?: string;
  verifiedAt?: number;
  magicUserId?: string;
  challenge?: string;
  role?: AdminRole;
};

export function adminSessionConfig() {
  const custom = process.env.ADMIN_SESSION_SECRET?.trim() ?? "";
  // Zu kurze Secrets (<32 Zeichen) würden die Sitzungs-Verschlüsselung brechen.
  const password = custom.length >= 32 ? custom : process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!password || password.length < 32) throw new Error("Server session secret missing");
  return {
    password,
    name: "rs_admin",
    maxAge: ADMIN_SESSION_MAX_AGE,
    cookie: { httpOnly: true, sameSite: "lax" as const, secure: true, path: "/" },
  };
}

export async function getAdminSession() {
  return getTanstackSession<AdminSession>(adminSessionConfig());
}

export const STEP_UP_MS = 5 * 60_000;

export async function beginAdminSession(
  role: AdminRole,
  source: { deviceTokenId?: string; magicUserId?: string } = {},
) {
  const session = await getAdminSession();
  // update merges cookie state: never carry over another login's authority.
  await session.update({
    admin: true,
    loginAt: Date.now(),
    role,
    verifiedAt: undefined,
    challenge: undefined,
    deviceTokenId: source.deviceTokenId,
    magicUserId: source.magicUserId,
  });
}

export function validGrant(row: { revoked: boolean; expires_at: string | null } | null) {
  return (
    row?.revoked === false && (row.expires_at === null || Date.parse(row.expires_at) > Date.now())
  );
}

export async function currentAdmin() {
  const session = await getAdminSession();
  const { admin, loginAt, deviceTokenId, magicUserId, verifiedAt } = session.data;
  if (admin !== true) return null;
  const role = normalizeAdminRole(session.data.role);
  const invalidate = async () => {
    await session.clear();
    return null;
  };
  const now = Date.now();
  if (
    !loginAt ||
    !Number.isSafeInteger(loginAt) ||
    loginAt > now ||
    now - loginAt >= ADMIN_SESSION_MAX_AGE * 1000
  )
    return invalidate();
  if (deviceTokenId !== undefined) {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("admin_device_tokens")
      .select("id,role,revoked,expires_at")
      .eq("id", deviceTokenId)
      .maybeSingle();
    if (error || !data || !validGrant(data) || normalizeAdminRole(data.role) !== role)
      return invalidate();
  }
  if (magicUserId !== undefined) {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { ADMIN_MAGIC_EMAIL } = await import("./adminMagic.constants");
    const [user, grant] = await Promise.all([
      supabaseAdmin.auth.admin.getUserById(magicUserId),
      supabaseAdmin
        .from("user_roles")
        .select("role")
        .eq("user_id", magicUserId)
        .eq("role", "admin")
        .maybeSingle(),
    ]);
    const u = user.data?.user;
    if (
      user.error ||
      grant.error ||
      !grant.data ||
      !u?.email_confirmed_at ||
      u.email?.toLowerCase() !== ADMIN_MAGIC_EMAIL ||
      (u.banned_until && Date.parse(u.banned_until) > now)
    )
      return invalidate();
  }
  const verifiedUntil =
    verifiedAt && verifiedAt >= loginAt && verifiedAt <= now && now - verifiedAt < STEP_UP_MS
      ? verifiedAt + STEP_UP_MS
      : 0;
  return { role, loginAt, verifiedUntil, session };
}

export async function isAdminRequest() {
  return !!(await currentAdmin());
}

export async function requireAdminCapability(capability: AdminCapability) {
  const identity = await currentAdmin();
  if (!identity) throw new Error("Nicht angemeldet");
  if (!adminRoleCan(identity.role, capability))
    throw new Error("Keine Berechtigung für diese Aktion.");
  return identity;
}

export async function requireAdminStepUp(capability: AdminCapability) {
  const identity = await requireAdminCapability(capability);
  if (!identity.verifiedUntil)
    throw new Error("Bitte zuerst oben im Adminbereich den Admin-Code bestätigen.");
  return identity;
}
