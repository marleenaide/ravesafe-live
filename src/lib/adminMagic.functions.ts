import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { ADMIN_MAGIC_EMAIL } from "./adminMagic.constants";

/**
 * Tauscht eine gültige Supabase-Session (per Magic-Link erhalten) gegen die
 * serverseitige Admin-Session.
 *
 * Sicherheitsregeln (alle drei müssen erfüllt sein):
 * 1. Die E-Mail des Tokens entspricht der Admin-Adresse.
 * 2. Die E-Mail-Adresse ist verifiziert (email_confirmed_at gesetzt) — geprüft
 *    serverseitig über den echten Auth-Datensatz, nicht nur über Token-Claims.
 * 3. Der Account trägt die Rolle 'admin' in public.user_roles.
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

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // 2. E-Mail-Verifizierung gegen den echten Auth-Datensatz prüfen.
    const { data: userData, error: userErr } = await supabaseAdmin.auth.admin.getUserById(
      context.userId,
    );
    if (userErr || !userData?.user?.email_confirmed_at) {
      return { ok: false as const, reason: "unverified_email" as const };
    }

    // 3. Admin-Rolle in der Datenbank verlangen.
    const { data: roleRow } = await supabaseAdmin
      .from("user_roles")
      .select("role,admin_role")
      .eq("user_id", context.userId)
      .eq("role", "admin")
      .maybeSingle();
    if (!roleRow) {
      return { ok: false as const, reason: "not_admin" as const };
    }

    const { getAdminSession } = await import("./adminSession.server");
    const s = await getAdminSession();
    await s.clear();
    await s.update({
      admin: true,
      loginAt: Date.now(),
      role: (await import("./adminRoles")).normalizeAdminRole(roleRow.admin_role),
      userId: context.userId,
    });
    return { ok: true as const, email };
  });
