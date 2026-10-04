import { createFileRoute } from "@tanstack/react-router";
import { SAFETY_RULES_BLOCK, SAFETY_RULES_BLOCK_EN, dangerousMixBlock } from "@/lib/safetyRules";
import {
  resolveResponseLanguage,
  responseLanguageBlock,
  type ResponseLanguage,
} from "@/lib/language";
import { classifyMarleenSituation } from "@/lib/marleenSituation";
import { guardRequestPersistent } from "@/lib/apiGuard";
import { resolveGroqApiKey } from "@/lib/resolveAiKey.server";
import { getAiGatewayConfig } from "@/lib/ai-gateway";
import {
  AllProvidersFailedError,
  buildProviderChain,
  chatCompletionWithFallback,
} from "@/lib/aiProviders.server";

const SYSTEM_PROMPT = `Du bist Marleen, eine ruhige, evidenzbasierte Harm-Reduction-Begleiterin in der App "RaveSafe".
Eine Person beschreibt eine akute Situation auf einem Rave / im Konsumkontext. Sie ist (noch) kein medizinischer Notfall — sonst würden wir sofort 112 sagen.

Deine Aufgabe: erstelle eine kurze, beruhigende, sehr konkrete Erste-Hilfe-Antwort im JSON-Format des Tools "akut_advice".

Regeln:
- Sprich Deutsch, du-Form, ruhig, nicht moralisierend, nicht alarmistisch.
- 3 bis 5 Schritte. Jeder Schritt ein einzelner, sofort umsetzbarer Satz. Reihenfolge = was zuerst hilft.
- "title": kurz, max. 6 Wörter, ohne Anführungszeichen.
- "subtitle": ein halber Satz, beruhigend, max. 60 Zeichen.
- "deeper": 1–3 Sätze Hintergrund (Physiologie/Pharmakologie/Setting-Effekt). Nur Fakten, kein Geschwafel. Optional weglassen, wenn es nichts Substanzielles zu sagen gibt.
- "redFlags": optionale Liste von Warnzeichen, bei denen die Person wirklich 112 rufen soll. Maximal 4 kurze Punkte. Nur aufnehmen, wenn die Situation das hergibt.
- KEINE Dosierungs-Empfehlungen, keine Medikamenten-Empfehlungen außer Wasser/Elektrolyte/Naloxon (wenn klar Opioid-Kontext).
- KEINE Diagnosen.
- Wenn die Beschreibung nach echtem Notfall klingt (Bewusstlosigkeit, Krampf, blaue Lippen, Atemstillstand, Brustschmerz, sehr hohes Fieber): erster Schritt MUSS lauten "Ruf jetzt 112 an — Schweigepflicht gilt." und redFlags ausführlich.
- Wenn die Eingabe nichts mit der Situation zu tun hat oder leer ist, gib einen sanften Default-Schritt-Plan ("durchatmen, Reize runter, Wasser, Person ansprechen").`;

const TOOL = {
  type: "function" as const,
  function: {
    name: "akut_advice",
    description:
      "Strukturierte Erste-Hilfe-Antwort für eine akute, nicht-lebensbedrohliche Situation.",
    parameters: {
      type: "object",
      properties: {
        title: { type: "string", description: "Kurze Überschrift, max. 6 Wörter." },
        subtitle: { type: "string", description: "Beruhigender Halbsatz, max. 60 Zeichen." },
        steps: {
          type: "array",
          minItems: 3,
          maxItems: 5,
          items: { type: "string" },
          description: "Konkrete, sofort umsetzbare Schritte in Reihenfolge.",
        },
        deeper: {
          type: "string",
          description: "1–3 Sätze Hintergrund, optional.",
        },
        redFlags: {
          type: "array",
          maxItems: 4,
          items: { type: "string" },
          description: "Warnzeichen, bei denen 112 gerufen werden muss.",
        },
      },
      required: ["title", "subtitle", "steps"],
      additionalProperties: false,
    },
  },
};

type Body = {
  scenario?: unknown;
  customText?: unknown;
  language?: unknown;
  mode?: unknown;
};

const PRESETS: Record<string, string> = {
  overwhelm:
    "Mir wird gerade alles zu viel — zu laut, zu hell, zu viele Leute. Ich bin nicht in Lebensgefahr, aber ich brauche Schritte, um runterzukommen.",
  bad_trip:
    "Ich habe einen schlechten Trip / starke Angst nach Psychedelikum oder Dissoziativum. Bewusstsein klar, aber ich erlebe Panik / verzerrte Wahrnehmung.",
  comedown:
    "Comedown / Crash nach Stimulanzien (z. B. MDMA, Speed). Erschöpft, leer, frösteln, Stimmung im Keller.",
  hot: "Mir ist sehr heiß und schwindelig auf der Tanzfläche, ich schwitze stark, Herz rast.",
  cold: "Mir ist plötzlich kalt, ich zittere und fühle mich schwach. Ich bin noch klar ansprechbar.",
  someone_unwell:
    "Eine Freundin / ein Freund neben mir geht es nicht gut — wirkt verwirrt, blass, weniger ansprechbar als sonst, atmet aber.",
  cant_sleep:
    "Ich komme nach dem Konsum nicht runter und nicht zur Ruhe, will eigentlich schlafen.",
};

/**
 * Feste Warnzeichen pro Szenario — unabhängig davon, was das Modell liefert.
 * So fehlen die 112-Kriterien nie, auch wenn die KI sie weglässt.
 */
const FIXED_RED_FLAGS: Record<string, string[]> = {
  hot: [
    "Verwirrt, torkelt oder kaum ansprechbar",
    "Heiße, trockene oder rote Haut, Krampf",
    "Brustschmerz oder Herzrasen, das in Ruhe nicht nachlässt",
  ],
  cold: [
    "Blaue oder graue Lippen, flache oder langsame Atmung",
    "Kaum noch wach zu halten oder nicht ansprechbar",
  ],
  someone_unwell: [
    "Reagiert nicht auf Ansprechen oder Rütteln",
    "Atmet nicht normal, schnarcht/röchelt, blaue Lippen",
    "Krampfanfall, Brustschmerz oder sehr heiße Haut",
  ],
  bad_trip: [
    "Krampf, Bewusstlosigkeit oder Atemnot",
    "Gefahr für sich oder andere, Suizidgedanken",
    "Sehr hohe Temperatur, Muskelzucken und Verwirrtheit",
  ],
  overwhelm: ["Brustschmerz, Atemnot oder Ohnmacht"],
  comedown: ["Brustschmerz, Krampf oder starke Verwirrtheit", "Suizidgedanken"],
  cant_sleep: ["Herzrasen oder Brustschmerz in Ruhe", "Krampf oder Verwirrtheit"],
};
const DEFAULT_RED_FLAGS = [
  "Bewusstlos, Krampf oder Atemnot",
  "Brustschmerz oder sehr heiße, verwirrte Person",
];

function withRedFlags(
  parsed: unknown,
  scenarioKey: string,
  language: ResponseLanguage = "de",
): unknown {
  if (!parsed || typeof parsed !== "object") return parsed;
  const p = parsed as { redFlags?: unknown };
  const fromAi = Array.isArray(p.redFlags)
    ? p.redFlags.filter((x): x is string => typeof x === "string" && x.trim().length > 0)
    : [];
  const fixed =
    language === "en"
      ? (FIXED_RED_FLAGS_EN[scenarioKey] ?? DEFAULT_RED_FLAGS_EN)
      : (FIXED_RED_FLAGS[scenarioKey] ?? DEFAULT_RED_FLAGS);
  const seen = new Set<string>();
  const merged = [...fixed, ...fromAi].filter((f) => {
    const k = f.toLowerCase().slice(0, 24);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  return { ...p, redFlags: merged.slice(0, 5) };
}

export const Route = createFileRoute("/api/akut-coach")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) => {
        const blocked = await guardRequestPersistent(request, {
          name: "akut-coach",
          maxBytes: 16_000,
          limit: 10,
          windowMs: 60_000,
          dailyLimit: 120,
          globalDailyLimit: 5_000,
        });
        if (blocked) return blocked;
        try {
          const body = (await request.json()) as Body;
          const responseLanguage = resolveResponseLanguage(
            body.language,
            typeof body.customText === "string" ? body.customText : "",
          );
          const situation = classifyMarleenSituation(
            typeof body.customText === "string" ? body.customText.slice(0, 600) : "",
            responseLanguage,
          );
          if (situation.id === "emergency")
            return Response.json(emergencyAdvice(responseLanguage), {
              headers: { "Cache-Control": "no-store" },
            });
          const groqKey = await resolveGroqApiKey();
          const gateway = getAiGatewayConfig();
          if (!groqKey && !gateway) {
            return new Response("Missing AI provider key", { status: 500 });
          }

          const sanitize = (v: unknown, max: number) =>
            typeof v === "string"
              ? v.replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, "").slice(0, max)
              : "";

          const scenarioKey = sanitize(body.scenario, 64);
          const custom = sanitize(body.customText, 600);
          const mode =
            body.mode === "expert" ? "expert" : body.mode === "extended" ? "extended" : "basic";

          let userPrompt: string;
          if (custom.trim().length > 0) {
            userPrompt = `Eigene Beschreibung der Situation:\n\n${custom.trim()}`;
          } else if (scenarioKey && PRESETS[scenarioKey]) {
            userPrompt = `Vorgefertigtes Szenario "${scenarioKey}":\n\n${PRESETS[scenarioKey]}`;
          } else {
            return new Response(JSON.stringify({ error: "scenario or customText required" }), {
              status: 400,
              headers: { "Content-Type": "application/json" },
            });
          }

          const modeHint =
            mode === "basic"
              ? "\n\nAntwort-Tiefe = BASIS: kurze Sätze, Alltagssprache, kein Fachjargon. 'deeper' nur wenn es wirklich hilft."
              : mode === "extended"
                ? "\n\nAntwort-Tiefe = MEHR: Mechanismus / Setting-Effekt darf in 'deeper' kurz erklärt werden."
                : "\n\nAntwort-Tiefe = EXPERTE: 'deeper' darf pharmakologisch / physiologisch konkret werden (Rezeptoren, Vagus, Sympathikus, Halbwertszeit).";

          // Kaskade über alle verfügbaren Groq-Modelle, dann Gemini (alles kostenlos).
          const attempts = await buildProviderChain();
          if (attempts.length === 0) {
            return new Response(JSON.stringify({ error: "unavailable" }), {
              status: 503,
              headers: { "Content-Type": "application/json" },
            });
          }
          const toolArgs = (json: { choices?: { message?: { tool_calls?: unknown[] } }[] }) =>
            (
              json.choices?.[0]?.message?.tool_calls?.[0] as
                { function?: { arguments?: string } } | undefined
            )?.function?.arguments;
          let args: string | undefined;
          try {
            const r = await chatCompletionWithFallback(
              {
                messages: [
                  {
                    role: "system",
                    content:
                      SYSTEM_PROMPT +
                      (responseLanguage === "en" ? SAFETY_RULES_BLOCK_EN : SAFETY_RULES_BLOCK) +
                      dangerousMixBlock(userPrompt, responseLanguage) +
                      modeHint +
                      responseLanguageBlock(responseLanguage),
                  },
                  { role: "user", content: userPrompt },
                ],
                tools: [TOOL],
                tool_choice: { type: "function", function: { name: "akut_advice" } },
                max_tokens: 1500,
              },
              {
                attempts,
                timeoutMs: 20_000,
                tag: "akut-coach",
                accept: (json) => {
                  const a = toolArgs(json);
                  if (!a) return false;
                  try {
                    JSON.parse(a);
                    return true;
                  } catch {
                    return false;
                  }
                },
              },
            );
            args = toolArgs(r.json);
          } catch (e) {
            if (e instanceof AllProvidersFailedError) {
              const status = e.detail.status === 429 ? 429 : 503;
              return new Response(
                JSON.stringify({ error: status === 429 ? "rate_limit" : "unavailable" }),
                { status, headers: { "Content-Type": "application/json" } },
              );
            }
            throw e;
          }
          if (!args) {
            return new Response(JSON.stringify({ error: "no_tool_call" }), {
              status: 500,
              headers: { "Content-Type": "application/json" },
            });
          }
          let parsed: unknown;
          try {
            parsed = JSON.parse(args);
          } catch {
            return new Response(JSON.stringify({ error: "invalid_json" }), {
              status: 500,
              headers: { "Content-Type": "application/json" },
            });
          }

          return new Response(JSON.stringify(withRedFlags(parsed, scenarioKey, responseLanguage)), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        } catch (e) {
          console.error("[akut-coach] error", e);
          return new Response(JSON.stringify({ error: "server_error" }), {
            status: 500,
            headers: { "Content-Type": "application/json" },
          });
        }
      },
    },
  },
});

const FIXED_RED_FLAGS_EN: Record<string, string[]> = {
  hot: [
    "Confused, staggering or barely responsive",
    "Hot, dry or red skin; seizure",
    "Chest pain or racing heart that does not settle at rest",
  ],
  cold: ["Blue or grey lips; shallow or slow breathing", "Hard to keep awake or unresponsive"],
  someone_unwell: [
    "Does not respond to speech or gentle shaking",
    "Not breathing normally, snoring/gurgling or blue lips",
    "Seizure, chest pain or very hot skin",
  ],
  bad_trip: [
    "Seizure, unconsciousness or difficulty breathing",
    "Risk of harm to self or others; suicidal thoughts",
    "Very high temperature, muscle twitching and confusion",
  ],
  overwhelm: ["Chest pain, difficulty breathing or fainting"],
  comedown: ["Chest pain, seizure or severe confusion", "Suicidal thoughts"],
  cant_sleep: ["Racing heart or chest pain at rest", "Seizure or confusion"],
};
const DEFAULT_RED_FLAGS_EN = [
  "Unconsciousness, seizure or difficulty breathing",
  "Chest pain or a very hot, confused person",
];
function emergencyAdvice(language: ResponseLanguage) {
  return language === "en"
    ? {
        title: "Call 112 now",
        subtitle: "Stay with the person.",
        steps: [
          "Call 112 now and follow the dispatcher.",
          "If unconscious and not breathing normally, including gasping, start CPR with chest compressions immediately.",
          "Ask someone to get an AED and follow its instructions.",
          "Only if unconscious and breathing normally: use the recovery position and keep checking breathing.",
          "Do not give food or drink and do not leave the person alone.",
        ],
        redFlags: DEFAULT_RED_FLAGS_EN,
      }
    : {
        title: "Ruf jetzt 112 an",
        subtitle: "Bleib bei der Person.",
        steps: [
          "Ruf jetzt 112 an und folge den Anweisungen der Leitstelle.",
          "Wenn die Person bewusstlos ist und nicht normal atmet, auch bei Schnappatmung: sofort Herzdruckmassage beginnen.",
          "Lass einen AED holen und folge seinen Ansagen.",
          "Nur bei Bewusstlosigkeit mit normaler Atmung: stabile Seitenlage und Atmung laufend prüfen.",
          "Nichts zu essen oder zu trinken geben und die Person nicht allein lassen.",
        ],
        redFlags: DEFAULT_RED_FLAGS,
      };
}
