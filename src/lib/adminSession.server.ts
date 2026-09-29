import { useSession as getTanstackSession } from "@tanstack/react-start/server";
import {
  adminRoleCan,
  normalizeAdminRole,
  type AdminCapability,
  type AdminRole,
} from "@/lib/adminRoles";

/**
 * Einheitliche Admin-Session für ALLE Admin-Server-Funktionen.
 * Fehlende/alte Rollen fallen absichtlich auf "viewer" zurück.
 */
export const ADMIN_SESSION_MAX_AGE = 60 * 60 * 24; // 24h
export const ADMIN_STEP_UP_MAX_AGE = 5 * 60; // 5 min

export type AdminSession = {
  admin?: boolean;
  loginAt?: number;
  /** Gesetzt, wenn die Sitzung über einen Gerätelink entstanden ist. */
  deviceTokenId?: string;
  /** Nur explizit gesetzte Rollen gelten; unbekannte Werte normalisieren zu viewer. */
  role?: AdminRole;
  /** Zeitpunkt einer erneuten starken Bestätigung (Admin-Code oder Passkey). */
  stepUpAt?: number;
  /** Bei Magic-Login an den Supabase-Account gebunden. */
  userId?: string;
  passkeyAuthChallenge?: string;
  passkeyRegisterChallenge?: string;
  stepUpChallenge?: string;
  /** Aktuell geprüfter, noch nicht angewendeter Snapshot-Plan. */
  snapshotPlanId?: string;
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

/**
 * Gerätelink-Sitzungen werden bei JEDER Anfrage gegen die Datenbank geprüft.
 * So endet der Zugang sofort nach Widerruf/Löschung/Ablauf.
 */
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

async function magicAccountStillValid(userId: string): Promise<boolean> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: userData, error: userError }, { data: roleData, error: roleError }] =
      await Promise.all([
        supabaseAdmin.auth.admin.getUserById(userId),
        supabaseAdmin
          .from("user_roles")
          .select("role")
          .eq("user_id", userId)
          .eq("role", "admin")
          .maybeSingle(),
      ]);
    if (userError || roleError || !userData.user || !roleData) return false;
    const bannedUntil = userData.user.banned_until;
    return !(bannedUntil && new Date(bannedUntil).getTime() > Date.now());
  } catch {
    return false;
  }
}

export async function validatedAdminSession() {
  const session = await getAdminSession();
  const now = Date.now();
  const loginAt = session.data.loginAt;
  let valid =
    session.data.admin === true &&
    typeof loginAt === "number" &&
    Number.isFinite(loginAt) &&
    loginAt <= now &&
    now - loginAt < ADMIN_SESSION_MAX_AGE * 1000;

  if (valid && session.data.deviceTokenId) {
    valid = await deviceGrantStillValid(session.data.deviceTokenId);
  }
  if (valid && session.data.userId) {
    valid = await magicAccountStillValid(session.data.userId);
  }

  if (!valid) {
    if (session.data.admin) await session.clear();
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
  if (!adminRoleCan(session.data.role, capability)) {
    throw new Error("Für diese Admin-Aktion fehlen Berechtigungen.");
  }
  return session;
}

export async function requireAdminStepUp(
  capability: AdminCapability = "access_manage",
) {
  const session = await requireAdminCapability(capability);
  const at = session.data.stepUpAt;
  const now = Date.now();
  if (
    typeof at !== "number" ||
    !Number.isFinite(at) ||
    at > now ||
    now - at >= ADMIN_STEP_UP_MAX_AGE * 1000
  ) {
    throw new Error(
      "Erneute Bestätigung erforderlich. Bitte Admin-Code oder Passkey bestätigen.",
    );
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
