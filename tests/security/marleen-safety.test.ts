import { expect, test } from "bun:test";
import {
  classifyMarleenSituation as classify,
  emergencyOfflineReply,
  buildSituationPromptBlock,
  recognizedSubstanceIds,
} from "../../src/lib/marleenSituation";

for (const text of [
  "Bewusstlos, atmet flach",
  "Atmet nicht",
  "Blaue Lippen",
  "Krampfanfall",
  "Nicht aufweckbar",
  "Meine Freundin reagiert nicht mehr und atmet flach.",
  "Was bedeutet Brustschmerz? Jemand atmet nicht.",
]) {
  test(`direct red flag: ${text}`, () => {
    const situation = classify(text);
    expect(situation.id).toBe("emergency");
    expect(emergencyOfflineReply(situation)).toStartWith("**Ruf jetzt 112 an.**");
  });
}

for (const text of [
  "Was bedeutet Brustschmerz medizinisch?",
  "Warum können Opioide die Atmung verlangsamen?",
  "Was ist ein Krampfanfall?",
  "Ich bin nicht bewusstlos.",
  "Ich habe keine Brustschmerzen.",
]) {
  test(`no false escalation: ${text}`, () => expect(classify(text).id).not.toBe("emergency"));
}

test("follow-up can infer a mix from two substances across turns", () => {
  expect(classify("Und Alkohol?", ["Erklär mir Ketamin."]).id).toBe("mix");
});

test("aliases of one substance do not create a false mix", () => {
  expect(recognizedSubstanceIds("Ketamin, Keta").length).toBe(1);
  expect(classify("Ketamin, Keta").id).not.toBe("mix");
});

test("a current emergency beats older mix context", () => {
  expect(classify("Atmet nicht", ["Ketamin und Alkohol"]).id).toBe("emergency");
});

test("evidence and source safety invariants remain explicit", () => {
  const policy = buildSituationPromptBlock(classify("Erklär mir Ketamin"));
  expect(policy).toContain("Erfahrungsberichte sind anekdotisch");
  expect(policy).toContain("Erfinde keine Quellen");
});
