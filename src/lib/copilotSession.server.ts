/**
 * Admin-Sitzungsprüfung für die Copilot-Serverfunktionen (server-only).
 */
import { useSession as getTanstackSession } from "@tanstack/react-start/server";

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

export async function isCopilotAdmin(): Promise<boolean> {
  try {
    const s = await getTanstackSession<AdminSession>(sessionConfig());
    if (!s.data.admin) return false;
    if (s.data.loginAt && Date.now() - s.data.loginAt > SESSION_MAX_AGE * 1000) {
      await s.clear();
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export async function requireCopilotAdmin(): Promise<void> {
  if (!(await isCopilotAdmin())) throw new Error("Nicht angemeldet");
}
