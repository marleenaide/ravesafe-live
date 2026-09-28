export const ALLOWED_ZONE = [
  { label: "Lange Texte (Studio)", hint: "Start, About, Chat-Hinweis, Mix-Lead …" },
  { label: "Kurze Texte", hint: "Buttons und Labels" },
  { label: "Seiten an/aus", hint: "außer Notfall/Akut" },
  { label: "Design-Tokens", hint: "Farbe, Rundung — Low Risk" },
];

export const FORBIDDEN_ZONE = [
  { label: "112 / Seitenlage / Naloxon", hint: "Notfall-Ablauf bleibt Code" },
  { label: "Mix-Ampel und Paare", hint: "keine freien Kombi-Texte" },
  { label: "Zugang & Secrets", hint: "Gerätelink, Token, Passkey" },
  { label: "Direkt auf main ohne Freigabe", hint: "erst Vorschlag, dann Ja" },
];

export const COPILOT_ANSWER_SHAPE =
  "1 Verstanden: …\n2 Vorschlag: Feld, vorher → nachher, Wirkung auf Live\n3 Du musst: nichts / bestätigen / selbst im Studio";

export function checkPathForTarget(target: string): string {
  if (target.startsWith("content.") || target.includes("home")) return "/";
  if (target.includes("about")) return "/about";
  if (target.includes("chat") || target.startsWith("ki")) return "/chat";
  if (target.includes("mix")) return "/mix";
  if (target.includes("notfall")) return "/notfall";
  return "/";
}
