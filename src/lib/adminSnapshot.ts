import { z } from "zod";

const shortText = z.string().max(4_000);
const longText = z.string().max(100_000);
const key = z
  .string()
  .min(1)
  .max(120)
  .regex(/^[a-zA-Z0-9._-]+$/);
const slug = z
  .string()
  .min(1)
  .max(120)
  .regex(/^[a-zA-Z0-9._-]+$/);

const doseRange = z
  .object({
    route: z.string().min(1).max(120),
    threshold: shortText.optional(),
    light: shortText.optional(),
    common: shortText.optional(),
    strong: shortText.optional(),
    heavy: shortText.optional(),
    notes: shortText.optional(),
    onset: shortText.optional(),
    peak: shortText.optional(),
    total: shortText.optional(),
    afterglow: shortText.optional(),
    riskNotes: shortText.optional(),
  })
  .strip();

const expertData = z
  .object({
    halfLife: shortText.optional(),
    bioavailability: shortText.optional(),
    cyp: shortText.optional(),
    pharmacokinetics: shortText.optional(),
    notes: longText.optional(),
    receptorAffinities: z
      .array(
        z
          .object({
            target: shortText,
            ki: shortText.optional(),
            ic50: shortText.optional(),
            action: shortText.optional(),
          })
          .strip(),
      )
      .max(100)
      .optional(),
  })
  .strip();

export const substanceOverridePatchSchema = z
  .object({
    name: shortText.optional(),
    aliases: z.array(shortText).max(100).optional(),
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
    shortDescription: longText.optional(),
    mechanism: longText.optional(),
    duration: shortText.optional(),
    onset: shortText.optional(),
    doses: z.array(doseRange).max(100).optional(),
    evidence: z
      .array(z.object({ label: shortText, url: z.string().url().max(2_000) }).strip())
      .max(100)
      .optional(),
    warnings: z.array(shortText).max(100).optional(),
    afterEffects: longText.optional(),
    expert: expertData.optional(),
    __hidden: z.boolean().optional(),
  })
  .strip();

const featureFlagRow = z
  .object({
    key,
    page: z.string().min(1).max(80),
    label: z.string().min(1).max(120),
    description: z.string().max(500).nullable().optional().default(null),
    enabled: z.boolean(),
  })
  .strip()
  .superRefine((row, ctx) => {
    if (!row.enabled && /notfall|akut|emergency/i.test(`${row.key} ${row.page}`)) {
      ctx.addIssue({
        code: "custom",
        message: "Notfall-/Akutpfade dürfen durch einen Snapshot nicht deaktiviert werden.",
      });
    }
  });

const uiTextRow = z
  .object({
    key,
    value: longText,
    description: z.string().max(500).nullable().optional().default(null),
    category: z.string().max(120).nullable().optional().default(null),
  })
  .strip();

const siteContentRow = z.object({ key, content: longText }).strip();
const substanceRow = z.object({ slug, patch: substanceOverridePatchSchema }).strip();

const postRow = z
  .object({
    id: z.string().uuid(),
    slug: z
      .string()
      .min(1)
      .max(120)
      .regex(/^[a-z0-9-]+$/),
    title: z.string().min(1).max(300),
    excerpt: z.string().max(500).nullable().optional().default(null),
    content: longText,
    category: z.string().max(80).nullable().optional().default(null),
    published: z.boolean(),
    published_at: z.string().datetime({ offset: true }).nullable().optional().default(null),
  })
  .strip();

export const snapshotSchemas = {
  feature_flags: featureFlagRow,
  ui_texts: uiTextRow,
  site_content: siteContentRow,
  substance_overrides: substanceRow,
  posts: postRow,
} as const;

export type SnapshotTable = keyof typeof snapshotSchemas;
export type SnapshotTables = Partial<Record<SnapshotTable, Array<Record<string, unknown>>>>;
export const snapshotTables = Object.keys(snapshotSchemas) as SnapshotTable[];

const snapshotInput = z
  .object({
    app: z.literal("ravesafe"),
    kind: z.literal("content-snapshot"),
    version: z.literal(1),
    mode: z.enum(["merge", "replace"]).default("merge"),
    tables: z.record(z.string(), z.array(z.record(z.string(), z.unknown())).max(5_000)),
  })
  .strip();

const primaryKey: Record<SnapshotTable, string> = {
  feature_flags: "key",
  ui_texts: "key",
  site_content: "key",
  substance_overrides: "slug",
  posts: "id",
};

function parseTable(table: SnapshotTable, rows: unknown[]): Array<Record<string, unknown>> {
  const parsed = rows.map((row) => snapshotSchemas[table].parse(row) as Record<string, unknown>);
  const ids = parsed.map((row) => row[primaryKey[table]]);
  if (new Set(ids).size !== ids.length) throw new Error(`Doppelte Schlüssel in ${table}.`);
  return parsed;
}

export function cleanSnapshot(input: unknown) {
  let encoded = "";
  try {
    encoded = JSON.stringify(input);
  } catch {
    throw new Error("Snapshot ist kein gültiges JSON-Objekt.");
  }
  if (encoded.length > 5_000_000) throw new Error("Snapshot ist zu groß (max. 5 MB).");

  const parsed = snapshotInput.parse(input);
  const tables: SnapshotTables = {};
  for (const table of snapshotTables) {
    const rows = parsed.tables[table];
    if (rows) tables[table] = parseTable(table, rows);
  }
  if (Object.keys(tables).length === 0) {
    throw new Error("Snapshot enthält keine unterstützten Tabellen.");
  }
  return { mode: parsed.mode, tables };
}

export function cleanDatabaseSnapshot(input: unknown): SnapshotTables {
  if (!input || typeof input !== "object") throw new Error("Backup konnte nicht validiert werden.");
  const record = input as Record<string, unknown>;
  const tables: SnapshotTables = {};
  for (const table of snapshotTables) {
    const rows = record[table];
    if (!Array.isArray(rows)) throw new Error(`Backup-Tabelle ${table} fehlt.`);
    tables[table] = parseTable(table, rows);
  }
  return tables;
}

export function snapshotDiff(
  before: SnapshotTables,
  incoming: SnapshotTables,
  mode: "merge" | "replace",
) {
  return Object.entries(incoming).map(([name, incomingRows]) => {
    const table = name as SnapshotTable;
    const keyName = primaryKey[table];
    const oldRows = before[table] ?? [];
    const old = new Map(oldRows.map((row) => [row[keyName], row]));
    const nextIds = new Set((incomingRows ?? []).map((row) => row[keyName]));
    const changes: Array<{
      key: string;
      before: Record<string, unknown> | null;
      after: Record<string, unknown> | null;
    }> = [];

    for (const row of incomingRows ?? []) {
      const previous = old.get(row[keyName]) ?? null;
      if (JSON.stringify(previous) !== JSON.stringify(row)) {
        changes.push({ key: String(row[keyName]), before: previous, after: row });
      }
    }
    if (mode === "replace") {
      for (const [id, row] of old) {
        if (!nextIds.has(id)) changes.push({ key: String(id), before: row, after: null });
      }
    }

    const added = changes.filter((row) => row.before === null && row.after !== null).length;
    const removed = changes.filter((row) => row.before !== null && row.after === null).length;
    const updated = changes.length - added - removed;
    return {
      table,
      added,
      updated,
      removed,
      totalChanges: changes.length,
      changesJson: JSON.stringify(changes.slice(0, 200), null, 2),
      truncated: changes.length > 200,
    };
  });
}
