export type ResponseLanguage = "de" | "en";
export function normalizeLanguage(value: unknown): ResponseLanguage {
  return value === "en" ? "en" : "de";
}
export function requestedLanguage(text: string): ResponseLanguage | null {
  const value = String(text ?? "").slice(-8000);
  const patterns: Array<[ResponseLanguage, RegExp]> = [
    [
      "en",
      /\b(?:auf\s+englisch|in\s+english|(?:english|englisch)\s+(?:please|bitte)|(?:please\s+)?(?:switch|speak|talk|write|reply|respond|answer|continue)\s+(?:to\s+|in\s+)?english)\b/gi,
    ],
    [
      "de",
      /\b(?:auf\s+deutsch|in\s+german|(?:german|deutsch)\s+(?:please|bitte)|(?:please\s+)?(?:switch|speak|talk|write|reply|respond|answer|continue)\s+(?:to\s+|in\s+)?german)\b/gi,
    ],
  ];
  let requested: ResponseLanguage | null = null;
  let last = -1;
  for (const [language, pattern] of patterns) {
    for (const match of value.matchAll(pattern)) {
      const before = value.slice(Math.max(0, match.index - 24), match.index);
      if (/(?:not|don't|do not|nicht|kein(?:e)?)\s*$/i.test(before)) continue;
      if (match.index > last) {
        requested = language;
        last = match.index;
      }
    }
  }
  if (/^\s*(?:english|englisch)\s*[.!?]?\s*$/i.test(value)) return "en";
  if (/^\s*(?:german|deutsch)\s*[.!?]?\s*$/i.test(value)) return "de";
  return requested;
}
export function resolveResponseLanguage(value: unknown, lastUserText = ""): ResponseLanguage {
  return requestedLanguage(lastUserText) ?? normalizeLanguage(value);
}
export function responseLanguageBlock(language: ResponseLanguage): string {
  return language === "en"
    ? '\n\nRESPONSE LANGUAGE: English. All user-facing text, spoken replies, headings and link labels must be in English. Translate German source material and tool results faithfully; preserve numbers, units, substance identifiers, evidence, uncertainty and safety warnings. Earlier German-language style instructions specify tone, not the response language. In an emergency begin with "Call 112 now." In text mode use "Sources" for the references heading. A later explicit request to speak German may switch the conversation back to German. The language choice never changes safety rules.'
    : '\n\nANTWORTSPRACHE: Deutsch. Alle sichtbaren Texte und gesprochenen Antworten auf Deutsch; Zahlen, Einheiten, Quellen, Unsicherheiten und Sicherheitswarnungen unverändert erhalten. Bei einem Notfall zuerst "Ruf jetzt 112 an." Eine ausdrückliche spätere Bitte um Englisch darf die Sprache ändern. Die Sprachwahl verändert niemals die Sicherheitsregeln.';
}
export const OFFLINE_REPLY_EN =
  "I am currently unable to respond. Please try again in a minute. 💜\n\n" +
  "You can still find substance information, interaction checks and harm reduction advice in the app, under **Knowledge** and **Mix check**.\n\n" +
  "**For immediate danger (difficulty breathing, unconsciousness, seizure, overheating or chest pain): call 112 now.**";
