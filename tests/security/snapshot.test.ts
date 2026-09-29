import { expect, test } from "bun:test";
import { cleanSnapshot, snapshotDiff } from "../../src/lib/adminSnapshot";

function snapshot(tables: Record<string, unknown[]>, mode: "merge" | "replace" = "merge") {
  return {
    app: "ravesafe",
    kind: "content-snapshot",
    version: 1,
    mode,
    tables,
  };
}

test("unknown tables and fields are discarded", () => {
  const clean = cleanSnapshot(
    snapshot({
      site_content: [{ key: "about", content: "Safe", secret: "discard" }],
      admin_secrets: [{ name: "nope", value: "secret" }],
    }),
  );
  expect(clean.tables).toEqual({
    site_content: [{ key: "about", content: "Safe" }],
  });
});

test("invalid rows and duplicate primary keys are rejected", () => {
  expect(() =>
    cleanSnapshot(snapshot({ site_content: [{ key: "about", content: 42 }] })),
  ).toThrow();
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

test("replace distinguishes an explicit empty table from an absent table", () => {
  const clean = cleanSnapshot(snapshot({ site_content: [] }, "replace"));
  const diff = snapshotDiff(
    {
      site_content: [{ key: "about", content: "Old" }],
      posts: [
        {
          id: "00000000-0000-4000-8000-000000000001",
          slug: "keep",
          title: "Keep",
          excerpt: null,
          content: "Body",
          category: null,
          published: false,
          published_at: null,
        },
      ],
    },
    clean.tables,
    clean.mode,
  );
  expect(diff[0]?.removed).toBe(1);
  expect(clean.tables.posts).toBeUndefined();
});

test("snapshot cannot disable the emergency path", () => {
  expect(() =>
    cleanSnapshot(
      snapshot({
        feature_flags: [
          {
            key: "notfall",
            page: "notfall",
            label: "Notfall",
            enabled: false,
          },
        ],
      }),
    ),
  ).toThrow("Notfall");
});

test("substance override rejects arbitrary patch keys", () => {
  const clean = cleanSnapshot(
    snapshot({
      substance_overrides: [
        {
          slug: "ketamine",
          patch: {
            name: "Ketamin",
            serverCommand: "discard-me",
            __hidden: false,
          },
        },
      ],
    }),
  );
  expect(clean.tables.substance_overrides?.[0]).toEqual({
    slug: "ketamine",
    patch: { name: "Ketamin", __hidden: false },
  });
});
