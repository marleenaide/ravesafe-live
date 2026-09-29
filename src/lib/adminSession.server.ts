import { useSession as getTanstackSession } from "@tanstack/react-start/server";
import {
  adminRoleCan,
  normalizeAdminRole,
  type AdminCapability,
  type AdminRole,
} from "@/lib/adminRoles";

export const ADMIN_SESSION_MAX_AGE = 60 * 60 * 24;
export const ADMIN_STEP_UP_MS = 5 * 60 * 1000;

export type AdminSession = {
  admin?: boolean;
  loginAt?: number;
  deviceTokenId?: string;
  role?: AdminRole;
  stepUpAt?: number;
};

export function adminSessionConfig() {
  const custom = process.env.ADMIN_SESSION_SECRET?.trim() ?? "";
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

async function deviceGrantStillValid(tokenId: string): Promise<boolean> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("admin_device_tokens")
      .select("id,revoked,expires_at")
      .eq("id", tokenId)
      .maybeSingle();
    if (error || !data || data.revoked) return false;
    if (data.expires_at && !(new Date(data.expires_at).getTime() > Date.now())) return false;
    return true;
  } catch {
    return false;
  }
}

/** Single source of truth for every authenticated admin request. */
export async function validatedAdminSession() {
  const session = await getAdminSession();
  const now = Date.now();
  const { admin, loginAt, deviceTokenId } = session.data;
  let valid =
    admin === true &&
    typeof loginAt === "number" &&
    Number.isFinite(loginAt) &&
    loginAt <= now &&
    now - loginAt < ADMIN_SESSION_MAX_AGE * 1000;

  if (valid && deviceTokenId) valid = await deviceGrantStillValid(deviceTokenId);

  if (!valid) {
    if (admin) await session.clear();
    return null;
  }
  return session;
}

export async function isAdminRequest(): Promise<boolean> {
  try {
    return !!(await validatedAdminSession());
  } catch {
    return false;
  }
}

export async function requireAdminSession() {
  const session = await validatedAdminSession();
  if (!session) throw new Error("Nicht autorisiert.");
  return session;
}

export async function getAdminRole(): Promise<AdminRole> {
  const session = await requireAdminSession();
  return normalizeAdminRole(session.data.role);
}

export async function requireAdminCapability(capability: AdminCapability) {
  const session = await requireAdminSession();
  if (!adminRoleCan(normalizeAdminRole(session.data.role), capability)) {
    throw new Error("Für diese Admin-Aktion fehlen Berechtigungen.");
  }
  return session;
}

export async function requireAdminStepUp(capability: AdminCapability = "access_manage") {
  const session = await requireAdminCapability(capability);
  const at = session.data.stepUpAt;
  const now = Date.now();
  if (
    typeof at !== "number" ||
    !Number.isFinite(at) ||
    at > now ||
    now - at >= ADMIN_STEP_UP_MS
  ) {
    throw new Error("Erneute Bestätigung erforderlich.");
  }
  return session;
}

export async function requireAdminRole(...allowed: AdminRole[]): Promise<AdminRole> {
  const role = await getAdminRole();
  if (!allowed.includes(role)) {
    throw new Error("Für diese Admin-Aktion fehlen Berechtigungen.");
  }
  return role;
}
