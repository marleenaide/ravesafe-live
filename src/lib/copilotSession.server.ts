/**
 * Admin-Sitzungsprüfung für die Copilot-Serverfunktionen (server-only).
 */
import { getAdminSession, isAdminRequest } from "@/lib/adminSession.server";

export async function isCopilotAdmin(): Promise<boolean> {
  return isAdminRequest();
}

export async function requireCopilotAdmin(): Promise<void> {
  if (!(await isCopilotAdmin())) {
    const session = await getAdminSession();
    await session.clear();
    throw new Error("Nicht angemeldet");
  }
}
