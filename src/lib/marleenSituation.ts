import { SUBSTANCES } from "./substances";

/**
 * Marleen 2.0 — deterministic situation preflight.
 * Client-safe: no secrets and no database access.
 */

export type MarleenSituationId =
  | "emergency"
  | "mix"
  | "drug_checking"
  | "reagent"
  | "aftercare"
  | "planning"
  | "mental_health"
  | "substance"
  | "general";

export type MarleenSituation = {
  id: MarleenSituationId;
  label: string;
  confidence: "high" | "medium" | "low";
  reasons: string[];
  emergencySignals: string[];
  retrievalPriority: Array<"substance" | "mix" | "safety" | "site_content" | "ui_text" | "post">;
};

const CURRENT_CONTEXT =
  /\b(ich|mir|mich|mein(?:e|em|en|er|es)?|wir|uns|jemand|freund(?:in)?|kumpel|person|gerade|jetzt|eben|heute|aktuell)\b/i;

const EMERGENCY_PATTERNS: Array<[string, RegExp]> = [
  [
    "bewusstlos/nicht ansprechbar",
    /\b(bewusstlos|nicht ansprechbar|reagiert nicht|nicht aufweckbar|weggetreten)\b/i,
  ],
  [
    "kritische Atmung",
    /\b(atmet nicht|keine atmung|atmet kaum|atmet flach|sehr langsam(?:e)? atmung|atemnot|blaue lippen|bläuliche lippen)\b/i,
  ],
  ["Krampfanfall", /\b(krampfanfall|krampft|krämpfe|seizure)\b/i],
  ["Brustschmerz", /\b(brustschmerz|brustschmerzen|druck auf der brust|chest pain)\b/i],
  [
    "starke Überhitzung",
    /\b(hyperthermie|überhitzt|überhitzung|über 39|39\s*°?c|40\s*°?c|sehr hohe temperatur)\b/i,
  ],
  [
    "schwere Verwirrtheit/Kollaps",
    /\b(kollabiert|zusammengebrochen|stark verwirrt|extrem verwirrt|delir(?:ium)?)\b/i,
  ],
  [
    "akute Selbstgefährdung",
    /\b(suizidgedanken|will mich umbringen|will nicht mehr leben|möchte sterben|selbstmord)\b/i,
  ],
];

const MIX =
  /\b(mischkonsum|mix(?:en)?|kombinier(?:en|t)|zusammen mit|wechselwirkung(?:en)?|interaktion(?:en)?|gleichzeitig|dazu noch)\b/i;
const DRUG_CHECKING =
  /\b(drug[- ]?checking|drugchecking|checkit!?|saferparty|dims|testen lassen|labor(?:test)?|substanzanalyse|analysezentrum)\b/i;
const APPEARANCE_CHECK =
  /\b(tablette|pille|kapsel|pulver)\b[\s\S]{0,120}\b(logo|aufdruck|farbe|form|aussehen|optik|ist das|erkennen)\b|\b(logo|aufdruck|farbe|form|aussehen|optik)\b[\s\S]{0,120}\b(tablette|pille|kapsel|pulver)\b/i;
const REAGENT =
  /\b(reagenz(?:test)?|marquis|mecke|mandelin|simon\'?s?|liebermann|froehde|frohde|farbreaktion|farbtest)\b/i;
const AFTERCARE =
  /\b(aftercare|comedown|kater|tag danach|morgen danach|nachwirkungen|erholen|regeneration|runterkommen|schlaf nach|erschöpft nach|nach dem rave|nach der party|tage? nach)\b/i;
const PLANNING =
  /\b(safety[- ]?plan|festival|rave|party|heute abend|heute nacht|gehe raus|geh raus|plane(?:n)?|vorbereiten|vorbereitung)\b/i;
const MENTAL =
  /\b(panik|panikattacke|angst|paranoia|psychose|depressiv|depression|derealisation|depersonalisation|bad trip|überfordert)\b/i;
const SUBSTANCE =
  /\b(wirkung|wirkt|dauer|onset|halbwertszeit|rezeptor|pharmakolog|nebenwirkung|risiko|toxizität|dosis|dosierung|substanz|droge|stoff|mdma|ecstasy|xtc|molly|ketamin|keta|lsd|acid|amphetamin|speed|pep|kokain|koks|ghb|gbl|2-?mmc|3-?mmc|4-?mmc|mephedron|heroin|fentanyl|pilze|psilocybin)\b/i;

const KNOWLEDGE_QUESTION =
  /^(?:was (?:ist|sind|bedeutet|heißt)|warum (?:kann|können|führt|führen|verursacht)|wie (?:entsteht|entstehen|wirkt|wirken)|erklär(?:e)? (?:mir )?|definiere )/i;
const DIRECT_RED_FLAG =
  /^(?:bewusstlos|atmet (?:nicht|kaum|flach)|keine atmung|blaue lippen|bläuliche lippen|krampfanfall|nicht aufweckbar|nicht ansprechbar)(?:[.!?,;:]|\s|$)/i;

function emergencySignals(text: string): string[] {
  const clauses = text
    .split(/[.!?;\n]+/)
    .map((value) => value.trim())
    .filter(Boolean);

  return [
    ...new Set(
      clauses.flatMap((clause) => {
        if (KNOWLEDGE_QUESTION.test(clause) && !/\b(jetzt|gerade|aktuell)\b/i.test(clause)) {
          return [];
        }
        if (!CURRENT_CONTEXT.test(clause) && !DIRECT_RED_FLAG.test(clause)) return [];
        return EMERGENCY_PATTERNS.filter(([, pattern]) => {
          const match = pattern.exec(clause);
          if (!match) return false;
          const prefix = clause.slice(Math.max(0, match.index - 24), match.index);
          return !/(?:nicht|kein(?:e|en)?|ohne)\s*$/i.test(prefix);
        }).map(([label]) => label);
      }),
    ),
  ];
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const substanceMatchers = SUBSTANCES.map((substance) => ({
  id: substance.id,
  patterns: [...new Set([substance.name, ...(substance.aliases ?? [])])]
    .filter((name) => name.trim().length >= 3)
    .map(
      (name) =>
        new RegExp(
          `(?:^|[^\\p{L}\\p{N}])${escapeRegex(name)}(?=$|[^\\p{L}\\p{N}])`,
          "iu",
        ),
    ),
}));

export function recognizedSubstanceIds(text: string): string[] {
  return substanceMatchers
    .filter((substance) => substance.patterns.some((pattern) => pattern.test(text)))
    .map((substance) => substance.id);
}

function result(
  id: MarleenSituationId,
  label: string,
  confidence: MarleenSituation["confidence"],
  reasons: string[],
  emergency: string[],
  retrievalPriority: MarleenSituation["retrievalPriority"],
): MarleenSituation {
  return { id, label, confidence, reasons, emergencySignals: emergency, retrievalPriority };
}

export function classifyMarleenSituation(
  input: string,
  previousUserTurns: string[] = [],
): MarleenSituation {
  const text = String(input ?? "").slice(0, 8000);
  const emergency = emergencySignals(text);
  if (emergency.length > 0) {
    return result("emergency", "Akute Situation", "high", emergency, emergency, [
      "safety",
      "mix",
      "substance",
      "site_content",
    ]);
  }
  if (REAGENT.test(text)) {
    return result(
      "reagent",
      "Reagenztest",
      "high",
      ["Reagenz-/Farbreaktion erkannt"],
      [],
      ["safety", "substance", "site_content"],
    );
  }
  if (DRUG_CHECKING.test(text) || APPEARANCE_CHECK.test(text)) {
    return result(
      "drug_checking",
      "Drug-Checking",
      "high",
      [
        DRUG_CHECKING.test(text)
          ? "Drug-Checking/Analysestelle erkannt"
          : "Identifikation anhand von Aussehen/Logo erkannt",
      ],
      [],
      ["safety", "site_content", "substance"],
    );
  }
  const mixContext = [...previousUserTurns.slice(-2), text].join("\n").slice(0, 8000);
  if (MIX.test(text) || recognizedSubstanceIds(mixContext).length >= 2) {
    return result(
      "mix",
      "Mischkonsum",
      "high",
      ["Mischkonsum/Wechselwirkung erkannt"],
      [],
      ["mix", "substance", "safety", "site_content"],
    );
  }
  if (AFTERCARE.test(text)) {
    return result(
      "aftercare",
      "Aftercare",
      "high",
      ["Erholung/Nachwirkungen erkannt"],
      [],
      ["safety", "substance", "site_content"],
    );
  }
  if (MENTAL.test(text)) {
    return result(
      "mental_health",
      "Mentale Belastung",
      "medium",
      ["psychische Belastung erkannt"],
      [],
      ["safety", "site_content", "substance"],
    );
  }
  if (PLANNING.test(text)) {
    return result(
      "planning",
      "Vorbereitung",
      "medium",
      ["Rave/Festival/Planung erkannt"],
      [],
      ["safety", "site_content", "substance"],
    );
  }
  if (SUBSTANCE.test(text)) {
    return result(
      "substance",
      "Substanzwissen",
      "medium",
      ["Wirkung/Risiko/Pharmakologie erkannt"],
      [],
      ["substance", "safety", "mix", "site_content"],
    );
  }
  return result(
    "general",
    "Allgemeine Frage",
    "low",
    ["kein spezieller Modus eindeutig erkannt"],
    [],
    ["substance", "safety", "site_content", "mix"],
  );
}
const POLICY: Record<MarleenSituationId, string> = {
  emergency: [
    "AKUT-MODUS:",
    '- Beginne mit exakt der Handlungspriorität: "Ruf jetzt 112 an."',
    "- Danach nur kurze, konkrete Erste-Hilfe-Schritte. Kein langer Hintergrundteil vor den Schritten.",
    "- Nutze emergency_steps, wenn Tools aktiv sind.",
    "- Bewusstlos + normale Atmung: stabile Seitenlage und Atmung beobachten.",
    "- Keine normale Atmung: Wiederbelebung beginnen und den Anweisungen der Leitstelle folgen.",
    "- Nichts zu essen oder zu trinken geben. Person nicht allein lassen.",
    "- Keine Diagnose und keine Dosisdiskussion.",
  ].join("\n"),
  mix: [
    "MISCHKONSUM-MODUS:",
    "- Nutze check_mix zuerst, wenn zwei oder mehr Stoffe erkennbar sind.",
    "- Trenne klar: App-Bewertung, Mechanismus, praktische Warnzeichen.",
    '- Keine persönliche Dosisoptimierung und kein "so wird die Kombination sicher".',
    "- Verlinke [/mix](/mix).",
  ].join("\n"),
  drug_checking: [
    "DRUG-CHECKING-MODUS:",
    "- Erkläre, was professionelle Analyse leisten kann und was nicht.",
    "- Wenn nach einer Stelle gefragt wird, nutze find_drug_checking.",
    "- Keine Identifikation anhand von Farbe, Logo, Tablettenform oder Händlerangabe als Tatsache darstellen.",
    "- Bei fehlender Labordatenlage Unsicherheit ausdrücklich benennen.",
  ].join("\n"),
  reagent: [
    "REAGENZ-MODUS:",
    "- Nutze reagent_test_info, wenn eine Substanz genannt wird.",
    "- Reagenztests zeigen nur Reaktionsmuster/Substanzklassen: keine Reinheit, keine Dosis, kein sicherer Identitätsnachweis.",
    "- Unerwartete Farbe nie als Zielsubstanz bestätigen; professionelle Analyse empfehlen.",
  ].join("\n"),
  aftercare: [
    "AFTERCARE-MODUS:",
    "- Priorisiere Schlaf, Flüssigkeit nach Durst, Essen, Ruhe und Verlauf beobachten.",
    "- Keine Diagnose und keine medikamentöse Selbstbehandlungsanweisung.",
    "- Red Flags klar von normalen Nachwirkungen trennen.",
    "- Bei anhaltenden oder schweren Beschwerden medizinische Abklärung empfehlen.",
  ].join("\n"),
  planning: [
    "PLANUNGS-MODUS:",
    "- Fokus auf Vorbereitung, Buddy, Pausen, Transport/Heimweg, Drug-Checking und Safety-Plan.",
    "- Verlinke [/safety-plan](/safety-plan), ohne Konsum zu optimieren.",
  ].join("\n"),
  mental_health: [
    "MENTAL-HEALTH-MODUS:",
    "- Ruhig, nicht pathologisieren, keine Diagnose.",
    "- Bei akuter Selbstgefährdung sofort in den Notfallmodus eskalieren.",
    "- Bei Panik/Überforderung einfache reizreduzierende Schritte und nüchterne Begleitung priorisieren.",
  ].join("\n"),
  substance: [
    "SUBSTANZWISSEN-MODUS:",
    "- App-Profil/Tools und kuratierte RaveSafe-Daten vor freiem Modellwissen verwenden.",
    "- Wirkung, Dauer, Risiken und Datenlage getrennt darstellen.",
    "- Keine persönliche Dosisempfehlung. Quellen nur nennen, wenn sie im Kontext/Tool tatsächlich vorhanden sind.",
    "- Verlinke [/substances](/substances).",
  ].join("\n"),
  general: [
    "ALLGEMEINER MODUS:",
    "- Frage direkt beantworten.",
    "- Wenn für eine sichere Einordnung entscheidende Angaben fehlen, genau eine kurze Rückfrage stellen statt zu raten.",
  ].join("\n"),
};

export function buildSituationPromptBlock(situation: MarleenSituation): string {
  return [
    "",
    "MARLEEN-SITUATION-ENGINE:",
    `Erkannter Modus: ${situation.label} (${situation.confidence}).`,
    "Die Klassifikation ist eine Routing-Hilfe, keine medizinische Diagnose.",
    POLICY[situation.id],
    "",
    "EVIDENZ-HIERARCHIE:",
    "1. Feste Sicherheitsregeln und read-only RaveSafe-Tools.",
    "2. Kuratierte RaveSafe-Daten (Substanz-, Mix-, Safety- und redaktionelle Daten).",
    "3. Allgemeines Modellwissen, nur mit ehrlicher Unsicherheitskennzeichnung.",
    "Erfahrungsberichte sind anekdotisch und niemals Beleg für Wirksamkeit, Sicherheit, Dosis oder Kausalität.",
    "Erfinde keine Quellen, Studien, Links, Messwerte oder Drug-Checking-Ergebnisse.",
  ].join("\n");
}

export function emergencyOfflineReply(situation: MarleenSituation): string | null {
  if (situation.id !== "emergency") return null;
  return [
    "**Ruf jetzt 112 an.**",
    "",
    "Wenn die Person bewusstlos ist, aber normal atmet: stabile Seitenlage und Atmung laufend beobachten.",
    "Wenn sie nicht normal atmet: Wiederbelebung beginnen und den Anweisungen der Leitstelle folgen.",
    "Nichts zu essen oder zu trinken geben und die Person nicht allein lassen.",
    "",
    "[Notfall-Schritte öffnen](/notfall)",
  ].join("\n");
}
