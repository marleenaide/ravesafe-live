import { beforeEach, expect, mock, test } from "bun:test";
import type { AdminSession } from "../src/lib/adminSession.server";
process.env.ADMIN_SESSION_SECRET = crypto.randomUUID();
let data: AdminSession;
let grant: unknown;
let writes = 0;
const session = {
  get data() {
    return data;
  },
  clear: async () => {
    data = {};
  },
  update: async (p: AdminSession) => {
    Object.assign(data, p);
  },
};
mock.module("@tanstack/react-start/server", () => ({
  useSession: async () => session,
  getRequestIP: () => null,
  getRequestHeader: () => null,
}));
mock.module("@tanstack/react-start", () => ({
  createServerFn: () => ({
    inputValidator() {
      return this;
    },
    handler(fn: (args: unknown) => unknown) {
      return () => fn({ data: {} });
    },
  }),
}));
mock.module("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from(table: string) {
      if (table !== "admin_device_tokens") {
        writes++;
        throw new Error("Reached database");
      }
      return {
        select() {
          return this;
        },
        eq() {
          return this;
        },
        maybeSingle: async () => ({ data: grant }),
      };
    },
  },
}));
const admin = await import("../src/lib/admin.functions");
const content = await import("../src/lib/adminContent.functions");
const devices = await import("../src/lib/adminDevice.functions");
const recovery = await import("../src/lib/adminRecovery.functions");
const keys = await import("../src/lib/adminPasskey.functions");
const design = await import("../src/lib/adminDesign.functions");
const training = await import("../src/lib/aiTraining.functions");
const auth = await import("../src/lib/adminSession.server");
beforeEach(() => {
  data = { admin: true, loginAt: Date.now() - 400000 };
  writes = 0;
  grant = null;
});
const access = [
  content.adminSetAdminRole,
  content.adminDeleteAuthUser,
  content.adminSetUserBan,
  content.adminPurgeAnalytics,
  devices.adminCreateDeviceToken,
  devices.adminRotateReleaseLink,
  keys.adminPasskeyDelete,
  keys.adminPasskeyRegisterOptions,
  recovery.adminCreateRecoveryCodes,
  admin.adminSetAccessKey,
];
const ops = [
  content.adminToggleFeatureFlag,
  training.trainingRun,
  content.adminImportSnapshot,
  design.designStudioPush,
  design.designStudioMergePr,
  design.designStudioDiscard,
];
const edits = [
  admin.adminUpsertPost,
  admin.adminDeleteSubmission,
  content.adminUpsertText,
  content.adminUpsertInteractionOverride,
  content.adminUpsertSubstanceOverride,
];
async function deny(fns: unknown[], pattern: RegExp) {
  for (const fn of fns) await expect((fn as () => Promise<unknown>)()).rejects.toThrow(pattern);
  expect(writes).toBe(0);
}
for (const role of [undefined, "unknown", "viewer", "editor", "tech", "ceo"] as const)
  test("direct handlers: " + role, async () => {
    data.role = role as AdminSession["role"];
    if (role === undefined || role === "unknown")
      expect((await admin.adminWhoami()).role).toBe("viewer");
    if (role !== "ceo") await deny(access, /Berechtigung/);
    if (role !== "ceo" && role !== "tech") await deny(ops, /Berechtigung/);
    if (role !== "ceo" && role !== "editor") await deny(edits, /Berechtigung/);
    if (role === "ceo") await deny(access, /bestätigen/);
    if (role === "editor" || role === "ceo")
      await expect(content.adminUpsertText({ data: {} as never })).rejects.toThrow(
        "Reached database",
      );
    if (role === "tech") await auth.requireAdminCapability("ops_apply");
  });
test("step-up expires, never transfers to another login", async () => {
  data.role = "ceo";
  data.verifiedAt = Date.now() - 300001;
  await deny(access, /bestätigen/);
  data.verifiedAt = Date.now();
  await auth.requireAdminStepUp("access_manage");
  await auth.beginAdminSession("ceo");
  await deny(access, /bestätigen/);
});
test("whoami and direct calls reject invalid sessions and grants", async () => {
  for (const item of [
    null,
    { revoked: true, expires_at: null },
    { revoked: false, expires_at: "invalid" },
    { revoked: false, expires_at: new Date(0).toISOString() },
    { revoked: false, expires_at: null, role: "viewer" },
  ]) {
    grant = item;
    const login = () => ({
      admin: true,
      role: "ceo" as const,
      loginAt: Date.now(),
      deviceTokenId: "device",
    });
    data = login();
    expect((await admin.adminWhoami()).isAdmin).toBe(false);
    data = login();
    await deny([admin.adminListPosts], /angemeldet/);
  }
  for (const loginAt of [undefined, Date.now() - 86400000, Date.now() + 60000]) {
    data = { admin: true, loginAt, role: "ceo" };
    expect((await admin.adminWhoami()).isAdmin).toBe(false);
  }
});
