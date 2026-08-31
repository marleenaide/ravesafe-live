/**
 * Kompakte Systemrepräsentation für den Admin-Copilot ("RaveSafe verstehen").
 *
 * Nur Lesevorgänge. Der Kontext wird je nach Auftrag bedarfsgerecht geladen,
 * damit nicht bei jeder Anfrage der komplette Zustand im Prompt landet.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { THEME_KEYS } from "@/lib/theme";
import { loadAiSettings } from "@/lib/aiSettings.server";

export type ContextScope = "design" | "ki" | "texte" | "inhalte" | "funktionen" | "voll";

/** Ermittelt aus dem Prompt, welche Systemteile geladen werden müssen. */
export function scopeFor(prompt: string): ContextScope {
  const p = prompt.toLowerCase();
  if (/(farbe|design|theme|kontrast|rundung|schrift|dicht|look|optik)/.test(p)) return "design";
  if (/(marleen|ki\b|ai\b|modell|provider|temperatur|persona|regel)/.test(p)) return "ki";
  if (/(text|überschrift|wording|label|button|formulier)/.test(p)) return "texte";
  if (/(substanz|wissen|infotext|inhalt|artikel)/.test(p)) return "inhalte";
  if (/(seite|funktion|flag|sperr|freischalt|deaktiv)/.test(p)) return "funktionen";
  return "voll";
}

export type SystemSnapshot = {
  scope: ContextScope;
  flags: { key: string; label: string; enabled: boolean }[];
  themeKeys: string[];
  theme: Record<string, string>;
  textKeys: { key: string; value: string }[];
  contentKeys: string[];
  substanceSlugs: string[];
  ai: {
    enabled: boolean;
    provider: string;
    model: string;
    fallback_model: string;
    temperature: number;
    answer_style: string;
    max_messages: number;
    rate_limit_per_min: number;
    extra_rules: string;
    blocked_topics: string;
  };
  recentChanges: { target: string; summary: string | null; created_at: string }[];
};

export async function buildSnapshot(scope: ContextScope): Promise<SystemSnapshot> {
  const wantsTexts = scope === "texte" || scope === "voll";
  const wantsContent = scope === "inhalte" || scope === "voll";
  const wantsTheme = scope === "design" || scope === "voll";

  const [flagsRes, themeRes, textRes, contentRes, subRes, changeRes, ai] = await Promise.all([
    supabaseAdmin.from("feature_flags").select("key, label, enabled").limit(80),
    wantsTheme
      ? supabaseAdmin.from("site_theme").select("key, value")
      : Promise.resolve({ data: [] as { key: string; value: string | null }[] }),
    wantsTexts
      ? supabaseAdmin.from("ui_texts").select("key, value").limit(200)
      : supabaseAdmin.from("ui_texts").select("key, value").limit(60),
    wantsContent
      ? supabaseAdmin.from("site_content").select("key").limit(80)
      : Promise.resolve({ data: [] as { key: string }[] }),
    wantsContent
      ? supabaseAdmin.from("substance_overrides").select("slug").limit(200)
      : Promise.resolve({ data: [] as { slug: string }[] }),
    supabaseAdmin
      .from("admin_change_log")
      .select("target, summary, created_at")
      .order("created_at", { ascending: false })
      .limit(10),
    loadAiSettings(),
  ]);

  const theme: Record<string, string> = {};
  for (const row of (themeRes.data ?? []) as { key: string; value: string | null }[]) {
    if (THEME_KEYS.includes(row.key) && String(row.value ?? "").trim()) theme[row.key] = row.value!;
  }

  return {
    scope,
    flags: ((flagsRes.data ?? []) as { key: string; label: string | null; enabled: boolean }[]).map(
      (f) => ({ key: f.key, label: f.label ?? f.key, enabled: f.enabled }),
    ),
    themeKeys: THEME_KEYS,
    theme,
    textKeys: ((textRes.data ?? []) as { key: string; value: string | null }[]).map((t) => ({
      key: t.key,
      value: String(t.value ?? "").slice(0, 90),
    })),
    contentKeys: ((contentRes.data ?? []) as { key: string }[]).map((c) => c.key),
    substanceSlugs: ((subRes.data ?? []) as { slug: string }[]).map((s) => s.slug),
    ai: {
      enabled: ai.enabled,
      provider: ai.provider,
      model: ai.model,
      fallback_model: ai.fallback_model,
      temperature: ai.temperature,
      answer_style: ai.answer_style,
      max_messages: ai.max_messages,
      rate_limit_per_min: ai.rate_limit_per_min,
      extra_rules: ai.extra_rules.slice(0, 600),
      blocked_topics: ai.blocked_topics.slice(0, 400),
    },
    recentChanges: (
      (changeRes.data ?? []) as {
        target: string;
        summary: string | null;
        created_at: string;
      }[]
    ).map((c) => ({ target: c.target, summary: c.summary, created_at: c.created_at })),
  };
}

/** Kompakte Textdarstellung für den Modell-Prompt. */
export function snapshotToPrompt(s: SystemSnapshot): string {
  const parts: string[] = [];
  parts.push(`Theme-Keys: ${s.themeKeys.join(", ")}`);
  if (Object.keys(s.theme).length)
    parts.push(
      `Gesetzte Theme-Werte: ${Object.entries(s.theme)
        .map(([k, v]) => `${k}=${v}`)
        .join(", ")}`,
    );
  parts.push(
    `Feature-Flags: ${s.flags.map((f) => `${f.key}(${f.enabled ? "an" : "aus"})`).join("; ")}`,
  );
  if (s.contentKeys.length) parts.push(`Inhalt-Keys: ${s.contentKeys.join(", ")}`);
  if (s.substanceSlugs.length)
    parts.push(`Substanz-Overrides: ${s.substanceSlugs.slice(0, 60).join(", ")}`);
  parts.push(
    `KI: enabled=${s.ai.enabled}, provider=${s.ai.provider}, model=${s.ai.model}, fallback=${s.ai.fallback_model}, temperature=${s.ai.temperature}, style=${s.ai.answer_style}, max_messages=${s.ai.max_messages}, rate_limit=${s.ai.rate_limit_per_min}`,
  );
  if (s.ai.extra_rules) parts.push(`KI-Zusatzregeln: ${s.ai.extra_rules}`);
  if (s.ai.blocked_topics) parts.push(`Gesperrte Themen: ${s.ai.blocked_topics}`);
  parts.push(`Text-Keys (Auszug):\n${s.textKeys.map((t) => `${t.key}: ${t.value}`).join("\n")}`);
  if (s.recentChanges.length)
    parts.push(
      `Letzte Änderungen: ${s.recentChanges.map((c) => `${c.target} (${c.created_at.slice(0, 10)})`).join(", ")}`,
    );
  return parts.join("\n");
}
