import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const DeviceRole = z.enum(["ceo", "tech", "editor", "viewer"]);

export const adminListDeviceTokens = createServerFn({ method: "GET" }).handler(async () => {
  await (await import("@/lib/adminSession.server")).requireAdminCapability("access_manage");
  const { listDeviceTokens } = await import("./adminDevice.server");
  return listDeviceTokens();
});

export const adminCreateDeviceToken = createServerFn({ method: "POST" })
  .inputValidator((d: { label?: string; days?: number; role?: z.infer<typeof DeviceRole> }) =>
    z
      .object({
        label: z.string().trim().min(1).max(80).default("Admin-Tablet"),
        days: z.number().int().min(0).max(3650).default(30),
        role: DeviceRole.default("viewer"),
      })
      .parse(d ?? {}),
  )
  .handler(async ({ data }) => {
    await (await import("@/lib/adminSession.server")).requireAdminStepUp("access_manage");
    const { createDeviceToken } = await import("./adminDevice.server");
    return createDeviceToken(data.label, data.days, data.role);
  });

export const adminRotateReleaseLink = createServerFn({ method: "POST" }).handler(async () => {
  await (await import("@/lib/adminSession.server")).requireAdminStepUp("access_manage");
  const { rotateReleaseDeviceToken } = await import("./adminDevice.server");
  return rotateReleaseDeviceToken(90);
});

export const adminRevokeDeviceToken = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string }) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    await (await import("@/lib/adminSession.server")).requireAdminStepUp("access_manage");
    const { revokeDeviceToken } = await import("./adminDevice.server");
    return revokeDeviceToken(data.id);
  });

export const adminDeleteDeviceToken = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string }) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    await (await import("@/lib/adminSession.server")).requireAdminStepUp("access_manage");
    const { deleteDeviceToken } = await import("./adminDevice.server");
    return deleteDeviceToken(data.id);
  });

/** Öffentlicher Endpunkt: Gerätelink gegen Admin-Session tauschen. */
export const adminDeviceLogin = createServerFn({ method: "POST" })
  .inputValidator((d: { token: string }) =>
    z.object({ token: z.string().min(20).max(200) }).parse(d),
  )
  .handler(async ({ data }) => {
    const { loginWithDeviceToken } = await import("./adminDevice.server");
    return loginWithDeviceToken(data.token);
  });
