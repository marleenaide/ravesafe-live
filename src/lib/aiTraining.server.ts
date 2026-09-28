/**
 * Marleen-Training (server-only, rein lesend für die App-Daten).
 *
 * Baut aus den vorhandenen RaveSafe-Inhalten (Substanzdatenbank, Infotexte,
 * UI-Texte, Erfahrungsberichte) einen Wissensindex mit Embeddings.
 * Es werden AUSSCHLIESSLICH Zeilen in `public.ai_knowledge` geschrieben —
 * keine produktiven Inhalte, Texte, Flags oder Einstellungen verändert.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { SUBSTANCES, CATEGORY_LABEL } from "@/lib/substances";
import { evaluatePair, RISK_GRADE_META, BASIS_LABEL, EVIDENCE_META } from "@/lib/mixEngine";
import { GENERAL_AFTERCARE, getAftercare } from "@/lib/aftercare";
import { REAGENT_DATA, REAGENT_LABEL, REAGENT_INTRO } from "@/lib/reagents";
import { DRUG_CHECK_SITES, COUNTRY_LABEL, SITE_TYPE_LABEL } from "@/lib/drugCheckingSites";

/**
 * Embeddings direkt über die Google Gemini API (GEMINI_API_KEY, Free Tier).
 * 3072 Dimensionen, passend zu `ai_knowledge.embedding vector(3072)` und
 * `match_ai_knowledge`.
 *
 * KNOWLEDGE_MODEL ist die in `model_version`/Checksumme gespeicherte Kennung
 * (historisch "google/gemini-embedding-2" aus der Gateway-Zeit — die Vektoren
 * sind identisch mit denen der Gemini-API, cos = 1.0), KNOWLEDGE_API_MODEL der
 * Modellname der Gemini-API. Wird das Modell gewechselt, ändert sich die
 * Checksumme aller Abschnitte -> das Training bettet alles neu ein
 * (oder: `node scripts/reembed-knowledge.mjs --only-stale`).
 */
export const KNOWLEDGE_MODEL = "google/gemini-embedding-2";
export const KNOWLEDGE_API_MODEL = "gemini-embedding-2";
export const KNOWLEDGE_DIMENSIONS = 3072;
const GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta";
const BATCH = 20;
const MAX_CHUNK = 1400;

export type TrainingSource = "substance" | "mix" | "safety" | "site_content" | "ui_text" | "post";
export const TRAINING_SOURCES: TrainingSource[] = [
  "substance",
  "mix",
  "safety",
  "site_content",
  "ui_text",
  "post",
];
export const SOURCE_LABEL: Record<TrainingSource, string> = {
  substance: "Substanzdatenbank",
  mix: "Mischkonsum-Bewertungen",
  safety: "Safer Use, Reagenztests & Drug-Checking",
  site_content: "Infotexte",
  ui_text: "UI-Texte",
  post: "Erfahrungsberichte",
};

export type Doc = {
  source: TrainingSource;
  source_id: string;
  chunk_index: number;
  title: string;
  content: string;
  checksum: string;
};

/* ---------------------------------------------------------------- Helpers */

async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function chunk(text: string): string[] {
  const clean = text.replace(/\r/g, "").trim();
  if (clean.length <= MAX_CHUNK) return clean ? [clean] : [];
  const parts: string[] = [];
  let rest = clean;
  while (rest.length > MAX_CHUNK) {
    const cut = rest.lastIndexOf("\n", MAX_CHUNK);
    const at = cut > MAX_CHUNK * 0.5 ? cut : MAX_CHUNK;
    parts.push(rest.slice(0, at).trim());
    rest = rest.slice(at).trim();
  }
  if (rest) parts.push(rest);
  return parts.filter(Boolean);
}

function substanceText(s: (typeof SUBSTANCES)[number]): string {
  const doses = s.doses
    .map((d) => {
      const vals = [
        d.threshold && `Schwelle ${d.threshold}`,
        d.light && `leicht ${d.light}`,
        d.common && `üblich ${d.common}`,
        d.strong && `stark ${d.strong}`,
        d.heavy && `sehr stark ${d.heavy}`,
      ]
        .filter(Boolean)
        .join(", ");
      const extra = [
        d.onset && `Onset ${d.onset}`,
        d.total && `Dauer ${d.total}`,
        d.notes,
        d.riskNotes,
      ]
        .filter(Boolean)
        .join(" · ");
      return `  - ${d.route}: ${vals}${extra ? ` (${extra})` : ""}`;
    })
    .join("\n");
  const expert = s.expert
    ? [
        s.expert.halfLife && `Halbwertszeit: ${s.expert.halfLife}`,
        s.expert.bioavailability && `Bioverfügbarkeit: ${s.expert.bioavailability}`,
        s.expert.cyp && `CYP: ${s.expert.cyp}`,
        s.expert.pharmacokinetics && `Pharmakokinetik: ${s.expert.pharmacokinetics}`,
        s.expert.receptorAffinities?.length &&
          `Rezeptoren: ${s.expert.receptorAffinities
            .map(
              (r) => `${r.target}${r.action ? ` (${r.action})` : ""}${r.ki ? ` Ki ${r.ki}` : ""}`,
            )
            .join("; ")}`,
        s.expert.notes,
      ]
        .filter(Boolean)
        .join("\n")
    : "";
  return [
    `Substanz: ${s.name} (${CATEGORY_LABEL[s.category]})`,
    s.aliases.length ? `Auch bekannt als: ${s.aliases.join(", ")}` : "",
    s.shortDescription,
    `Wirkmechanismus: ${s.mechanism}`,
    `Onset: ${s.onset} · Wirkdauer: ${s.duration}`,
    doses ? `Dosisbereiche:\n${doses}` : "",
    s.afterEffects ? `Nachwirkungen: ${s.afterEffects}` : "",
    s.warnings.length ? `Warnungen:\n${s.warnings.map((w) => `  - ${w}`).join("\n")}` : "",
    expert ? `Expertenwissen:\n${expert}` : "",
    s.evidence.length
      ? `Quellen: ${s.evidence.map((e) => `${e.label} (${e.url})`).join(" · ")}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");
}

/** Relevante Mischkonsum-Bewertungen pro Substanz (kein Kategorie-Rauschen). */
function mixTexts(): { id: string; title: string; text: string }[] {
  const out: { id: string; title: string; text: string }[] = [];
  for (const a of SUBSTANCES) {
    const lines: string[] = [];
    for (const b of SUBSTANCES) {
      if (a.id === b.id) continue;
      const r = evaluatePair(a.id, b.id);
      const relevant =
        r.basis === "pair" ||
        r.grade === "critical" ||
        r.grade === "high" ||
        (r.basis === "mechanism" && r.grade === "moderate");
      if (!relevant) continue;
      lines.push(
        [
          `- ${a.name} + ${b.name}: ${RISK_GRADE_META[r.grade].label}`,
          `  Bewertung: ${r.reason}`,
          r.mechanism ? `  Mechanismus: ${r.mechanism}` : "",
          r.expert ? `  Fachlich: ${r.expert}` : "",
          `  Datenbasis: ${BASIS_LABEL[r.basis]} · Evidenz: ${EVIDENCE_META[r.evidence].label}`,
        ]
          .filter(Boolean)
          .join("\n"),
      );
    }
    if (lines.length === 0) continue;
    out.push({
      id: a.id,
      title: `Mischkonsum: ${a.name}`,
      text: `Mischkonsum-Bewertungen von ${a.name} (aus dem RaveSafe-Mischkonsum-Check):\n${lines.join("\n")}`,
    });
  }
  return out;
}

/** Safer-Use-Wissen: Aftercare, Reagenztests, Drug-Checking-Stellen. */
function safetyTexts(): { id: string; title: string; text: string }[] {
  const out: { id: string; title: string; text: string }[] = [];

  out.push({
    id: "aftercare-allgemein",
    title: "Aftercare: Allgemeine Erholung",
    text: `Allgemeine Aftercare-Hinweise von RaveSafe:\n${GENERAL_AFTERCARE.map(
      (t) => `- ${t.title}: ${t.body}`,
    ).join("\n")}`,
  });

  for (const s of SUBSTANCES) {
    const topics = getAftercare(s.id).filter((t) => !GENERAL_AFTERCARE.includes(t));
    if (topics.length === 0) continue;
    out.push({
      id: `aftercare-${s.id}`,
      title: `Aftercare: ${s.name}`,
      text: `Aftercare nach ${s.name}:\n${topics.map((t) => `- ${t.title}: ${t.body}`).join("\n")}`,
    });
  }

  for (const entry of REAGENT_DATA) {
    const sub = SUBSTANCES.find((s) => s.id === entry.substanceId);
    const name = sub?.name ?? entry.substanceId;
    const lines = entry.reactions.map(
      (r) => `- ${REAGENT_LABEL[r.reagent]}: ${r.color}${r.notes ? ` — ${r.notes}` : ""}`,
    );

    out.push({
      id: `reagent-${entry.substanceId}`,
      title: `Reagenztest: ${name}`,
      text: `Reagenztest-Reaktionen für ${name}:\n${lines.join(
        "\n",
      )}\nReagenzien erkennen nur Substanzklassen, keine Dosis und keine Reinheit.`,
    });
  }

  out.push({
    id: "reagent-grundlagen",
    title: "Reagenztests: Grundlagen",
    text: `Reagenzien im RaveSafe-Reagenztest:\n${Object.entries(REAGENT_INTRO)
      .map(([k, v]) => `- ${REAGENT_LABEL[k as keyof typeof REAGENT_LABEL]}: ${v}`)
      .join("\n")}`,
  });

  for (const site of DRUG_CHECK_SITES) {
    out.push({
      id: `drugchecking-${site.id ?? site.name}`,
      title: `Drug-Checking: ${site.name}`,
      text: [
        `${site.name} (${COUNTRY_LABEL[site.country]}, ${SITE_TYPE_LABEL[site.type]})`,
        site.city ? `Ort: ${site.city}` : "",
        site.description ?? "",
        site.url ? `Web: ${site.url}` : "",
      ]
        .filter(Boolean)
        .join("\n"),
    });
  }

  return out;
}

/* ----------------------------------------------------------------- Korpus */

export async function buildCorpus(sources: TrainingSource[]): Promise<Doc[]> {
  const docs: Omit<Doc, "checksum">[] = [];

  if (sources.includes("substance")) {
    for (const s of SUBSTANCES) {
      chunk(substanceText(s)).forEach((c, i) =>
        docs.push({
          source: "substance",
          source_id: s.id,
          chunk_index: i,
          title: s.name,
          content: c,
        }),
      );
    }
  }

  if (sources.includes("mix")) {
    for (const m of mixTexts()) {
      chunk(m.text).forEach((c, i) =>
        docs.push({ source: "mix", source_id: m.id, chunk_index: i, title: m.title, content: c }),
      );
    }
  }

  if (sources.includes("safety")) {
    for (const m of safetyTexts()) {
      chunk(m.text).forEach((c, i) =>
        docs.push({
          source: "safety",
          source_id: m.id,
          chunk_index: i,
          title: m.title,
          content: c,
        }),
      );
    }
  }

  if (sources.includes("site_content")) {
    const { data } = await supabaseAdmin.from("site_content").select("key, content");
    for (const row of data ?? []) {
      chunk(row.content ?? "").forEach((c, i) =>
        docs.push({
          source: "site_content",
          source_id: row.key,
          chunk_index: i,
          title: `Infotext: ${row.key}`,
          content: c,
        }),
      );
    }
  }

  if (sources.includes("ui_text")) {
    const { data } = await supabaseAdmin.from("ui_texts").select("key, value, description");
    for (const row of data ?? []) {
      const text = `${row.description ? `${row.description}\n` : ""}${row.value ?? ""}`;
      chunk(text).forEach((c, i) =>
        docs.push({
          source: "ui_text",
          source_id: row.key,
          chunk_index: i,
          title: `UI-Text: ${row.key}`,
          content: c,
        }),
      );
    }
  }

  if (sources.includes("post")) {
    const { data } = await supabaseAdmin
      .from("posts")
      .select("slug, title, excerpt, content")
      .eq("published", true);
    for (const row of data ?? []) {
      const text = `${row.title}\n${row.excerpt ?? ""}\n${row.content ?? ""}`;
      chunk(text).forEach((c, i) =>
        docs.push({
          source: "post",
          source_id: row.slug,
          chunk_index: i,
          title: row.title,
          content: c,
        }),
      );
    }
  }

  return Promise.all(
    docs.map(async (d) => ({ ...d, checksum: await sha256(`${KNOWLEDGE_MODEL}|${d.content}`) })),
  );
}

/* ------------------------------------------------------------- Embeddings */

export type EmbedTaskType = "RETRIEVAL_DOCUMENT" | "RETRIEVAL_QUERY";

function geminiApiKey(): string {
  const key = (process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY || "").trim();
  if (!key) throw new Error("KI-Schlüssel fehlt (GEMINI_API_KEY). Training nicht möglich.");
  return key;
}

export async function embedTexts(
  texts: string[],
  taskType: EmbedTaskType = "RETRIEVAL_DOCUMENT",
): Promise<number[][]> {
  const key = geminiApiKey();
  const out: number[][] = [];
  for (let i = 0; i < texts.length; i += BATCH) {
    const slice = texts.slice(i, i + BATCH);
    const res = await fetch(`${GEMINI_API_BASE}/models/${KNOWLEDGE_API_MODEL}:batchEmbedContents`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        requests: slice.map((text) => ({
          model: `models/${KNOWLEDGE_API_MODEL}`,
          content: { parts: [{ text }] },
          taskType,
          outputDimensionality: KNOWLEDGE_DIMENSIONS,
        })),
      }),
    });
    if (!res.ok) {
      const detail =
        res.status === 429
          ? " (Kontingent/Rate-Limit erreicht)"
          : res.status === 400 || res.status === 403
            ? " (Schlüssel ungültig oder API nicht freigeschaltet)"
            : "";
      throw new Error(`Embedding-Dienst antwortete mit ${res.status}${detail}`);
    }
    const json = (await res.json()) as { embeddings?: { values?: number[] }[] };
    const rows = json.embeddings ?? [];
    if (
      rows.length !== slice.length ||
      rows.some((r) => r.values?.length !== KNOWLEDGE_DIMENSIONS)
    ) {
      throw new Error("Unvollständige Embedding-Antwort");
    }
    out.push(...rows.map((r) => r.values as number[]));
  }
  return out;
}

/* -------------------------------------------------------------- Status/Run */

type Existing = { source: string; source_id: string; chunk_index: number; checksum: string };

async function loadExisting(): Promise<Existing[]> {
  const rows: Existing[] = [];
  const page = 1000;
  for (let from = 0; ; from += page) {
    const { data, error } = await supabaseAdmin
      .from("ai_knowledge")
      .select("source, source_id, chunk_index, checksum")
      .range(from, from + page - 1);
    if (error) throw new Error(error.message);
    rows.push(...((data ?? []) as Existing[]));
    if ((data?.length ?? 0) < page) break;
  }
  return rows;
}

const keyOf = (d: { source: string; source_id: string; chunk_index: number }) =>
  `${d.source}|${d.source_id}|${d.chunk_index}`;

export type TrainingStatus = {
  total: number;
  pending: number;
  stale: number;
  perSource: { source: TrainingSource; label: string; indexed: number; pending: number }[];
  lastUpdated: string | null;
};

export async function trainingStatusInternal(): Promise<TrainingStatus> {
  const [corpus, existing] = await Promise.all([buildCorpus(TRAINING_SOURCES), loadExisting()]);
  const map = new Map(existing.map((e) => [keyOf(e), e.checksum]));
  const corpusKeys = new Set(corpus.map(keyOf));
  const pendingDocs = corpus.filter((d) => map.get(keyOf(d)) !== d.checksum);
  const { data: last } = await supabaseAdmin
    .from("ai_knowledge")
    .select("updated_at")
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  return {
    total: existing.length,
    pending: pendingDocs.length,
    stale: existing.filter((e) => !corpusKeys.has(keyOf(e))).length,
    perSource: TRAINING_SOURCES.map((s) => ({
      source: s,
      label: SOURCE_LABEL[s],
      indexed: existing.filter((e) => e.source === s).length,
      pending: pendingDocs.filter((d) => d.source === s).length,
    })),
    lastUpdated: last?.updated_at ?? null,
  };
}

export type TrainingRunResult = {
  embedded: number;
  removed: number;
  remaining: number;
  total: number;
  done: boolean;
};

/** Trainiert einen Teilabschnitt (batchweise, damit keine Timeouts entstehen). */
export async function runTrainingBatch(
  sources: TrainingSource[],
  limit: number,
): Promise<TrainingRunResult> {
  const [corpus, existing] = await Promise.all([buildCorpus(sources), loadExisting()]);
  const map = new Map(existing.map((e) => [keyOf(e), e.checksum]));
  const corpusKeys = new Set(corpus.map(keyOf));

  // Verwaiste Abschnitte entfernen (nur innerhalb der gewählten Quellen).
  let removed = 0;
  const stale = existing.filter(
    (e) => sources.includes(e.source as TrainingSource) && !corpusKeys.has(keyOf(e)),
  );
  for (const s of stale) {
    await supabaseAdmin
      .from("ai_knowledge")
      .delete()
      .eq("source", s.source)
      .eq("source_id", s.source_id)
      .eq("chunk_index", s.chunk_index);
    removed++;
  }

  const pending = corpus.filter((d) => map.get(keyOf(d)) !== d.checksum);
  const batch = pending.slice(0, Math.max(1, Math.min(limit, 60)));
  if (batch.length === 0) {
    return { embedded: 0, removed, remaining: 0, total: corpus.length, done: true };
  }

  const vectors = await embedTexts(batch.map((d) => d.content));
  const now = new Date().toISOString();
  const { error } = await supabaseAdmin.from("ai_knowledge").upsert(
    batch.map((d, i) => ({
      source: d.source,
      source_id: d.source_id,
      chunk_index: d.chunk_index,
      title: d.title,
      content: d.content,
      checksum: d.checksum,
      model_version: KNOWLEDGE_MODEL,
      embedding: JSON.stringify(vectors[i]),
      updated_at: now,
    })),
    { onConflict: "source,source_id,chunk_index" },
  );
  if (error) throw new Error(error.message);

  const remaining = pending.length - batch.length;
  return {
    embedded: batch.length,
    removed,
    remaining,
    total: corpus.length,
    done: remaining === 0,
  };
}

export async function clearKnowledge(sources: TrainingSource[]): Promise<number> {
  const { data, error } = await supabaseAdmin
    .from("ai_knowledge")
    .delete()
    .in("source", sources)
    .select("id");
  if (error) throw new Error(error.message);
  return data?.length ?? 0;
}

/* -------------------------------------------------------------- Retrieval */

export type KnowledgeHit = {
  source: string;
  source_id: string;
  title: string;
  content: string;
  similarity: number;
};

export async function searchKnowledge(query: string, k = 6): Promise<KnowledgeHit[]> {
  const [vec] = await embedTexts([query.slice(0, 4000)], "RETRIEVAL_QUERY");
  if (!vec) return [];
  const { data, error } = await supabaseAdmin.rpc("match_ai_knowledge", {
    query_embedding: JSON.stringify(vec) as unknown as string,
    match_count: k,
  });
  if (error) throw new Error(error.message);
  return (data ?? []) as KnowledgeHit[];
}

export type KnowledgeContext = {
  block: string;
  curatedCount: number;
  anecdotalCount: number;
  sources: string[];
  topSimilarity: number | null;
};

const CURATED_KNOWLEDGE_SOURCES = new Set([
  "substance",
  "mix",
  "safety",
  "site_content",
  "ui_text",
]);

function sourceLabel(source: string): string {
  return SOURCE_LABEL[source as TrainingSource] ?? source;
}

/**
 * Evidenzbewusster RAG-Kontext für Marleen.
 *
 * Kuratierte App-Daten und veröffentlichte Erfahrungsberichte werden strikt
 * getrennt. Posts können Kontext liefern, gelten aber niemals als Evidenz für
 * Wirksamkeit, Sicherheit, Dosis oder Kausalität.
 */
export async function knowledgeContext(
  query: string,
  k = 6,
  preferredSources: string[] = [],
): Promise<KnowledgeContext> {
  const empty: KnowledgeContext = {
    block: "",
    curatedCount: 0,
    anecdotalCount: 0,
    sources: [],
    topSimilarity: null,
  };
  try {
    const hits = await Promise.race([
      searchKnowledge(query, Math.max(k * 2, 8)),
      new Promise<KnowledgeHit[]>((resolve) => setTimeout(() => resolve([]), 3000)),
    ]);
    const priority = new Map(preferredSources.map((source, index) => [source, index]));
    const good = hits
      .filter((h) => h.similarity > 0.55)
      .sort((a, b) => {
        const pa = priority.get(a.source) ?? preferredSources.length + 1;
        const pb = priority.get(b.source) ?? preferredSources.length + 1;
        return pa === pb ? b.similarity - a.similarity : pa - pb;
      })
      .slice(0, k);
    if (good.length === 0) return empty;

    const curated = good.filter((h) => CURATED_KNOWLEDGE_SOURCES.has(h.source));
    const anecdotal = good.filter((h) => h.source === "post");
    const sections: string[] = [];

    if (curated.length > 0) {
      const body = curated
        .map(
          (h) =>
            `### ${h.title}\n[Quelle: RaveSafe · ${sourceLabel(h.source)}]\n${h.content}`,
        )
        .join("\n\n")
        .slice(0, 3200);
      sections.push(
        `KURATIERTE RAVESAFE-DATEN (bevorzugen; Tool-Ergebnisse haben weiterhin Vorrang):\n${body}`,
      );
    }

    if (anecdotal.length > 0) {
      const body = anecdotal
        .map(
          (h) =>
            `### ${h.title}\n[Quelle: Erfahrungsbericht · anekdotisch, keine Evidenz]\n${h.content}`,
        )
        .join("\n\n")
        .slice(0, 900);
      sections.push(
        `ERFAHRUNGSBERICHTE (nur als subjektiven Kontext verwenden; niemals verallgemeinern oder als Beleg zitieren):\n${body}`,
      );
    }

    return {
      block: sections.length
        ? `\n\nRaveSafe Retrieval-Kontext:\n${sections.join("\n\n")}`
        : "",
      curatedCount: curated.length,
      anecdotalCount: anecdotal.length,
      sources: [...new Set(good.map((h) => h.source))],
      topSimilarity: Math.max(...good.map((h) => h.similarity)),
    };
  } catch {
    return empty;
  }
}

/** Backwards-kompatibler Wissensblock für bestehende Aufrufer. */
export async function knowledgeBlock(query: string, k = 5): Promise<string> {
  return (await knowledgeContext(query, k)).block;
}
