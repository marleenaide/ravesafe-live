import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { ADMIN_MAGIC_EMAIL } from "./adminMagic.constants";

/**
 * Tauscht eine gültige Supabase-Session (per Magic-Link erhalten) gegen die
 * serverseitige Admin-Session, sofern die E-Mail der Admin-Adresse entspricht.
 */
export const adminMagicExchange = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const email = String(
      (context.claims as { email?: string } | undefined)?.email ?? "",
    ).toLowerCase();
    if (email !== ADMIN_MAGIC_EMAIL) {
      return { ok: false as const, reason: "not_admin" as const };
    }
    const { getAdminSession } = await import("./adminSession.server");
    const s = await getAdminSession();
    await s.update({ admin: true, loginAt: Date.now() });
    return { ok: true as const, email };
  });
