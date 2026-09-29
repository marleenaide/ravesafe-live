import { beforeEach, expect, mock, test } from "bun:test";
import { adminRoleCan, normalizeAdminRole, type AdminRole } from "../../src/lib/adminRoles";

let sessionData: Record<string, unknown> = {};
let databaseWrites = 0;
const session = {
  get data() { return sessionData; },
  clear: async () => { sessionData = {}; },
  update: async (patch: Record<string, unknown>) => Object.assign(sessionData, patch),
};

mock.module("@tanstack/react-start/server", () => ({
  useSession: async () => session,
  getRequestIP: () => "127.0.0.1",
  getRequestHeader: () => undefined,
}));
mock.module("@tanstack/react-start", () => ({
  createServerFn: () => {
    const chain = {
      inputValidator: () => chain,
      middleware: () => chain,
      handler: (handler: unknown) => handler,
    };
    return chain;
  },
  createMiddleware: () => ({ server: () => ({}) }),
}));
mock.module("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: () => {
      databaseWrites += 1;
      throw new Error("DATABASE_TOUCHED");
    },
  },
}));

process.env.ADMIN_SESSION_SECRET = "test-only-admin-session-secret-32chars";

const auth = await import("../../src/lib/adminSession.server");
const content = await import("../../src/lib/adminContent.functions");

beforeEach(() => {
  sessionData = { admin: true, loginAt: Date.now(), role: "ceo" };
  databaseWrites = 0;
});

test("missing and unknown roles fail closed", () => {
  for (const role of [undefined, null, "", "admin", "CEO", "owner"]) {
    expect(normalizeAdminRole(role)).toBe("viewer");
    expect(adminRoleCan(role as AdminRole, "access_manage")).toBe(false);
  }
});

test("role capability matrix is least privilege", () => {
  expect(adminRoleCan("viewer", "content_write")).toBe(false);
  expect(adminRoleCan("editor", "content_write")).toBe(true);
  expect(adminRoleCan("editor", "ops_apply")).toBe(false);
  expect(adminRoleCan("tech", "ops_apply")).toBe(true);
  expect(adminRoleCan("tech", "access_manage")).toBe(false);
  expect(adminRoleCan("ceo", "access_manage")).toBe(true);
});

test("session without loginAt is rejected", async () => {
  sessionData = { admin: true, role: "ceo" };
  expect(await auth.isAdminRequest()).toBe(false);
});

test("viewer cannot directly invoke content mutation", async () => {
  sessionData.role = "viewer";
  await expect(content.adminUpsertText({ data: { key: "test", value: "blocked" } } as never))
    .rejects.toThrow("Berechtigungen");
  expect(databaseWrites).toBe(0);
});

test("tech cannot directly invoke user deletion", async () => {
  sessionData.role = "tech";
  sessionData.stepUpAt = Date.now();
  await expect(content.adminDeleteAuthUser({ data: { userId: "00000000-0000-4000-8000-000000000001" } } as never))
    .rejects.toThrow("Berechtigungen");
  expect(databaseWrites).toBe(0);
});

test("CEO needs fresh step-up for destructive access management", async () => {
  await expect(content.adminDeleteAuthUser({ data: { userId: "00000000-0000-4000-8000-000000000001" } } as never))
    .rejects.toThrow("Bestätigung");
  expect(databaseWrites).toBe(0);
});
