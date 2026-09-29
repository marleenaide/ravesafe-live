/**
 * Copilot-Tools: die einzigen Änderungen, die der Admin-Copilot vornehmen darf.
 *
 * Kein Freitext-SQL, keine Dateizugriffe, keine Löschungen von Nutzerdaten.
 * Jedes Tool ist eng validiert; unbekannte Tools/Werte werden verworfen.
 */
import { z } from "zod";
import { canonicalSubstanceSlug } from "@/lib/substanceSlug";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { THEME_KEYS } from "@/lib/theme";
import { THEME_PRESETS, THEME_PRESET_IDS } from "@/lib/copilotChecks";

export type Proposal = {
  tool: string;
  target: string;
  old_value: string | null;
  new_value: string;
  summary: string;
};

const cssValue = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .regex(/^[a-zA-Z0-9().,%#\s/_-]+$/, "ungültiger Wert");

const INTERACTION_LEVELS = ["safe", "synergy", "caution", "unsafe", "danger", "unknown"] as [
  "safe",
  "synergy",
  "caution",
  "unsafe",
  "danger",
  "unknown",
];

export const TOOL_SCHEMAS = {
  set_theme_token: z.object({
    key: z.enum(THEME_KEYS as [string, ...string[]]),
    value: cssValue,
  }),
  set_feature_flag: z.object({
    key: z.string().trim().min(1).max(80),
    enabled: z.boolean(),
  }),
  set_ui_text: z.object({
    key: z.string().trim().min(1).max(160),
    value: z.string().max(2000),
  }),
  set_site_content: z.object({
    key: z.string().trim().min(1).max(160),
    content: z.string().max(20000),
  }),
  set_substance_override: z.object({
    slug: z.string().trim().min(1).max(80),
    field: z.enum(["shortDescription", "safetyNote", "onset", "duration", "afterEffects"]),
    value: z.string().max(2000),
  }),
  update_ai_rules: z.object({
    extra_rules: z.string().max(4000).optional(),
    blocked_topics: z.string().max(2000).optional(),
    answer_style: z.enum(["einfach", "normal", "experte"]).optional(),
  }),
  apply_theme_preset: z.object({
    preset: z.enum(THEME_PRESET_IDS as [string, ...string[]]),
  }),
  set_ai_setting: z.object({
    field: z.enum(["enabled", "model", "temperature", "max_messages", "rate_limit_per_min"]),
    value: z.string().trim().min(1).max(120),
  }),
  set_interaction_override: z.object({
    slug_a: z.string().trim().min(1).max(80),
    slug_b: z.string().trim().min(1).max(80),
    level: z.enum(INTERACTION_LEVELS),
    reason: z.string().trim().min(1).max(600),
    mechanism: z.string().max(2000).optional(),
    expert: z.string().max(4000).optional(),
  }),
} as const;

export type ToolName = keyof typeof TOOL_SCHEMAS;

/** OpenAI-kompatible Tool-Definitionen für das Modell. */
export const OPENAI_TOOLS = [
  {
    type: "function",
    function: {
      name: "set_theme_token",
      description:
        "Ändert einen Design-Wert der Website (CSS-Variable). Farben als CSS-Farbe (z. B. '#ff8a3d', 'oklch(0.78 0.22 320)'), radius z. B. '1.25rem', font-scale z. B. '1.05', glass-opacity z. B. '0.35'.",
      parameters: {
        type: "object",
        properties: {
          key: { type: "string", enum: THEME_KEYS },
          value: { type: "string" },
        },
        required: ["key", "value"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "set_feature_flag",
      description: "Schaltet eine Seite oder Funktion öffentlich frei oder sperrt sie.",
      parameters: {
        type: "object",
        properties: { key: { type: "string" }, enabled: { type: "boolean" } },
        required: ["key", "enabled"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "set_ui_text",
      description: "Ändert einen Oberflächentext (Überschrift, Button-Label) anhand seines Keys.",
      parameters: {
        type: "object",
        properties: { key: { type: "string" }, value: { type: "string" } },
        required: ["key", "value"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "set_site_content",
      description:
        "Ersetzt einen längeren redaktionellen Inhalt (Info-/Wissenstext) anhand seines Keys.",
      parameters: {
        type: "object",
        properties: { key: { type: "string" }, content: { type: "string" } },
        required: ["key", "content"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "set_substance_override",
      description:
        "Passt ein einzelnes Feld einer Substanz an (Override, überschreibt den Standardtext).",
      parameters: {
        type: "object",
        properties: {
          slug: { type: "string" },
          field: {
            type: "string",
            enum: ["shortDescription", "safetyNote", "onset", "duration", "afterEffects"],
          },
          value: { type: "string" },
        },
        required: ["slug", "field", "value"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "update_ai_rules",
      description: "Ändert Marleens Regeln: Zusatzregeln, gesperrte Themen oder Antwortstil.",
      parameters: {
        type: "object",
        properties: {
          extra_rules: { type: "string" },
          blocked_topics: { type: "string" },
          answer_style: { type: "string", enum: ["einfach", "normal", "experte"] },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "apply_theme_preset",
      description:
        "Wendet ein komplettes Farbschema an (mehrere Design-Werte auf einmal). Nutze das bei Wünschen wie 'komplett wärmer', 'mehr Kontrast' oder 'zurück zum Standard'.",
      parameters: {
        type: "object",
        properties: { preset: { type: "string", enum: THEME_PRESET_IDS } },
        required: ["preset"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "set_ai_setting",
      description:
        "Ändert eine Betriebseinstellung von Marleen: enabled (true/false), model, temperature (0-1.2), max_messages, rate_limit_per_min. Wert immer als Text.",
      parameters: {
        type: "object",
        properties: {
          field: {
            type: "string",
            enum: ["enabled", "model", "temperature", "max_messages", "rate_limit_per_min"],
          },
          value: { type: "string" },
        },
        required: ["field", "value"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "set_interaction_override",
      description:
        "Legt eine eigene Mischkonsum-Bewertung für zwei Substanzen (Slugs) an oder ändert sie. Hat Vorrang in Mix-Check und Risiko-Übersicht.",
      parameters: {
        type: "object",
        properties: {
          slug_a: { type: "string" },
          slug_b: { type: "string" },
          level: { type: "string", enum: INTERACTION_LEVELS },
          reason: { type: "string" },
          mechanism: { type: "string" },
          expert: { type: "string" },
        },
        required: ["slug_a", "slug_b", "level", "reason"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "propose_plan",
      description:
        "IMMER zuerst aufrufen: beschreibt Ziel, Interpretation, betroffene Bereiche, Arbeitsschritte und Risiken, bevor konkrete Änderungs-Tools aufgerufen werden.",
      parameters: {
        type: "object",
        properties: {
          goal: { type: "string" },
          interpretation: { type: "string" },
          areas: { type: "array", items: { type: "string" } },
          steps: { type: "array", items: { type: "string" } },
          risks: { type: "string" },
          database: { type: "boolean" },
          production: { type: "boolean" },
          test: { type: "string" },
          expected: { type: "string" },
        },
        required: ["goal", "steps"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "ask_admin",
      description:
        "Nutze dies, wenn der Auftrag mehrdeutig ist: stelle eine Rückfrage mit 2-5 konkreten Auswahlmöglichkeiten, statt zu raten.",
      parameters: {
        type: "object",
        properties: {
          question: { type: "string" },
          options: { type: "array", items: { type: "string" } },
        },
        required: ["question", "options"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "navigate_admin",
      description:
        "Nutze dies, wenn der Admin eigentlich nur einen Bereich des Admin-Panels öffnen möchte (z. B. KI-Einstellungen, Verlauf, Diagnose, Design).",
      parameters: {
        type: "object",
        properties: {
          target: {
            type: "string",
            enum: ["ai", "history", "diagnose", "design", "pages", "texts", "substances", "stats"],
          },
          reason: { type: "string" },
        },
        required: ["target"],
      },
    },
  },
] as const;

/** Nur die konkreten Änderungs-Tools (ohne Meta-Tools wie propose_plan). */
export const CHANGE_TOOLS = OPENAI_TOOLS.filter(
  (t) => !["propose_plan", "ask_admin", "navigate_admin"].includes(t.function.name),
);

/**
 * Tools available to RaveSafe Ops. Public Marleen configuration and safety
 * knowledge overrides are deliberately excluded from the autonomous Ops agent.
 * Those remain explicit, separate admin functions.
 */
export const OPS_CHANGE_TOOLS = OPENAI_TOOLS.filter(
  (t) =>
    ![
      "propose_plan",
      "ask_admin",
      "navigate_admin",
      "update_ai_rules",
      "set_ai_setting",
      "set_substance_override",
      "set_interaction_override",
    ].includes(t.function.name),
);

/** Meta-Tools: erzeugen keine Änderung, sondern steuern die Copilot-UI. */
export const META_TOOL_SCHEMAS = {
  propose_plan: z.object({
    goal: z.string().max(400),
    interpretation: z.string().max(600).optional(),
    areas: z.array(z.string().max(80)).max(10).optional(),
    steps: z.array(z.string().max(300)).max(12),
    risks: z.string().max(600).optional(),
    database: z.boolean().optional(),
    production: z.boolean().optional(),
    test: z.string().max(600),
    expected: z.string().max(400).optional(),
    confidence: z.enum(["confirmed", "likely", "possible"]).optional(),
    evidence: z.array(z.string().max(300)).max(8).optional(),
  }),
  ask_admin: z.object({
    question: z.string().max(300),
    options: z.array(z.string().max(120)).min(2).max(5),
  }),
  navigate_admin: z.object({
    target: z.enum([
      "ai",
      "history",
      "diagnose",
      "design",
      "pages",
      "texts",
      "substances",
      "stats",
    ]),
    reason: z.string().max(300).optional(),
  }),
} as const;

export type MetaToolName = keyof typeof META_TOOL_SCHEMAS;
export type CopilotPlan = z.infer<(typeof META_TOOL_SCHEMAS)["propose_plan"]>;
export type CopilotQuestion = z.infer<(typeof META_TOOL_SCHEMAS)["ask_admin"]>;
export type CopilotNavigation = z.infer<(typeof META_TOOL_SCHEMAS)["navigate_admin"]>;

/** Preset -> einzelne Theme-Werte (wird beim Planen aufgelöst). */
export function expandPreset(presetId: string): Record<string, string> {
  return THEME_PRESETS.find((p) => p.id === presetId)?.values ?? {};
}

/** Aktuellen Wert lesen, damit die UI ein Vorher/Nachher zeigen kann. */
export async function readCurrent(
  tool: ToolName,
  args: Record<string, unknown>,
): Promise<string | null> {
  try {
    if (tool === "set_theme_token") {
      const { data } = await supabaseAdmin
        .from("site_theme")
        .select("value")
        .eq("key", String(args.key))
        .maybeSingle();
      return (data?.value as string) ?? null;
    }
    if (tool === "set_feature_flag") {
      const { data } = await supabaseAdmin
        .from("feature_flags")
        .select("enabled")
        .eq("key", String(args.key))
        .maybeSingle();
      return data ? String(data.enabled) : null;
    }
    if (tool === "set_ui_text") {
      const { data } = await supabaseAdmin
        .from("ui_texts")
        .select("value")
        .eq("key", String(args.key))
        .maybeSingle();
      return (data?.value as string) ?? null;
    }
    if (tool === "set_site_content") {
      const { data } = await supabaseAdmin
        .from("site_content")
        .select("content")
        .eq("key", String(args.key))
        .maybeSingle();
      return (data?.content as string) ?? null;
    }
    if (tool === "set_substance_override") {
      const { data } = await supabaseAdmin
        .from("substance_overrides")
        .select("patch")
        .eq("slug", canonicalSubstanceSlug(String(args.slug)))
        .maybeSingle();
      const patch = (data?.patch ?? {}) as Record<string, unknown>;
      const v = patch[String(args.field)];
      return typeof v === "string" ? v : null;
    }
    if (tool === "update_ai_rules") {
      const { data } = await supabaseAdmin
        .from("ai_settings")
        .select("extra_rules, blocked_topics, answer_style")
        .eq("id", "default")
        .maybeSingle();
      return data ? JSON.stringify(data) : null;
    }
    if (tool === "set_interaction_override") {
      const [a, b] = [String(args.slug_a), String(args.slug_b)].sort();
      const { data } = await supabaseAdmin
        .from("interaction_overrides")
        .select("level, reason, mechanism, expert")
        .eq("slug_a", a)
        .eq("slug_b", b)
        .maybeSingle();
      return data ? JSON.stringify(data) : null;
    }
    if (tool === "set_ai_setting") {
      const field = String(args.field);
      const { data } = await supabaseAdmin
        .from("ai_settings")
        .select("enabled, model, temperature, max_messages, rate_limit_per_min")
        .eq("id", "default")
        .maybeSingle();
      const v = (data as Record<string, unknown> | null)?.[field];
      return v === undefined || v === null ? null : String(v);
    }
  } catch {
    return null;
  }
  return null;
}

/** Führt ein Tool aus. Gibt eine kurze Zusammenfassung zurück. */
export async function executeTool(
  tool: ToolName,
  rawArgs: unknown,
): Promise<{ target: string; new_value: string }> {
  const contentTools: ToolName[] = [
    "set_ui_text",
    "set_site_content",
    "set_substance_override",
    "set_interaction_override",
  ];
  await (await import("./adminSession.server")).requireAdminCapability(
    contentTools.includes(tool) ? "content_write" : "ops_apply",
  );
  const args = TOOL_SCHEMAS[tool].parse(rawArgs) as Record<string, never>;
  const now = new Date().toISOString();

  if (tool === "set_theme_token") {
    const { key, value } = args as unknown as { key: string; value: string };
    const { error } = await supabaseAdmin
      .from("site_theme")
      .upsert({ key, value, updated_at: now }, { onConflict: "key" });
    if (error) throw new Error("Theme konnte nicht gespeichert werden");
    return { target: `theme.${key}`, new_value: value };
  }

  if (tool === "set_feature_flag") {
    const { key, enabled } = args as unknown as { key: string; enabled: boolean };
    if (!enabled && /notfall|akut|emergency/i.test(key)) {
      throw new Error("Notfall-/Akutpfade dürfen nicht deaktiviert werden.");
    }
    const { data: existing } = await supabaseAdmin
      .from("feature_flags")
      .select("key")
      .eq("key", key)
      .maybeSingle();
    if (!existing) throw new Error(`Unbekannte Funktion: ${key}`);
    const { error } = await supabaseAdmin
      .from("feature_flags")
      .update({ enabled, updated_at: now })
      .eq("key", key);
    if (error) throw new Error("Flag konnte nicht gespeichert werden");
    return { target: `flag.${key}`, new_value: String(enabled) };
  }

  if (tool === "set_ui_text") {
    const { key, value } = args as unknown as { key: string; value: string };
    const { error } = await supabaseAdmin
      .from("ui_texts")
      .upsert({ key, value, updated_at: now }, { onConflict: "key" });
    if (error) throw new Error("Text konnte nicht gespeichert werden");
    return { target: `text.${key}`, new_value: value };
  }

  if (tool === "set_site_content") {
    const { key, content } = args as unknown as { key: string; content: string };
    const { error } = await supabaseAdmin
      .from("site_content")
      .upsert({ key, content, updated_at: now }, { onConflict: "key" });
    if (error) throw new Error("Inhalt konnte nicht gespeichert werden");
    return { target: `content.${key}`, new_value: content };
  }

  if (tool === "set_substance_override") {
    const {
      slug: rawSlug,
      field,
      value,
    } = args as unknown as {
      slug: string;
      field: string;
      value: string;
    };
    // "ketamin" / "Ketamin" -> "ketamine": sonst greift der Override nie.
    const slug = canonicalSubstanceSlug(rawSlug);
    const { data } = await supabaseAdmin
      .from("substance_overrides")
      .select("patch")
      .eq("slug", slug)
      .maybeSingle();
    const patch = { ...((data?.patch ?? {}) as Record<string, string>), [field]: value };
    const { error } = await supabaseAdmin
      .from("substance_overrides")
      .upsert({ slug, patch, updated_at: now }, { onConflict: "slug" });
    if (error) throw new Error("Substanz-Override konnte nicht gespeichert werden");
    return { target: `substanz.${slug}.${field}`, new_value: value };
  }
  if (tool === "set_interaction_override") {
    const p = args as unknown as {
      slug_a: string;
      slug_b: string;
      level: string;
      reason: string;
      mechanism?: string;
      expert?: string;
    };
    const [a, b] = [p.slug_a, p.slug_b].sort();
    if (a === b) throw new Error("Zwei unterschiedliche Substanzen nötig");
    const row = {
      slug_a: a,
      slug_b: b,
      level: p.level,
      reason: p.reason,
      mechanism: p.mechanism ?? null,
      expert: p.expert ?? null,
      updated_at: now,
    };
    const { error } = await supabaseAdmin
      .from("interaction_overrides")
      .upsert(row as never, { onConflict: "slug_a,slug_b" });
    if (error) throw new Error("Kombi-Bewertung konnte nicht gespeichert werden");
    return { target: `mix.${a}+${b}`, new_value: JSON.stringify(row) };
  }
  if (tool === "set_ai_setting") {
    const { field, value } = args as unknown as { field: string; value: string };
    const parsedValue: string | number | boolean =
      field === "enabled" ? value === "true" : field === "model" ? value : Number(value);
    if (typeof parsedValue === "number" && !Number.isFinite(parsedValue)) {
      throw new Error(`Ungültiger Wert für ${field}`);
    }
    const row = { id: "default", [field]: parsedValue, updated_at: now } as unknown as never;
    const { error } = await supabaseAdmin.from("ai_settings").upsert(row, { onConflict: "id" });

    if (error) throw new Error("KI-Einstellung konnte nicht gespeichert werden");
    return { target: `kiopt.${field}`, new_value: String(value) };
  }

  if (tool === "apply_theme_preset") {
    throw new Error("Preset wird beim Planen in einzelne Design-Werte aufgelöst.");
  }

  const patch = args as unknown as Record<string, string>;
  const update: Record<string, string> = { updated_at: now };
  for (const k of ["extra_rules", "blocked_topics", "answer_style"]) {
    if (typeof patch[k] === "string") update[k] = patch[k];
  }
  const { error } = await supabaseAdmin
    .from("ai_settings")
    .upsert({ id: "default", ...update }, { onConflict: "id" });
  if (error) throw new Error("KI-Regeln konnten nicht gespeichert werden");
  return { target: "ki.regeln", new_value: JSON.stringify(update) };
}

/** Setzt eine geloggte Änderung wieder zurück. */
export async function revertChange(row: {
  tool: string;
  target: string;
  old_value: string | null;
}): Promise<void> {
  const contentTarget = /^(?:text|content|substanz|mix)\./.test(row.target);
  await (await import("./adminSession.server")).requireAdminCapability(
    contentTarget ? "content_write" : "ops_apply",
  );
  const [kind, ...rest] = row.target.split(".");
  const id = rest.join(".");
  const old = row.old_value ?? "";
  const now = new Date().toISOString();

  if (kind === "theme") {
    await supabaseAdmin
      .from("site_theme")
      .upsert({ key: id, value: old, updated_at: now }, { onConflict: "key" });
    return;
  }
  if (kind === "flag") {
    await supabaseAdmin
      .from("feature_flags")
      .update({ enabled: old === "true", updated_at: now })
      .eq("key", id);
    return;
  }
  if (kind === "text") {
    await supabaseAdmin
      .from("ui_texts")
      .upsert({ key: id, value: old, updated_at: now }, { onConflict: "key" });
    return;
  }
  if (kind === "content") {
    await supabaseAdmin
      .from("site_content")
      .upsert({ key: id, content: old, updated_at: now }, { onConflict: "key" });
    return;
  }
  if (kind === "kiopt") {
    const parsed: string | number | boolean =
      id === "enabled" ? old === "true" : id === "model" ? old : Number(old);
    if (id !== "model" && id !== "enabled" && !Number.isFinite(parsed as number)) return;
    const row = { id: "default", [id]: parsed, updated_at: now } as unknown as never;
    await supabaseAdmin.from("ai_settings").upsert(row, { onConflict: "id" });
    return;
  }
  if (kind === "mix") {
    const [a, b] = id.split("+").sort();
    if (!a || !b) return;
    let prev: Record<string, unknown> | null = null;
    try {
      prev = old ? (JSON.parse(old) as Record<string, unknown>) : null;
    } catch {
      prev = null;
    }
    if (prev && typeof prev.level === "string") {
      await supabaseAdmin.from("interaction_overrides").upsert(
        {
          slug_a: a,
          slug_b: b,
          level: prev.level,
          reason: String(prev.reason ?? ""),
          mechanism: (prev.mechanism as string | null) ?? null,
          expert: (prev.expert as string | null) ?? null,
          updated_at: now,
        } as never,
        { onConflict: "slug_a,slug_b" },
      );
    } else {
      await supabaseAdmin.from("interaction_overrides").delete().eq("slug_a", a).eq("slug_b", b);
    }
    return;
  }
  if (kind === "substanz") {
    const [rawSlug, field] = id.split(".");
    const slug = canonicalSubstanceSlug(rawSlug);
    const { data } = await supabaseAdmin
      .from("substance_overrides")
      .select("patch")
      .eq("slug", slug)
      .maybeSingle();
    const patch = { ...((data?.patch ?? {}) as Record<string, string>) };
    if (old) patch[field] = old;
    else delete patch[field];
    await supabaseAdmin
      .from("substance_overrides")
      .upsert({ slug, patch, updated_at: now }, { onConflict: "slug" });
    return;
  }
  if (kind === "ki") {
    try {
      const prev = JSON.parse(old || "{}") as Record<string, string>;
      await supabaseAdmin
        .from("ai_settings")
        .upsert({ id: "default", ...prev, updated_at: now }, { onConflict: "id" });
    } catch {
      /* ignore */
    }
  }
}
