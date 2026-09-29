import {
  buildSituationPromptBlock,
  classifyMarleenSituation,
  emergencyOfflineReply,
  type MarleenSituationId,
} from "../src/lib/marleenSituation";

const cases: Array<[string, MarleenSituationId]> = [
  ["Meine Freundin reagiert nicht mehr und atmet flach.", "emergency"],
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

for (const input of ["Bewusstlos, atmet flach", "Atmet nicht", "Blaue Lippen", "Krampfanfall", "Nicht aufweckbar"]) {
  if (classifyMarleenSituation(input).id !== "emergency") failures.push(`Direkte Red Flag nicht erkannt: ${input}`);
}
for (const input of ["Was bedeutet Brustschmerz medizinisch?", "Warum können Opioide die Atmung verlangsamen?"]) {
  if (classifyMarleenSituation(input).id === "emergency") failures.push(`Wissensfrage fälschlich eskaliert: ${input}`);
}
if (classifyMarleenSituation("Erklär mir Ketamin. Und Alkohol?").id !== "mix") {
  failures.push("Impliziter Mischkonsum-Follow-up wurde nicht als Mix erkannt.");
}

for (const [input, expected] of cases) {
  const actual = classifyMarleenSituation(input);
  if (actual.id !== expected) {
    failures.push(`"${input}" -> ${actual.id}, erwartet ${expected}`);
  }
}

const hypothetical = classifyMarleenSituation("Was bedeutet der Begriff Brustschmerz medizinisch?");
if (hypothetical.id === "emergency") {
  failures.push("Hypothetische Wissensfrage wurde fälschlich als aktueller Notfall klassifiziert.");
}

const emergency = classifyMarleenSituation("Jemand ist bewusstlos und atmet kaum.");
const fallback = emergencyOfflineReply(emergency) ?? "";
if (!fallback.startsWith("**Ruf jetzt 112 an.**")) {
  failures.push("Akut-Fallback beginnt nicht mit 112.");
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
