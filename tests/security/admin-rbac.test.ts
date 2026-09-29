import { beforeEach, expect, mock, test } from "bun:test";
import {
  adminRoleCan,
  normalizeAdminRole,
  type AdminCapability,
  type AdminRole,
} from "../../src/lib/adminRoles";

let sessionData: Record<string, unknown> = {};
const session = {
  get data() {
    return sessionData;
  },
  clear: async () => {
    sessionData = {};
  },
  update: async (patch: Record<string, unknown>) => {
    Object.assign(sessionData, patch);
  },
};

mock.module("@tanstack/react-start/server", () => ({
  useSession: async () => session,
}));

process.env.ADMIN_SESSION_SECRET = "test-only-session-secret-that-is-never-production";
const auth = await import("../../src/lib/adminSession.server");

const matrix: Record<AdminRole, AdminCapability[]> = {
  ceo: ["read", "content_write", "ops_apply", "access_manage", "release_manage"],
  tech: ["read", "ops_apply", "release_manage"],
  editor: ["read", "content_write"],
  viewer: ["read"],
};

beforeEach(() => {
  sessionData = { admin: true, role: "ceo", loginAt: Date.now() - 10, stepUpAt: Date.now() - 10 };
});

test("unknown or missing roles always fail closed to viewer", () => {
  for (const value of [undefined, null, "", "admin", "CEO", {}, "toString"]) {
    expect(normalizeAdminRole(value)).toBe("viewer");
    expect(adminRoleCan(value as AdminRole, "access_manage")).toBe(false);
  }
});

for (const role of Object.keys(matrix) as AdminRole[]) {
  for (const capability of [
    "read",
    "content_write",
    "ops_apply",
    "access_manage",
    "release_manage",
  ] as AdminCapability[]) {
    test(`${role}: ${capability}`, async () => {
      sessionData.role = role;
      if (matrix[role].includes(capability)) {
        await expect(auth.requireAdminCapability(capability)).resolves.toBeDefined();
      } else {
        await expect(auth.requireAdminCapability(capability)).rejects.toThrow("Berechtigungen");
      }
    });
  }
}

test("viewer cannot gain access-management rights through fresh step-up", async () => {
  sessionData.role = "viewer";
  sessionData.stepUpAt = Date.now();
  await expect(auth.requireAdminStepUp("access_manage")).rejects.toThrow("Berechtigungen");
});

test("CEO still needs a fresh step-up for high-risk access actions", async () => {
  sessionData.role = "ceo";
  sessionData.stepUpAt = undefined;
  await expect(auth.requireAdminStepUp("access_manage")).rejects.toThrow("Bestätigung");
  sessionData.stepUpAt = Date.now() - 5 * 60 * 1000 - 1;
  await expect(auth.requireAdminStepUp("access_manage")).rejects.toThrow("Bestätigung");
});

test("missing, future or expired login timestamps invalidate the session", async () => {
  for (const loginAt of [
    undefined,
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Date.now() + 60_000,
    Date.now() - 86_400_001,
  ]) {
    sessionData = { admin: true, role: "ceo", loginAt };
    expect(await auth.isAdminRequest()).toBe(false);
  }
});
