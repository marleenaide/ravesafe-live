#!/usr/bin/env node

import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

const migrationsDir = path.resolve("supabase/migrations");
const migrationFiles = (await readdir(migrationsDir))
  .filter((name) => name.endsWith(".sql"))
  .sort();

const migrations = [];
for (const file of migrationFiles) {
  const sql = await readFile(path.join(migrationsDir, file), "utf8");
  migrations.push({ file, sql });
}

const corpus = migrations.map(({ sql }) => sql).join("\n");
const failures = [];
const warnings = [];

const fail = (message) => failures.push(message);
const warn = (message) => warnings.push(message);

const legacyAuthRoleRemediations = new Map([
  [
    "20260822120000_release_schema_consolidated.sql",
    /drop\s+policy\s+if\s+exists\s+"Substances writable by authenticated"\s+on\s+public\.substances/i,
  ],
]);

for (let fileIndex = 0; fileIndex < migrations.length; fileIndex++) {
  const { file, sql } = migrations[fileIndex];
  if (!/\bauth\s*\.\s*role\s*\(/i.test(sql)) continue;

  const remediation = legacyAuthRoleRemediations.get(file);
  const laterSql = migrations
    .slice(fileIndex + 1)
    .map(({ sql: later }) => later)
    .join("\n");

  if (!remediation || !remediation.test(laterSql)) {
    fail(
      file +
        ": auth.role() found without an explicit approved later remediation. Use role targets/auth.uid()/auth.jwt() instead.",
    );
  } else {
    warn(
      file +
        ": legacy auth.role() is retained only because a later hardening migration removes it.",
    );
  }
}

const createdTables = new Map();
for (const { file, sql } of migrations) {
  for (const match of sql.matchAll(
    /create\s+table\s+(?:if\s+not\s+exists\s+)?public\.([a-zA-Z0-9_]+)/gi,
  )) {
    if (!createdTables.has(match[1])) createdTables.set(match[1], file);
  }
}

for (const [table, file] of createdTables) {
  const escaped = table.replace(/[.*+?^$()|[\]\\]/g, "\\$&");
  const rls = new RegExp(
    "alter\\s+table\\s+(?:if\\s+exists\\s+)?public\\." +
      escaped +
      "\\s+enable\\s+row\\s+level\\s+security",
    "i",
  );
  if (!rls.test(corpus)) {
    fail(file + ": public." + table + " is created without ENABLE ROW LEVEL SECURITY.");
  }
}

const definerFunctions = [];
for (let fileIndex = 0; fileIndex < migrations.length; fileIndex++) {
  const { file, sql } = migrations[fileIndex];
  const functionRe =
    /create\s+(?:or\s+replace\s+)?function\s+public\.([a-zA-Z0-9_]+)\s*\([^)]*\)[\s\S]*?\bas\s+\$\$[\s\S]*?\$\$\s*;/gi;

  for (const match of sql.matchAll(functionRe)) {
    const definition = match[0];
    if (!/\bsecurity\s+definer\b/i.test(definition)) continue;

    const name = match[1];
    definerFunctions.push({ name, file, fileIndex });

    if (!/\bset\s+search_path\s*=\s*[a-zA-Z0-9_", ]+/i.test(definition)) {
      fail(file + ": SECURITY DEFINER function public." + name + " has no fixed search_path.");
    }
  }
}

for (const fn of definerFunctions) {
  const laterSql = migrations
    .slice(fn.fileIndex)
    .map(({ sql }) => sql)
    .join("\n");
  const escaped = fn.name.replace(/[.*+?^$()|[\]\\]/g, "\\$&");
  const revoke = new RegExp(
    "revoke\\s+(?:all|execute)[\\s\\S]{0,160}?on\\s+function\\s+public\\." + escaped + "\\s*\\(",
    "i",
  );
  if (!revoke.test(laterSql)) {
    fail(
      fn.file +
        ": SECURITY DEFINER function public." +
        fn.name +
        " has no explicit later EXECUTE revoke.",
    );
  }
}

if (
  !/alter\s+default\s+privileges[\s\S]{0,220}?revoke\s+execute\s+on\s+functions\s+from\s+public/i.test(
    corpus,
  )
) {
  warn(
    "Default EXECUTE for future public functions is not revoked from PUBLIC. Existing SECURITY DEFINER functions are audited individually.",
  );
}

for (const message of warnings) console.warn("::warning::Supabase audit: " + message);

const summary = {
  check: "supabase-security",
  ok: failures.length === 0,
  migrations: migrationFiles.length,
  tables: createdTables.size,
  securityDefinerFunctions: definerFunctions.length,
  failures,
  warnings,
};

if (failures.length) {
  for (const message of failures) console.error("::error::Supabase audit: " + message);
  console.error(JSON.stringify(summary));
  process.exit(1);
}

console.log(JSON.stringify(summary));
