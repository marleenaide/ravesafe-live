import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { currentAdmin, requireAdminStepUp, beginAdminSession } from "@/lib/adminSession.server";

/**
 * Face ID / Touch ID (WebAuthn) für den Admin-Login.
 * Alle Prüfungen laufen serverseitig; der Client erhält nie Schlüsselmaterial.
 */

export const adminPasskeyStatus = createServerFn({ method: "GET" }).handler(async () => {
  const { countPasskeys, listPasskeys } = await import("@/lib/adminPasskey.server");
  const count = await countPasskeys();
  if ((await currentAdmin())?.role !== "ceo")
    return { available: count > 0, devices: [] as never[] };
  return { available: count > 0, devices: await listPasskeys() };
});

export const adminPasskeyRegisterOptions = createServerFn({ method: "POST" }).handler(async () => {
  await requireAdminStepUp("access_manage");
  const { buildRegistrationOptions } = await import("@/lib/adminPasskey.server");
  return buildRegistrationOptions();
});

export const adminPasskeyRegisterVerify = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({ response: z.unknown(), label: z.string().max(60).default("") }).parse(d),
  )
  .handler(async ({ data }) => {
    await requireAdminStepUp("access_manage");
    const { verifyRegistration } = await import("@/lib/adminPasskey.server");
    return verifyRegistration(data.response as never, data.label ?? "");
  });

export const adminPasskeyAuthOptions = createServerFn({ method: "POST" }).handler(async () => {
  const { countPasskeys, buildAuthenticationOptions } = await import("@/lib/adminPasskey.server");
  if ((await countPasskeys()) === 0) throw new Error("Kein Gerät hinterlegt.");
  return buildAuthenticationOptions();
});

export const adminPasskeyAuthVerify = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ response: z.unknown() }).parse(d))
  .handler(async ({ data }) => {
    const { verifyAuthentication } = await import("@/lib/adminPasskey.server");
    await verifyAuthentication(data.response as never);
    await beginAdminSession("ceo");
    return { ok: true as const };
  });

export const adminPasskeyDelete = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    await requireAdminStepUp("access_manage");
    const { deletePasskey } = await import("@/lib/adminPasskey.server");
    return deletePasskey(data.id);
  });
