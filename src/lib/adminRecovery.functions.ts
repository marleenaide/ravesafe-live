import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  generateRecoveryCodes,
  listRecoveryCodes,
  deleteRecoveryCode,
  redeemRecoveryCode,
} from "./adminRecovery.server";
import { getAdminSession, requireAdminCapability, requireAdminStepUp } from "./adminSession.server";

/** Neue Recovery-Codes erzeugen (ersetzt optional alle bestehenden). */
export const adminCreateRecoveryCodes = createServerFn({ method: "POST" })
  .inputValidator((d: { count?: number; replaceAll?: boolean }) =>
    z
      .object({
        count: z.number().int().min(1).max(20).default(8),
        replaceAll: z.boolean().default(true),
      })
      .parse(d ?? {}),
  )
  .handler(async ({ data }) => {
    await (await import("@/lib/adminSession.server")).requireAdminStepUp("access_manage");
    await requireAdminStepUp("access_manage");
    return generateRecoveryCodes(data.count, data.replaceAll);
  });

/** Übersicht: nur Metadaten, niemals die Codes selbst. */
export const adminListRecoveryCodes = createServerFn({ method: "GET" }).handler(async () => {
  await (await import("@/lib/adminSession.server")).requireAdminCapability("access_manage");
  await requireAdminCapability("access_manage");
  return listRecoveryCodes();
});

export const adminDeleteRecoveryCode = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string }) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    await (await import("@/lib/adminSession.server")).requireAdminStepUp("access_manage");
    await requireAdminStepUp("access_manage");
    await deleteRecoveryCode(data.id);
    return { ok: true };
  });

/** Login per Einmal-Recovery-Code (öffentlich, rate-limited, Code wird verbraucht). */
export const adminLoginWithRecoveryCode = createServerFn({ method: "POST" })
  .inputValidator((d: { code: string }) => z.object({ code: z.string().min(8).max(64) }).parse(d))
  .handler(async ({ data }) => {
    const ok = await redeemRecoveryCode(data.code);
    if (!ok) throw new Error("Recovery-Code ungültig oder bereits verwendet.");
    const s = await getAdminSession();
    await s.clear();
    await s.update({ admin: true, loginAt: Date.now(), role: "ceo", stepUpAt: Date.now() });
    return { ok: true };
  });
