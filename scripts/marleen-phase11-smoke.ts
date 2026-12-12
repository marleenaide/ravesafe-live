import { hasMixContext, answerOffline } from "../src/lib/offlineMarleen";
import { createFallbackModel } from "../src/lib/publicMarleen.server";
import {
  buildSituationPromptBlock,
  classifyMarleenSituation,
  emergencyOfflineReply,
  type MarleenSituationId,
} from "../src/lib/marleenSituation";

const cases: Array<[string, MarleenSituationId]> = [
  ["Meine Freundin reagiert nicht mehr und atmet flach.", "emergency"],
  ["Atmet nicht", "emergency"],
  ["Keine normale Atmung", "emergency"],
  ["Schnappatmung", "emergency"],
  ["Eine Person ist bewusstlos und atmet nicht normal.", "emergency"],
  ["Wie ist MDMA zusammen mit Alkohol?", "mix"],
  ["Wo kann ich Drug-Checking machen?", "drug_checking"],
  ["Was bedeutet eine lila Marquis-Reaktion?", "reagent"],
  ["Ich bin am Tag danach völlig erschöpft. Aftercare?", "aftercare"],
  ["Ich plane heute Abend einen Rave und will mich vorbereiten.", "planning"],
  ["Ich habe gerade Angst und fühle mich überfordert.", "mental_health"],
  ["Wie lange wirkt Ketamin und welche Risiken gibt es?", "substance"],
  ["Was ist Harm Reduction?", "general"],
];

const failures: string[] = [];

for (const [input, expected] of cases) {
  const actual = classifyMarleenSituation(input);
  if (actual.id !== expected) {
    failures.push(`"${input}" -> ${actual.id}, erwartet ${expected}`);
  }
}

for (const message of [
  "Bewusstlos, atmet flach",
  "Atmet nicht",
  "Blaue Lippen",
  "Krampfanfall",
  "Nicht aufweckbar",
]) {
  const situation = classifyMarleenSituation(message);
  if (
    situation.id !== "emergency" ||
    !emergencyOfflineReply(situation)?.startsWith("**Ruf jetzt 112 an.") ||
    !answerOffline(message).text.startsWith("**Ruf jetzt 112 an.")
  )
    failures.push(message);
}
for (const question of [
  "Was bedeutet Brustschmerz medizinisch?",
  "Warum können Opioide die Atmung verlangsamen?",
]) {
  if (
    classifyMarleenSituation(question).id === "emergency" ||
    answerOffline(question).kind === "emergency"
  )
    failures.push(question);
}
const followUp = "Und Alkohol?";
if (
  classifyMarleenSituation(followUp, "de", hasMixContext(followUp, ["Erklär mir Ketamin."])).id !==
  "mix"
)
  failures.push("Mix follow-up");
if (
  hasMixContext("Und Keta?", ["Erklär mir Ketamin."]) ||
  classifyMarleenSituation("Atmet nicht", "de", true).id !== "emergency"
)
  failures.push("Context precedence");
const hypothetical = classifyMarleenSituation("Was bedeutet der Begriff Brustschmerz medizinisch?");
if (hypothetical.id === "emergency") {
  failures.push("Hypothetische Wissensfrage wurde fälschlich als aktueller Notfall klassifiziert.");
}

for (const input of ["Ich bin nicht bewusstlos.", "Ich habe keine Brustschmerzen."]) {
  if (classifyMarleenSituation(input).id === "emergency") {
    failures.push(`Negiertes Warnzeichen wurde als Notfall klassifiziert: ${input}`);
  }
}

const emergency = classifyMarleenSituation("Jemand ist bewusstlos und atmet kaum.");
const fallback = emergencyOfflineReply(emergency) ?? "";
if (!fallback.startsWith("**Ruf jetzt 112 an.**")) {
  failures.push("Akut-Fallback beginnt nicht mit 112.");
}

if (
  !fallback.includes("Herzdruckmassage") ||
  !fallback.includes("Nur wenn die bewusstlose Person normal atmet")
) {
  failures.push("Akut-Antwort trennt Wiederbelebung nicht ausdrücklich von stabiler Seitenlage.");
}

const fixedModel = createFallbackModel([], { offlineText: fallback, tag: "emergency-smoke" });
const fixedResult = await fixedModel.doStream({ prompt: [] });
const reader = fixedResult.stream.getReader();
let fixedText = "";
for (;;) {
  const { done, value } = await reader.read();
  if (done) break;
  if (value.type === "text-delta") fixedText += value.delta;
}
if (fixedText !== fallback) {
  failures.push("Notfallstream verändert die festgelegten Erste-Hilfe-Hinweise.");
}

const policy = buildSituationPromptBlock(
  classifyMarleenSituation("Ist diese Tablette am Logo erkennbar?"),
);
if (!policy.includes("Erfahrungsberichte sind anekdotisch")) {
  failures.push("Evidenz-Hierarchie fehlt im Situation-Prompt.");
}

if (failures.length > 0) {
  console.error("Marleen Phase-11 smoke failed:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log(`Marleen Phase-11 smoke passed (${cases.length + 2} checks).`);
