import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

const db = new PGlite();
const sql = (name) => readFileSync("supabase/migrations/" + name + ".sql", "utf8");
await db.exec(
  "create role anon;create role authenticated;create role service_role;create table admin_device_tokens(id uuid);" +
    sql("20261212090000_admin_device_role"),
);
for (const name of [
  "20260521171454_01b34289-bfde-410d-b2fa-dbf3295221ec",
  "20260521174157_8c2d7e37-b60d-4abe-8737-b80f01d77fb3",
  "20260524181148_6fa7646f-d2b5-4aec-bf7f-a3d51fdafb73",
  "20260524183449_36e1d06e-59f0-48e5-8b66-bac5f4155d52",
]) {
  for (const [table] of sql(name).matchAll(
    /create table public\.(?:posts|site_content|ui_texts|feature_flags|substance_overrides)\s*\([^;]+;/gi,
  ))
    await db.exec(table.replace(/references auth.users\(id\) on delete set null/gi, ""));
}
await db.exec(sql("20261212091000_content_snapshot"));
await db.exec("insert into ui_texts(key,value) values ('old','hello')");
const review = async (tables, replace = true) =>
  (
    await db.query("select admin_snapshot_review('owner',$1,$2) r", [
      JSON.stringify(tables),
      replace,
    ])
  ).rows[0].r;
const apply = (id, owner = "owner") => db.query("select admin_snapshot_apply($1,$2)", [owner, id]);
const read = async () => (await db.query("select admin_content_snapshot() s")).rows[0].s;
const rows = { ui_texts: [{ key: "new", value: "test" }] };
const original = await read();
const failed = await review({ ...rows, posts: [{ id: crypto.randomUUID(), title: "test" }] });
await assert.rejects(apply(failed.plan), /null value/);
assert.deepEqual(await read(), original);
await assert.rejects(review({ ui_texts: [] }));
await assert.rejects(review({ ui_texts: [...rows.ui_texts, ...rows.ui_texts] }));
const plan = await review(rows);
assert.deepEqual(plan.changes.ui_texts, { added: 1, updated: 0, removed: 1 });
assert.deepEqual(await read(), original);
await assert.rejects(apply(plan.plan, "other"));
await apply(plan.plan);
assert.equal((await read()).ui_texts[0].key, "new");
await assert.rejects(apply(plan.plan));
const stale = await review(rows);
await db.exec("update ui_texts set value='concurrent'");
await assert.rejects(apply(stale.plan), /Stale/);
const merge = await review(original, false).catch(() => null);
assert.equal(merge, null);
await apply((await review({ ui_texts: original.ui_texts }, false)).plan);
assert.equal((await read()).ui_texts.length, 2);
await db.exec("set role anon");
await assert.rejects(read(), /permission denied/);
await db.close();
console.log("PASS snapshot: preview, validation, rollback, replay, owner, stale, merge, grants");
