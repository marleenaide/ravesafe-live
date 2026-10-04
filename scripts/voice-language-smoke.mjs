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

console.log("Marleen live voice language propagation checks passed.");
