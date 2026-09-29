import { z } from "zod";

const text = z.string().max(100000);
const key = z\n  .string()\n  .min(1)\n  .max(120)\n  .regex(/^[a-zA-Z0-9._-]+$/);
const nullableText = text.nullable().default(null);
const dose = z.object({
  route: text,
  threshold: text.optional(),
  light: text.optional(),
  common: text.optional(),
  strong: text.optional(),
  heavy: text.optional(),
  notes: text.optional(),
  onset: text.optional(),
  peak: text.optional(),
  total: text.optional(),
  afterglow: text.optional(),
  riskNotes: text.optional(),
});

export const substanceContentPatch = z.object({
  name: text.optional(),
  aliases: z.array(text).max(100).optional(),
  category: z
    .enum([
      "psychedelic",
      "stimulant",
      "cathinone",
      "depressant",
      "opioid",
      "dissociative",
      "cannabinoid",
      "empathogen",
      "benzodiazepine",
      "neuroleptic",
      "alcohol",
      "medication",
      "other",
    ])
    .optional(),
  shortDescription: text.optional(),
  mechanism: text.optional(),
  duration: text.optional(),
  onset: text.optional(),
  afterEffects: text.optional(),
  doses: z.array(dose).max(100).optional(),
  evidence: z\n    .array(z.object({ label: text, url: z.url().max(2000) }))\n    .max(100)\n    .optional(),
  warnings: z.array(text).max(100).optional(),
  __hidden: z.boolean().optional(),
  expert: z
    .object({
      halfLife: text.optional(),
      bioavailability: text.optional(),
      cyp: text.optional(),
      pharmacokinetics: text.optional(),
      notes: text.optional(),
      receptorAffinities: z
        .array(
          z.object({
            target: text,
            ki: text.optional(),
            ic50: text.optional(),
            action: text.optional(),
          }),
        )
        .max(100)
        .optional(),
    })
    .optional(),
});

export const snapshotSchemas = {
  feature_flags: z
    .object({
      key,
      page: key,
      label: text,
      description: nullableText,
      enabled: z.boolean(),
    })
    .refine(
      (row) => row.enabled || !/notfall|emergency|akut/i.test(`${row.key} ${row.page}`),
      "Notfall-/Akutpfade dürfen nicht deaktiviert werden.",
    ),
  ui_texts: z.object({ key, value: text, description: nullableText, category: nullableText }),
  site_content: z.object({ key, content: text }),
  substance_overrides: z.object({ slug: key, patch: substanceContentPatch }),
  posts: z.object({
    id: z.uuid(),
    slug: key,
    title: z.string().min(1).max(300),
    excerpt: nullableText,
    content: text,
    category: nullableText,
    published: z.boolean(),
    published_at: z.iso.datetime({ offset: true }).nullable().default(null),
    created_at: z.iso.datetime({ offset: true }).optional(),
  }),
};

export type SnapshotTable = keyof typeof snapshotSchemas;
export const snapshotTables = Object.keys(snapshotSchemas) as SnapshotTable[];
export type SnapshotTables = Partial<Record<SnapshotTable, Record<string, unknown>[]>>;

export const snapshotInput = z.object({
  app: z.literal("ravesafe"),
  kind: z.literal("content-snapshot"),
  version: z.literal(1),
  mode: z.enum(["merge", "replace"]).default("merge"),
  tables: z.record(z.string(), z.array(z.record(z.string(), z.unknown())).max(5000)),
});

export function cleanSnapshot(input: unknown) {
  if (JSON.stringify(input).length > 5_000_000) {
    throw new Error("Snapshot ist zu groß (max. 5 MB).");
  }
  const parsed = snapshotInput.parse(input);
  const tables: SnapshotTables = {};
  for (const table of snapshotTables) {
    if (!Object.hasOwn(parsed.tables, table)) continue;
    const rows = parsed.tables[table].map(
      (row) => snapshotSchemas[table].parse(row) as Record<string, unknown>,
    );
    const column = table === "posts" ? "id" : table === "substance_overrides" ? "slug" : "key";
    const ids = rows.map((row) => row[column]);
    if (new Set(ids).size !== ids.length) throw new Error(`Doppelte Schlüssel in ${table}.`);
    tables[table] = rows;
  }
  if (!Object.keys(tables).length) throw new Error("Keine unterstützten Tabellen enthalten.");
  return { mode: parsed.mode, tables };
}

export function snapshotDiff(
  before: SnapshotTables,
  incoming: SnapshotTables,
  mode: "merge" | "replace",
) {
  return Object.entries(incoming).map(([name, rows]) => {
    const table = name as SnapshotTable;
    const column = table === "posts" ? "id" : table === "substance_overrides" ? "slug" : "key";
    const old = new Map((before[table] ?? []).map((row) => [row[column], row]));
    const changes = (rows ?? []).flatMap((row) => {
      const previous = old.get(row[column]);
      const comparable = previous ? snapshotSchemas[table].parse(previous) : undefined;
      if (JSON.stringify(comparable) === JSON.stringify(row)) return [];
      return [{ key: String(row[column]), before: comparable ?? null, after: row }];
    });
    const nextIds = new Set((rows ?? []).map((row) => row[column]));
    const removed =
      mode === "replace"
        ? [...old.entries()]
            .filter(([id]) => !nextIds.has(id))
            .map(([id, row]) => ({ key: String(id), before: row, after: null }))
        : [];
    return {
      table,
      added: changes.filter((row) => !row.before).length,
      updated: changes.filter((row) => !!row.before).length,
      removed: removed.length,
      changes: [...changes, ...removed],
    };
  });
}
