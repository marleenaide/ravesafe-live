import { useSession as getTanstackSession } from "@tanstack/react-start/server";
import {
  adminRoleCan,
  normalizeAdminRole,
  type AdminCapability,
  type AdminRole,
} from "@/lib/adminRoles";

/**
 * Einheitliche Admin-Session für ALLE Admin-Server-Funktionen.
 * Name und Secret müssen überall identisch sein, sonst kann das beim Login
 * gesetzte Cookie in anderen Modulen nicht entschlüsselt werden.
 */
export const ADMIN_SESSION_MAX_AGE = 60 * 60 * 24; // 24h
export const ADMIN_STEP_UP_MS = 5 * 60 * 1000;

export type AdminSession = {
  admin?: boolean;
  loginAt?: number;
  /** Gesetzt, wenn die Sitzung über einen Gerätelink entstanden ist. */
  deviceTokenId?: string;
  /** Fehlende oder unbekannte Rollen erhalten ausschließlich Leserechte. */
  role?: AdminRole;
  /** Zeitpunkt der letzten starken Re-Authentifizierung. */
  stepUpAt?: number;
  /** Supabase-User-ID bei Magic-Login; wird bei jeder Prüfung revalidiert. */
  userId?: string;
  stepUpChallenge?: string;
  passkeyAuthChallenge?: string;
  passkeyRegisterChallenge?: string;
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

async function deviceGrantStillValid(tokenId: string): Promise<AdminRole | null> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("admin_device_tokens")
      .select("id,revoked,expires_at,role")
      .eq("id", tokenId)
      .maybeSingle();
    if (error || !data || data.revoked) return null;
    if (data.expires_at && !(new Date(data.expires_at).getTime() > Date.now())) return null;
    return normalizeAdminRole(data.role);
  } catch {
    return null;
  }
}

/**
 * Einzige serverseitige Quelle für Admin-Identität.
 * Ablauf, Widerruf, Rollenänderung und Magic-Login-Rechte werden hier zentral geprüft.
 */
export async function validatedAdminSession() {
  const session = await getAdminSession();
  const { admin, loginAt, deviceTokenId, userId } = session.data;
  const now = Date.now();

  let valid =
    admin === true &&
    typeof loginAt === "number" &&
    Number.isFinite(loginAt) &&
    loginAt <= now &&
    now - loginAt < ADMIN_SESSION_MAX_AGE * 1000;

  if (valid && deviceTokenId) {
    const currentRole = await deviceGrantStillValid(deviceTokenId);
    valid = currentRole !== null;
    if (currentRole !== null && currentRole !== session.data.role) {
      await session.update({ role: currentRole, stepUpAt: undefined });
    }
  }

  if (valid && userId) {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data, error }, adminRole] = await Promise.all([
      supabaseAdmin.auth.admin.getUserById(userId),
      supabaseAdmin
        .from("user_roles")
        .select("role,admin_role")
        .eq("user_id", userId)
        .eq("role", "admin")
        .maybeSingle(),
    ]);
    const bannedUntil = (data?.user as { banned_until?: string } | undefined)?.banned_until;
    valid =
      !error &&
      !!data?.user?.email_confirmed_at &&
      !adminRole.error &&
      !!adminRole.data &&
      !(bannedUntil && new Date(bannedUntil).getTime() > now);
    if (valid && adminRole.data) {
      const currentRole = normalizeAdminRole(adminRole.data.admin_role);
      if (currentRole !== session.data.role) {
        await session.update({ role: currentRole, stepUpAt: undefined });
      }
    }
  }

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
  if (typeof at !== "number" || !Number.isFinite(at) || at > now || now - at >= ADMIN_STEP_UP_MS) {
    throw new Error(
      "Erneute Bestätigung erforderlich. Bitte Identität unter Sicherheit bestätigen.",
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
