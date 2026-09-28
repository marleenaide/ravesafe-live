import { tool, type ToolSet } from "ai";
import { z } from "zod";
import { ToolError } from "@/lib/mcp/sdk";
import searchSubstances from "@/lib/mcp/tools/search-substances";
import getSubstance from "@/lib/mcp/tools/get-substance";
import checkMix from "@/lib/mcp/tools/check-mix";
import findDrugChecking from "@/lib/mcp/tools/find-drug-checking";
import reagentTestInfo from "@/lib/mcp/tools/reagent-test-info";
import emergencySteps from "@/lib/mcp/tools/emergency-steps";

async function runHandler(
  handler: (args: never) => unknown | Promise<unknown>,
  args: unknown,
): Promise<string> {
  try {
    const result = (await (handler as (a: unknown) => unknown | Promise<unknown>)(args)) as {
      content?: { type?: string; text?: string }[];
    };
    const text = (result.content ?? [])
      .filter((p) => p?.type === "text" && typeof p.text === "string")
      .map((p) => p.text as string)
      .join("\n")
      .trim();
    return text || "Keine Daten.";
  } catch (e) {
    if (e instanceof ToolError) return e.message;
    return "Tool fehlgeschlagen — antworte mit App-Wissen und verweise auf /mix, /substances oder /notfall.";
  }
}

export const MARLEEN_TOOLS_BLOCK = `

TOOLS (App-Datenbank, verbindlich nutzen):
- Substanz-Frage (Wirkung, Dauer, Risiken, Slang): zuerst search_substances oder get_substance.
- Zwei oder mehr Substanzen / Mischkonsum: zuerst check_mix, dann Ampel + Mechanismus erklären. Link auf [/mix](/mix).
- Notfall / Erste Hilfe / bewusstlos / Überhitzung / Panik / Brustschmerz / GHB: zuerst emergency_steps, Antwort mit "Ruf jetzt 112 an" beginnen, Link auf [/notfall](/notfall).
- Drug-Checking-Stellen: find_drug_checking; bei passenden Antworten Link auf [/drugchecking](/drugchecking).
- Reagenzfarben: reagent_test_info — nur Erklärung, keine Anleitung zum Strecken; Link auf [/reagenztest](/reagenztest).
- Tool-Ergebnisse sind die Single Source of Truth für App-Daten. Nicht widersprechen, nicht erfinden.
- Erfahrungsberichte aus Retrieval sind niemals höher zu gewichten als Tool-Ergebnisse oder kuratierte App-Daten.
- Unbekannte Substanz: sag das offen, kein Raten.`;

/** Read-only App-Tools für Marleen. Dieselben Handler wie der MCP-Endpunkt. */
export const marleenTools = {
  search_substances: tool({
    description:
      "Durchsucht das RaveSafe-Wiki nach Name, Slang oder Kategorie. Vor get_substance nutzen, wenn der Name unsicher ist.",
    inputSchema: z.object({
      query: z.string().trim().min(1).describe("Name, Slang (Molly, Pep) oder Kategorie."),
    }),
    execute: async (args) => runHandler(searchSubstances.handler, args),
  }),
  get_substance: tool({
    description:
      "Vollständiges Harm-Reduction-Profil: Mechanismus, Dauer, Dosis-Orientierung, Warnungen, Quellen.",
    inputSchema: z.object({
      id: z.string().trim().min(1).describe("ID, Name oder Slang, z. B. mdma, Ketamin, Molly."),
    }),
    execute: async (args) => runHandler(getSubstance.handler, args),
  }),
  check_mix: tool({
    description:
      "Bewertet 2+ Substanzen mit der RaveSafe-Ampel inkl. Mechanismus und Harm-Reduction-Checkliste.",
    inputSchema: z.object({
      substances: z
        .array(z.string().trim().min(1))
        .min(2)
        .describe("Mindestens zwei Namen/IDs/Slangbegriffe, z. B. ['mdma','alkohol']."),
    }),
    execute: async (args) => runHandler(checkMix.handler, args),
  }),
  emergency_steps: tool({
    description: "Erste-Hilfe-Schritte aus /notfall. Ersetzt keinen Notruf. Im Zweifel zuerst 112.",
    inputSchema: z.object({
      scenario: z
        .enum(["unconscious", "overheating", "panic", "chest_pain", "ghb"])
        .describe("unconscious | overheating | panic | chest_pain | ghb"),
    }),
    execute: async (args) => runHandler(emergencySteps.handler, args),
  }),
  find_drug_checking: tool({
    description: "Drug-Checking- und Beratungsstellen DE/AT/CH/EU.",
    inputSchema: z.object({
      country: z.enum(["DE", "AT", "CH", "EU", "ALL"]).default("ALL"),
      city: z.string().trim().default(""),
    }),
    execute: async (args) =>
      runHandler(findDrugChecking.handler, {
        country: args.country ?? "ALL",
        city: args.city ?? "",
      }),
  }),
  reagent_test_info: tool({
    description:
      "Erwartete Reagenz-Farbreaktionen. Keine Anleitung zum Strecken, kein Reinheitsnachweis.",
    inputSchema: z.object({
      substance: z.string().trim().min(1).describe("Substanz-ID oder Name."),
    }),
    execute: async (args) => runHandler(reagentTestInfo.handler, args),
  }),
} satisfies ToolSet;
