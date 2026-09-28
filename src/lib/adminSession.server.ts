import { useSession as getTanstackSession } from "@tanstack/react-start/server";
import { normalizeAdminRole, type AdminRole } from "@/lib/adminRoles";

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
  /** Rollenbasis. Bestehende Sessions ohne Wert werden als CEO behandelt. */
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

/**
 * Gerätelink-Sitzungen werden bei JEDER Anfrage gegen die Datenbank geprüft.
 * So endet der Zugang sofort, wenn der Link widerrufen oder gelöscht wird.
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
    if (data.expires_at && new Date(data.expires_at).getTime() < Date.now()) return false;
    return true;
  } catch {
    return false;
  }
}

export async function isAdminRequest(): Promise<boolean> {
  try {
    const s = await getAdminSession();
    if (!s.data.admin) return false;
    if (s.data.loginAt && Date.now() - s.data.loginAt > ADMIN_SESSION_MAX_AGE * 1000) return false;
    if (s.data.deviceTokenId && !(await deviceGrantStillValid(s.data.deviceTokenId))) {
      await s.clear();
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export async function requireAdminSession() {
  if (!(await isAdminRequest())) throw new Error("Nicht autorisiert.");
}


export async function getAdminRole(): Promise<AdminRole> {
  const session = await getAdminSession();
  return normalizeAdminRole(session.data.role);
}

export async function requireAdminRole(...allowed: AdminRole[]): Promise<AdminRole> {
  await requireAdminSession();
  const role = await getAdminRole();
  if (!allowed.includes(role)) throw new Error("Für diese Admin-Aktion fehlen Berechtigungen.");
  return role;
}
