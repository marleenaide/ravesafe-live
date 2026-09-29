import { beforeEach, expect, mock, test } from "bun:test";
import {
  adminRoleCan,
  normalizeAdminRole,
  type AdminCapability,
  type AdminRole,
} from "../../src/lib/adminRoles";

let sessionData: Record<string, unknown> = {};
let deviceGrant: { id: string; revoked: boolean; expires_at: string | null } | null = null;
let databaseTouches = 0;

const session = {
  get data() {
    return sessionData;
  },
  async clear() {
    sessionData = {};
  },
  async update(patch: Record<string, unknown>) {
    Object.assign(sessionData, patch);
  },
};

mock.module("@tanstack/react-start/server", () => ({
  useSession: async () => session,
  getRequestIP: () => "127.0.0.1",
  getRequestHeader: () => undefined,
}));

mock.module("@tanstack/react-start", () => ({
  createServerFn: () => {
    const builder = {
      inputValidator: () => builder,
      middleware: () => builder,
      handler: (handler: unknown) => handler,
    };
    return builder;
  },
  createMiddleware: () => ({
    server: () => ({}),
  }),
}));

function deviceQuery() {
  const query = {
    select: () => query,
    eq: () => query,
    maybeSingle: async () => ({ data: deviceGrant, error: null }),
  };
  return query;
}

mock.module("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from(table: string) {
      databaseTouches += 1;
      if (table === "admin_device_tokens") return deviceQuery();
      throw new Error(`UNEXPECTED_DATABASE_ACCESS:${table}`);
    },
    auth: {
      admin: {
        getUserById: async () => ({ data: { user: null }, error: null }),
      },
    },
  },
}));

process.env.ADMIN_SESSION_SECRET = "test-only-admin-session-secret-000000000000000000";

const auth = await import("../../src/lib/adminSession.server");
const admin = await import("../../src/lib/admin.functions");
const content = await import("../../src/lib/adminContent.functions");
const ai = await import("../../src/lib/adminAi.functions");
const device = await import("../../src/lib/adminDevice.functions");
const design = await import("../../src/lib/adminDesign.functions");
const secrets = await import("../../src/lib/adminSecrets.functions");

const roles: AdminRole[] = ["ceo", "tech", "editor", "viewer"];
const capabilities: AdminCapability[] = [
  "read",
  "content_write",
  "ops_apply",
  "access_manage",
  "release_manage",
];

beforeEach(() => {
  sessionData = { admin: true, role: "ceo", loginAt: Date.now() - 100 };
  deviceGrant = null;
  databaseTouches = 0;
});

test("missing and unknown roles always fail closed to viewer", () => {
  for (const value of [undefined, null, "", "admin", "CEO", "owner", {}, []]) {
    expect(normalizeAdminRole(value)).toBe("viewer");
    expect(adminRoleCan(value, "access_manage")).toBe(false);
    expect(adminRoleCan(value, "release_manage")).toBe(false);
  }
});

const expected: Record<AdminRole, AdminCapability[]> = {
  ceo: capabilities,
  tech: ["read", "ops_apply", "release_manage"],
  editor: ["read", "content_write"],
  viewer: ["read"],
};

for (const role of roles) {
  for (const capability of capabilities) {
    test(`${role} / ${capability} capability matrix`, async () => {
      sessionData.role = role;
      if (expected[role].includes(capability)) {
        await expect(auth.requireAdminCapability(capability)).resolves.toBeDefined();
      } else {
        await expect(auth.requireAdminCapability(capability)).rejects.toThrow("Berechtigungen");
      }
    });
  }
}

const directForbidden: Array<{
  label: string;
  role: AdminRole;
  call: () => Promise<unknown>;
}> = [
  {
    label: "viewer cannot write content",
    role: "viewer",
    call: () => content.adminUpsertText({ data: {} } as never),
  },
  {
    label: "editor cannot toggle technical flags",
    role: "editor",
    call: () => content.adminToggleFeatureFlag({ data: {} } as never),
  },
  {
    label: "editor cannot change AI operations",
    role: "editor",
    call: () => ai.adminUpdateAiSettings({ data: {} } as never),
  },
  {
    label: "tech cannot grant admin rights",
    role: "tech",
    call: () => content.adminSetAdminRole({ data: {} } as never),
  },
  {
    label: "tech cannot manage secrets",
    role: "tech",
    call: () => secrets.adminSecretSave({ data: {} } as never),
  },
  {
    label: "viewer cannot create a device grant",
    role: "viewer",
    call: () => device.adminCreateDeviceToken({ data: {} } as never),
  },
  {
    label: "editor cannot merge a release",
    role: "editor",
    call: () => design.designStudioMergePr({ data: {} } as never),
  },
];

for (const scenario of directForbidden) {
  test(scenario.label, async () => {
    sessionData.role = scenario.role;
    sessionData.stepUpAt = Date.now();
    await expect(scenario.call()).rejects.toThrow("Berechtigungen");
    expect(databaseTouches).toBe(0);
  });
}

test("step-up never elevates a viewer", async () => {
  sessionData.role = "viewer";
  sessionData.stepUpAt = Date.now();
  await expect(auth.requireAdminStepUp("access_manage")).rejects.toThrow("Berechtigungen");
});

for (const stepUpAt of [
  undefined,
  Number.NaN,
  Number.POSITIVE_INFINITY,
  Date.now() + 60_000,
  Date.now() - 5 * 60_000 - 1,
]) {
  test(`CEO rejects stale/invalid step-up: ${String(stepUpAt)}`, async () => {
    sessionData.stepUpAt = stepUpAt;
    await expect(auth.requireAdminStepUp("access_manage")).rejects.toThrow("Bestätigung");
  });
}

test("fresh CEO step-up permits access management", async () => {
  sessionData.stepUpAt = Date.now();
  await expect(auth.requireAdminStepUp("access_manage")).resolves.toBeDefined();
});

for (const loginAt of [
  undefined,
  Number.NaN,
  Number.POSITIVE_INFINITY,
  Date.now() + 60_000,
  Date.now() - 24 * 60 * 60 * 1000 - 1,
]) {
  test(`invalid login timestamp is not an admin session: ${String(loginAt)}`, async () => {
    sessionData.loginAt = loginAt;
    expect(await auth.isAdminRequest()).toBe(false);
    expect(await admin.adminWhoami()).toMatchObject({ isAdmin: false, role: "viewer" });
  });
}

for (const grant of [
  null,
  { id: "g", revoked: true, expires_at: new Date(Date.now() + 60_000).toISOString() },
  { id: "g", revoked: false, expires_at: new Date(0).toISOString() },
]) {
  test(`device session is rejected when grant is ${JSON.stringify(grant)}`, async () => {
    sessionData.deviceTokenId = "g";
    deviceGrant = grant;
    expect(await auth.isAdminRequest()).toBe(false);
  });
}

test("valid unrevoked device session remains authenticated", async () => {
  sessionData.role = "viewer";
  sessionData.deviceTokenId = "g";
  deviceGrant = {
    id: "g",
    revoked: false,
    expires_at: new Date(Date.now() + 60_000).toISOString(),
  };
  expect(await auth.isAdminRequest()).toBe(true);
  expect(await admin.adminWhoami()).toMatchObject({ isAdmin: true, role: "viewer" });
});
