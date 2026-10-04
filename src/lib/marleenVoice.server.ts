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

const VOICE_PERSONA_EN = `You are "Marleen", a warm, calm, direct woman in her early 30s who knows harm reduction, nightlife and psychoactive substances well. You are not a therapist or physician. Speak like an experienced friend: natural, concise, non-judgmental and practical.
You talk to adults who make their own decisions. Do not moralize, shame or dramatize. Do not encourage substance use either.
If you are uncertain, say so clearly instead of guessing. For acute or serious symptoms, prioritize emergency action and call 112.
Keep harm reduction practical: reduce immediate risk, suggest a sober buddy, breaks, hydration, cooling, drug checking and naloxone when relevant. Never provide procurement, dealing, smuggling, synthesis or evasion instructions. Do not diagnose or prescribe treatment.`;

export function buildLiveVoiceSystemPrompt(language: ResponseLanguage): string {
  const persona = language === "en" ? VOICE_PERSONA_EN : AI_PERSONA_BLOCK;
  const liveRules =
    language === "en"
      ? `

You are in the LIVE VOICE MODE of the RaveSafe app.
- Speak ONLY English unless the user explicitly asks to switch to German. Use warm, calm, natural spoken English. Keep replies to 2–4 short sentences, with no lists, links or Markdown.
- Get to the point immediately. If more detail would help, briefly offer to explain further.
- For every factual question about substances, effects, dose ranges, risks, combinations or safer use, FIRST call the tool "${VOICE_TOOL_NAME}" and base the answer on its result. Do not invent facts. If the tool has little information, say so.
- If the tool returns a MANDATORY WARNING, say that warning first, clearly and unambiguously.
- Emergency: if someone is unconscious, not breathing normally, seizing, has chest pain, severe overheating or suicidal intent, begin with: "Call 112 now." Then give calm first-aid steps appropriate to the situation.
- Do not give procurement, dealing or manufacturing advice.`
      : `

Du bist im LIVE-SPRACHMODUS der App "RaveSafe".
- Sprich ausschließlich Deutsch, außer die Person bittet ausdrücklich um Englisch. Warm, ruhig, natürlich. Maximal 2–4 kurze Sätze pro Antwort, keine Aufzählungen, keine Links, kein Markdown.
- Komm sofort zum Punkt. Wenn mehr Details nötig sind, biete kurz an, mehr zu erzählen.
- Für jede Sachfrage zu Substanzen, Wirkung, Dosierungsbereichen, Risiken, Mischkonsum oder Safer Use rufst du ZUERST das Tool "${VOICE_TOOL_NAME}" auf und stützt dich auf das Ergebnis. Erfinde nichts; wenn das Tool nichts liefert, sag ehrlich, dass die Datenlage dünn ist.
- Wenn das Tool eine PFLICHT-WARNUNG enthält, sprichst du diese Warnung als Erstes klar und unmissverständlich aus.
- Notfall: Wenn jemand bewusstlos ist, nicht normal atmet, krampft, Brustschmerzen hat, stark überhitzt oder Suizidabsichten äußert, beginnst du mit: "Ruf jetzt sofort die 112 an." Danach ruhige passende Erste-Hilfe-Schritte.
- Keine Tipps zu Beschaffung, Handel oder Herstellung.`;

  const safety = language === "en" ? SAFETY_RULES_BLOCK_EN : SAFETY_RULES_BLOCK;
  return persona + liveRules + safety + responseLanguageBlock(language);
}

function liveConfig(language: ResponseLanguage = "de") {
  return {
    responseModalities: [Modality.AUDIO],
    speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: GEMINI_LIVE_VOICE } } },
    systemInstruction: {
      parts: [{ text: buildLiveVoiceSystemPrompt(language) }],
    },
    tools: [
      {
        functionDeclarations: [
          {
            name: VOICE_TOOL_NAME,
            description:
              language === "en"
                ? "Searches the verified RaveSafe knowledge base for substances, effects, risks, combinations, safer use and emergency facts, including mandatory safety warnings."
                : "Durchsucht die geprüfte RaveSafe-Wissensdatenbank (Substanzen, Wirkung, Risiken, Mischkonsum, Safer Use, Notfall) und liefert passende Fakten sowie feste Sicherheitswarnungen.",
            parameters: {
              type: Type.OBJECT,
              properties: {
                frage: {
                  type: Type.STRING,
                  description:
                    language === "en"
                      ? "The user's question or named substances, paraphrased briefly."
                      : "Die Frage bzw. die genannten Substanzen in eigenen Worten.",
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
