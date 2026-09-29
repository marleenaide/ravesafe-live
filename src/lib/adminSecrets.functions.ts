import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireAdminSession } from "@/lib/adminSession.server";
import {
  deleteStoredSecret,
  isAdminManagedSecret,
  readStoredSecret,
  resolveSecret,
  writeStoredSecret,
} from "@/lib/adminSecrets.server";
import { repositorySettings } from "@/lib/githubPush.server";

const nameSchema = z.object({ name: z.string().min(3).max(64) });

export const adminSecretStatus = createServerFn({ method: "GET" }).handler(async () => {
    await (await import("@/lib/adminSession.server")).requireAdminCapability("access_manage");
  await requireAdminSession();
  const stored = await readStoredSecret("GITHUB_TOKEN");
  const effective = await resolveSecret("GITHUB_TOKEN");
  return {
    name: "GITHUB_TOKEN",
    storedInDb: stored.length > 0,
    set: effective.length > 0,
    last4: effective.length >= 4 ? effective.slice(-4) : "",
  };
});

export const adminSecretSave = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    nameSchema.extend({ value: z.string().min(20).max(500) }).parse(d),
  )
  .handler(async ({ data }) => {
    await (await import("@/lib/adminSession.server")).requireAdminStepUp("access_manage");
    await requireAdminSession();
    if (!isAdminManagedSecret(data.name)) throw new Error("Secret nicht erlaubt.");
    const value = data.value.trim();
    const res = await fetch("https://api.github.com/user", {
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${value}`,
        "User-Agent": "ravesave-admin",
      },
    });
    if (!res.ok) throw new Error(`Token abgelehnt (GitHub ${res.status}).`);
    await writeStoredSecret(data.name, value);
    return { ok: true, last4: value.slice(-4) };
  });

export const adminSecretDelete = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => nameSchema.parse(d))
  .handler(async ({ data }) => {
    await (await import("@/lib/adminSession.server")).requireAdminStepUp("access_manage");
    await requireAdminSession();
    if (!isAdminManagedSecret(data.name)) throw new Error("Secret nicht erlaubt.");
    await deleteStoredSecret(data.name);
    return { ok: true };
  });

export const adminSecretTest = createServerFn({ method: "POST" }).handler(async () => {
    await (await import("@/lib/adminSession.server")).requireAdminCapability("access_manage");
  await requireAdminSession();
  const value = await resolveSecret("GITHUB_TOKEN");
  if (!value) return { ok: false, message: "Kein Token hinterlegt." };
  const repo = await repositorySettings();
  const res = await fetch(`https://api.github.com/repos/${repo.owner}/${repo.repository}`, {
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${value}`,
      "User-Agent": "ravesave-admin",
    },
  });
  if (!res.ok) return { ok: false, message: `GitHub antwortet mit ${res.status}.` };
  return { ok: true, message: "Verbindung zum Repository steht." };
});
