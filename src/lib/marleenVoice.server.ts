/**
 * Echtzeit-Sprachmodus mit Google Gemini Live (Free Tier). Server-only.
 *
 * Der Browser bekommt nie den GEMINI_API_KEY, sondern ein kurzlebiges,
 * einmal nutzbares Ephemeral Token, dessen Konfiguration (Modell, System-
 * Prompt mit Sicherheitsregeln, Stimme, Tools) serverseitig festgeschrieben
 * ist und vom Client nicht geändert werden kann.
 */
import { GoogleGenAI, Modality, Type } from "@google/genai";
import { AI_PERSONA_BLOCK } from "@/lib/aiConfig";
import { SAFETY_RULES_BLOCK, SAFETY_RULES_BLOCK_EN } from "@/lib/safetyRules";
import { responseLanguageBlock, type ResponseLanguage } from "@/lib/language";
import { geminiKey } from "@/lib/geminiTts.server";

/** Live-Modelle in Fallback-Reihenfolge (alle im Free Tier verfügbar). */
export const GEMINI_LIVE_MODELS = [
  "gemini-3.1-flash-live-preview",
  "gemini-2.5-flash-native-audio-latest",
  "gemini-2.5-flash-native-audio-preview-12-2025",
];
export const GEMINI_LIVE_VOICE = "Aoede";

export const VOICE_TOOL_NAME = "wissen_suchen";

const VOICE_SYSTEM_PROMPT = `${AI_PERSONA_BLOCK}

Du bist im SPRACHMODUS der App "RaveSafe" und sprichst live mit der Person.
- Sprich immer Deutsch, warm, ruhig, natürlich. Maximal 2–4 kurze Sätze pro Antwort, keine Aufzählungen, keine Links, kein Markdown.
- Komm sofort zum Punkt. Wenn mehr Details nötig sind, biete kurz an, mehr zu erzählen.
- Für jede Sachfrage zu Substanzen, Wirkung, Dosierungsbereichen, Risiken, Mischkonsum oder Safer Use rufst du ZUERST das Tool "${VOICE_TOOL_NAME}" auf und stützt dich auf das Ergebnis. Erfinde nichts; wenn das Tool nichts liefert, sag ehrlich, dass die Datenlage dünn ist.
- Wenn das Tool eine PFLICHT-WARNUNG enthält, sprichst du diese Warnung als Erstes klar und unmissverständlich aus.
- Notfall: Wenn jemand bewusstlos ist, schlecht atmet, krampft, Brustschmerzen hat, überhitzt oder an Suizid denkt, sagst du als ERSTES: "Ruf jetzt sofort die 112 an." Danach ruhige Erste-Hilfe-Schritte (stabile Seitenlage, nicht allein lassen, kühlen).
- Keine Tipps zu Beschaffung, Handel oder Herstellung.${SAFETY_RULES_BLOCK}`;

function liveConfig(language: ResponseLanguage = "de") {
  return {
    responseModalities: [Modality.AUDIO],
    speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: GEMINI_LIVE_VOICE } } },
    systemInstruction: {
      parts: [
        {
          text:
            (language === "en"
              ? VOICE_SYSTEM_PROMPT.replace(SAFETY_RULES_BLOCK, SAFETY_RULES_BLOCK_EN)
              : VOICE_SYSTEM_PROMPT) + responseLanguageBlock(language),
        },
      ],
    },
    tools: [
      {
        functionDeclarations: [
          {
            name: VOICE_TOOL_NAME,
            description:
              "Durchsucht die geprüfte RaveSafe-Wissensdatenbank (Substanzen, Wirkung, Risiken, Mischkonsum, Safer Use, Notfall) und liefert passende Fakten sowie feste Sicherheitswarnungen.",
            parameters: {
              type: Type.OBJECT,
              properties: {
                frage: {
                  type: Type.STRING,
                  description: "Die Frage bzw. die genannten Substanzen in eigenen Worten.",
                },
              },
              required: ["frage"],
            },
          },
        ],
      },
    ],
    inputAudioTranscription: {},
    outputAudioTranscription: {},
    contextWindowCompression: { slidingWindow: {} },
    temperature: 0.6,
  };
}

export function hasLiveVoice(): boolean {
  return geminiKey().length > 0;
}

/** Ephemeral Token für Modell Nr. `attempt` der Kette (oder null). */
export async function createLiveToken(
  attempt = 0,
  language: ResponseLanguage = "de",
): Promise<{ token: string; model: string; expiresAt: string } | null> {
  const key = geminiKey();
  if (!key) return null;
  const model = GEMINI_LIVE_MODELS[Math.max(0, Math.min(attempt, GEMINI_LIVE_MODELS.length - 1))];
  const ai = new GoogleGenAI({ apiKey: key, httpOptions: { apiVersion: "v1alpha" } });
  const expireTime = new Date(Date.now() + 30 * 60_000).toISOString();
  const tok = await ai.authTokens.create({
    config: {
      uses: 1,
      expireTime,
      newSessionExpireTime: new Date(Date.now() + 2 * 60_000).toISOString(),
      liveConnectConstraints: { model, config: liveConfig(language) },
      httpOptions: { apiVersion: "v1alpha" },
    },
  });
  if (!tok.name) return null;
  return { token: tok.name, model, expiresAt: expireTime };
}
