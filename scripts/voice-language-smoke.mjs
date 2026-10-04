import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildLiveVoiceSystemPrompt } from "../src/lib/marleenVoice.server";

const english = buildLiveVoiceSystemPrompt("en");
const german = buildLiveVoiceSystemPrompt("de");

assert.match(english, /Speak ONLY English/);
assert.match(english, /Call 112 now/);
assert.doesNotMatch(english, /Sprich immer Deutsch/);
assert.doesNotMatch(english, /Antworten auf Deutsch/);
assert.doesNotMatch(english, /natürliches Deutsch/);

assert.match(german, /Sprich ausschließlich Deutsch/);
assert.match(german, /Ruf jetzt sofort die 112 an/);

const voiceMode = readFileSync(new URL("../src/components/VoiceMode.tsx", import.meta.url), "utf8");
assert.match(voiceMode, /voice: true, language/);
assert.match(voiceMode, /\/api\/stt\?language=\$\{language\}/);
assert.match(voiceMode, /language === "en" \? "en-US" : "de-DE"/);
assert.match(voiceMode, /new GeminiLiveVoice\([\s\S]*language,[\s\S]*\);/);
assert.match(voiceMode, /new SpeechQueue\([\s\S]*language,[\s\S]*\);/);

const chatApi = readFileSync(new URL("../src/routes/api/chat.ts", import.meta.url), "utf8");
assert.match(chatApi, /const VOICE_BLOCK_EN/);
assert.match(chatApi, /Respond in English unless the user explicitly asks to switch languages/);
assert.match(chatApi, /responseLanguage === "en"[\s\S]*VOICE_BLOCK_EN/);

const chatPage = readFileSync(new URL("../src/routes/chat.tsx", import.meta.url), "utf8");
assert.match(chatPage, /profile: profileSummary \|\| undefined, language/);
assert.match(chatPage, /language === "en" \? "en-US" : "de-DE"/);
assert.match(chatPage, /Start live voice conversation with Marleen/);

console.log("Marleen live voice language propagation checks passed.");
