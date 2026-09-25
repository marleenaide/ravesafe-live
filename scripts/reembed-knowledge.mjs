#!/usr/bin/env node
/**
 * Re-embeds rows in public.ai_knowledge with the Google Gemini embedding
 * model used by the app (gemini-embedding-2, 3072 dims), e.g. after a model
 * change or a move to a new Supabase project. The stored tag
 * (model_version / checksum prefix) is "google/gemini-embedding-2" — the same
 * vectors the former gateway produced, so existing rows stay valid.
 * Free tier: ~1000 embedding requests per day and model.
 *
 * Usage:
 *   SUPABASE_URL=https://<ref>.supabase.co \
 *   SUPABASE_SERVICE_ROLE_KEY=... \
 *   GEMINI_API_KEY=... \
 *   node scripts/reembed-knowledge.mjs [--dry-run] [--only-stale] [--batch=20]
 *
 *   --dry-run     only count rows, do not call the API or write anything
 *   --only-stale  skip rows whose model_version already equals the current model
 *   --batch=N     texts per Gemini batch request (1-100, default 20)
 *   --delay=MS    pause between batches (e.g. 15000 on the free tier, whose
 *                 per-minute embedding quota is small), default 0
 *
 * Checksums are recomputed exactly like src/lib/aiTraining.server.ts
 * (sha256("<model>|<content>")) so the admin training view shows the rows as
 * up to date afterwards. Only embedding, checksum, model_version and
 * updated_at are written.
 */
import { createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const MODEL = "google/gemini-embedding-2"; // keep in sync with KNOWLEDGE_MODEL (tag)
const API_MODEL = "gemini-embedding-2"; // keep in sync with KNOWLEDGE_API_MODEL
const DIMENSIONS = 3072; // ai_knowledge.embedding vector(3072)
const API = "https://generativelanguage.googleapis.com/v1beta";

const args = new Set(process.argv.slice(2));
const dryRun = args.has("--dry-run");
const onlyStale = args.has("--only-stale");
const batchArg = process.argv.find((a) => a.startsWith("--batch="));
const BATCH = Math.min(100, Math.max(1, Number(batchArg?.split("=")[1]) || 20));
const delayArg = process.argv.find((a) => a.startsWith("--delay="));
const DELAY_MS = Math.max(0, Number(delayArg?.split("=")[1]) || 0);

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const GEMINI_KEY = process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY;

const missing = [
  !SUPABASE_URL && "SUPABASE_URL",
  !SERVICE_KEY && "SUPABASE_SERVICE_ROLE_KEY",
  !GEMINI_KEY && !dryRun && "GEMINI_API_KEY",
].filter(Boolean);
if (missing.length) {
  console.error(`Missing environment variable(s): ${missing.join(", ")}`);
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const sha256 = (text) => createHash("sha256").update(text).digest("hex");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function embedBatch(texts, attempt = 1) {
  const res = await fetch(`${API}/models/${API_MODEL}:batchEmbedContents`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": GEMINI_KEY },
    body: JSON.stringify({
      requests: texts.map((text) => ({
        model: `models/${API_MODEL}`,
        content: { parts: [{ text }] },
        taskType: "RETRIEVAL_DOCUMENT",
        outputDimensionality: DIMENSIONS,
      })),
    }),
  });
  if (res.status === 429 || res.status >= 500) {
    const body = await res.text().catch(() => "");
    if (attempt > 8 || /PerDay/i.test(body)) {
      throw new Error(`Gemini API ${res.status} after ${attempt} attempts: ${body.slice(0, 1500)}`);
    }
    const wait = Math.min(65_000, 2 ** attempt * 2000);
    console.warn(`  Gemini API ${res.status}, retrying in ${wait / 1000}s ...`);
    await sleep(wait);
    return embedBatch(texts, attempt + 1);
  }
  if (!res.ok) {
    throw new Error(`Gemini API ${res.status}: ${(await res.text()).slice(0, 500)}`);
  }
  const json = await res.json();
  const vectors = (json.embeddings ?? []).map((e) => e.values);
  if (vectors.length !== texts.length || vectors.some((v) => v?.length !== DIMENSIONS)) {
    throw new Error("Incomplete embedding response");
  }
  return vectors;
}

async function loadRows() {
  const rows = [];
  const page = 1000;
  for (let from = 0; ; from += page) {
    let q = supabase
      .from("ai_knowledge")
      .select("id, content, model_version")
      .order("id")
      .range(from, from + page - 1);
    if (onlyStale) q = q.neq("model_version", MODEL);
    const { data, error } = await q;
    if (error) throw new Error(`Loading ai_knowledge failed: ${error.message}`);
    rows.push(...(data ?? []));
    if ((data?.length ?? 0) < page) break;
  }
  return rows;
}

const rows = await loadRows();
console.log(
  `${rows.length} row(s) to re-embed with ${API_MODEL} (${DIMENSIONS} dims)${onlyStale ? " [only stale]" : ""}.`,
);
if (dryRun || rows.length === 0) process.exit(0);

let done = 0;
for (let i = 0; i < rows.length; i += BATCH) {
  const slice = rows.slice(i, i + BATCH);
  const vectors = await embedBatch(slice.map((r) => r.content));
  const now = new Date().toISOString();
  // Updates parallel (max. 5 gleichzeitig) — ein Update mit 3072-dim Vektor
  // dauert je nach Index gut eine Sekunde.
  const update = async (j) => {
    const row = slice[j];
    const { error } = await supabase
      .from("ai_knowledge")
      .update({
        embedding: JSON.stringify(vectors[j]),
        checksum: sha256(`${MODEL}|${row.content}`),
        model_version: MODEL,
        updated_at: now,
      })
      .eq("id", row.id);
    if (error) throw new Error(`Update ${row.id} failed: ${error.message}`);
  };
  for (let j = 0; j < slice.length; j += 5) {
    await Promise.all(slice.slice(j, j + 5).map((_, k) => update(j + k)));
  }
  done += slice.length;
  console.log(`  ${done}/${rows.length}`);
  if (DELAY_MS && i + BATCH < rows.length) await sleep(DELAY_MS);
}
console.log("Done.");
