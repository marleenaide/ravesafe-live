import { expect, test } from "bun:test";
import { cleanSnapshot, snapshotDiff } from "../../src/lib/adminSnapshot";

const snapshot = (tables: unknown, mode = "merge") => ({
  app: "ravesafe",
  kind: "content-snapshot",
  version: 1,
  mode,
  tables,
});

test("unknown tables and columns are discarded", () => {
  const clean = cleanSnapshot(
    snapshot({
      site_content: [{ key: "about", content: "Safe", secret: "discard" }],
      admin_secrets: [],
    }),
  );
  expect(clean.tables).toEqual({ site_content: [{ key: "about", content: "Safe" }] });
});

test("invalid rows cannot reach the database", () => {
  expect(() =>
    cleanSnapshot(snapshot({ site_content: [{ key: "about", content: 42 }] })),
  ).toThrow();
});

test("duplicate keys are rejected", () => {
  expect(() =>
    cleanSnapshot(
      snapshot({
        site_content: [
          { key: "about", content: "A" },
          { key: "about", content: "B" },
        ],
      }),
    ),
  ).toThrow("Doppelte");
});

test("replace removes only rows in explicitly supplied tables", () => {
  const clean = cleanSnapshot(snapshot({ site_content: [] }, "replace"));
  const diff = snapshotDiff(
    { site_content: [{ key: "about", content: "Old" }] },
    clean.tables,
    clean.mode,
  );
  expect(diff[0].removed).toBe(1);
  expect(clean.tables.posts).toBeUndefined();
});

test("snapshot import cannot disable emergency feature flags", () => {
  expect(() =>
    cleanSnapshot(
      snapshot({
        feature_flags: [{ key: "notfall", page: "notfall", label: "Emergency", enabled: false }],
      }),
    ),
  ).toThrow();
});
