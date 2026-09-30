import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  getAdminRole,
  getAdminSession,
  isAdminRequest,
  requireAdminCapability,
  requireAdminStepUp,
} from "@/lib/adminSession.server";

/**
 * Face ID / Touch ID (WebAuthn) für Admin-Login und Step-up.
 * Der Client erhält nie Schlüsselmaterial; Challenges werden an die initiierende Session gebunden.
 */

export const adminPasskeyStatus = createServerFn({ method: "GET" }).handler(async () => {
  const { countPasskeys, listPasskeys } = await import("@/lib/adminPasskey.server");
  const count = await countPasskeys();
  if (!(await isAdminRequest())) return { available: count > 0, devices: [] as never[] };
  return {
    available: count > 0,
    devices: (await getAdminRole()) === "ceo" ? await listPasskeys() : [],
  };
});

export const adminPasskeyRegisterOptions = createServerFn({ method: "POST" }).handler(async () => {
  await (await import("@/lib/adminSession.server")).requireAdminStepUp("access_manage");
  const session = await requireAdminStepUp("access_manage");
  const { buildRegistrationOptions } = await import("@/lib/adminPasskey.server");
  const options = await buildRegistrationOptions();
  await session.update({ passkeyRegisterChallenge: options.challenge });
  return options;
});

export const adminPasskeyRegisterVerify = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({ response: z.unknown(), label: z.string().max(60).default("") }).parse(d),
  )
  .handler(async ({ data }) => {
    await (await import("@/lib/adminSession.server")).requireAdminStepUp("access_manage");
    const session = await requireAdminStepUp("access_manage");
    const challenge = session.data.passkeyRegisterChallenge;
    await session.update({ passkeyRegisterChallenge: undefined });
    if (!challenge) throw new Error("Registrierung abgelaufen.");
    const { verifyRegistration } = await import("@/lib/adminPasskey.server");
    return verifyRegistration(data.response as never, data.label ?? "", challenge);
  });

export const adminPasskeyAuthOptions = createServerFn({ method: "POST" }).handler(async () => {
  const { countPasskeys, buildAuthenticationOptions } = await import("@/lib/adminPasskey.server");
  if ((await countPasskeys()) === 0) throw new Error("Kein Gerät hinterlegt.");
  const options = await buildAuthenticationOptions();
  const session = await getAdminSession();
  await session.update({ passkeyAuthChallenge: options.challenge });
  return options;
});

export const adminPasskeyAuthVerify = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ response: z.unknown() }).parse(d))
  .handler(async ({ data }) => {
    const session = await getAdminSession();
    const challenge = session.data.passkeyAuthChallenge;
    await session.update({ passkeyAuthChallenge: undefined });
    if (!challenge) throw new Error("Anmeldung abgelaufen.");
    const { verifyAuthentication } = await import("@/lib/adminPasskey.server");
    await verifyAuthentication(data.response as never, challenge);
    await session.clear();
    await session.update({ admin: true, loginAt: Date.now(), role: "ceo", stepUpAt: Date.now() });
    return { ok: true as const };
  });

export const adminPasskeyStepUpOptions = createServerFn({ method: "POST" }).handler(async () => {
  const session = await requireAdminCapability("read");
  const { buildAuthenticationOptions } = await import("@/lib/adminPasskey.server");
  const options = await buildAuthenticationOptions();
  await session.update({ stepUpChallenge: options.challenge });
  return options;
});

export const adminPasskeyStepUpVerify = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ response: z.unknown() }).parse(d))
  .handler(async ({ data }) => {
    const session = await requireAdminCapability("read");
    const challenge = session.data.stepUpChallenge;
    await session.update({ stepUpChallenge: undefined });
    if (!challenge) throw new Error("Bestätigung abgelaufen. Bitte erneut versuchen.");
    const { verifyAuthentication } = await import("@/lib/adminPasskey.server");
    await verifyAuthentication(data.response as never, challenge);
    await session.update({ stepUpAt: Date.now() });
    return { ok: true as const };
  });

export const adminPasskeyDelete = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    await (await import("@/lib/adminSession.server")).requireAdminStepUp("access_manage");
    await requireAdminStepUp("access_manage");
    const { deletePasskey } = await import("@/lib/adminPasskey.server");
    return deletePasskey(data.id);
  });
