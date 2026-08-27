import { useSession as getTanstackSession } from "@tanstack/react-start/server";

/**
 * Einheitliche Admin-Session für ALLE Admin-Server-Funktionen.
 * Name und Secret müssen überall identisch sein, sonst kann das beim Login
 * gesetzte Cookie in anderen Modulen nicht entschlüsselt werden.
 */
export const ADMIN_SESSION_MAX_AGE = 60 * 60 * 24; // 24h
export type AdminSession = { admin?: boolean; loginAt?: number; via?: "passcode" | "emergency" };

export function adminSessionConfig() {
  // Reihenfolge bewusst: ein Supabase-unabhängiges Secret hat Vorrang, damit
  // der Admin-Notfallzugang auch bei Supabase-Ausfall funktioniert.
  const password = process.env.ADMIN_SESSION_SECRET ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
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

export async function isAdminRequest(): Promise<boolean> {
  try {
    const s = await getAdminSession();
    if (!s.data.admin) return false;
    if (s.data.loginAt && Date.now() - s.data.loginAt > ADMIN_SESSION_MAX_AGE * 1000) return false;
    return true;
  } catch {
    return false;
  }
}

export async function requireAdminSession() {
  if (!(await isAdminRequest())) throw new Error("Nicht autorisiert.");
}
