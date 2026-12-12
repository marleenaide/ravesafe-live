import type { ResponseLanguage } from "@/lib/language";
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
  /\b(ich|mir|mich|mein(?:e|em|en|er|es)?|wir|uns|jemand|freund(?:in)?|kumpel|person|gerade|jetzt|eben|heute|aktuell|i|me|my|we|us|our|someone|friend|he|she|they|now|currently|today)\b/i;
const EMERGENCY_PATTERNS: Array<[string, RegExp]> = [
  [
    "bewusstlos/nicht ansprechbar",
    /\b(bewusstlos|nicht ansprechbar|reagiert nicht|nicht aufweckbar|weggetreten|unconscious|unresponsive|not responding|cannot wake|can.t wake|won.t wake|passed out)\b/i,
  ],
  [
    "kritische Atmung",
    /\b(atmet nicht(?: normal)?|atmet (?:nicht mehr|nur noch schnappend)|keine (?:normale )?atmung|schnappatmung|atmet kaum|atmet flach|sehr langsam(?:e)? atmung|atemnot|blaue lippen|bläuliche lippen|not breathing(?: normally)?|isn.t breathing|no (?:normal )?breathing|gasping|barely breathing|shallow breathing|breathing (?:very )?slowly|very slow breathing|difficulty breathing|trouble breathing|can.t breathe|cannot breathe|blue lips)\b/i,
  ],
  ["Krampfanfall", /\b(krampfanfall|krampft|krämpfe|seizures?|convulsions?|convulsing)\b/i],
  ["Brustschmerz", /\b(brustschmerz|brustschmerzen|druck auf der brust|chest pain)\b/i],
  [
    "starke Überhitzung",
    /\b(hyperthermie|überhitzt|überhitzung|über 39|39\s*°?c|40\s*°?c|sehr hohe temperatur|hyperthermia|overheating|overheated|very high temperature)\b/i,
  ],
  [
    "schwere Verwirrtheit/Kollaps",
    /\b(kollabiert|zusammengebrochen|stark verwirrt|extrem verwirrt|delir(?:ium)?|collapsed|collapsing|severely confused|extremely confused)\b/i,
  ],
  [
    "akute Selbstgefährdung",
    /\b(suizidgedanken|will mich umbringen|will nicht mehr leben|möchte sterben|selbstmord|suicidal thoughts|want to kill myself|want to die|don.t want to live|suicide)\b/i,
  ],
];
const MIX =
  /\b(mischkonsum|mix(?:en)?|kombinier(?:en|t)|zusammen mit|wechselwirkung(?:en)?|interaktion(?:en)?|gleichzeitig|dazu noch|mixing|combine|combined|combination|together with|interactions?|at the same time)\b/i;
const DRUG_CHECKING =
  /\b(drug[- ]?checking|drugchecking|checkit!?|saferparty|dims|testen lassen|labor(?:test)?|substanzanalyse|analysezentrum|laboratory|lab test|substance analysis|testing service)\b/i;
const APPEARANCE_CHECK =
  /\b(tablette|pille|kapsel|pulver|tablet|pill|capsule|powder)\b[\s\S]{0,120}\b(logo|aufdruck|farbe|form|aussehen|optik|ist das|erkennen|colour|color|shape|appearance|identify)\b|\b(logo|aufdruck|farbe|form|aussehen|optik|colour|color|shape|appearance|identify)\b[\s\S]{0,120}\b(tablette|pille|kapsel|pulver|tablet|pill|capsule|powder)\b/i;
const REAGENT =
  /\b(reagenz(?:test)?|marquis|mecke|mandelin|simon\'?s?|liebermann|froehde|frohde|farbreaktion|farbtest|reagent(?: test)?|colour reaction|color reaction)\b/i;
const AFTERCARE =
  /\b(aftercare|comedown|kater|tag danach|morgen danach|nachwirkungen|erholen|regeneration|runterkommen|schlaf nach|erschöpft nach|nach dem rave|nach der party|tage? nach|hangover|day after|after effects|recovery|recover|after the rave|after the party)\b/i;
const PLANNING =
  /\b(safety[- ]?plan|festival|rave|party|heute abend|heute nacht|gehe raus|geh raus|plane(?:n)?|vorbereiten|vorbereitung|tonight|going out|planning|prepare|preparation)\b/i;
const MENTAL =
  /\b(panik|panikattacke|angst|paranoia|psychose|depressiv|depression|derealisation|depersonalisation|bad trip|überfordert|panic|panic attack|anxiety|psychosis|depressed|overwhelmed)\b/i;
const SUBSTANCE =
  /\b(wirkung|wirkt|dauer|onset|halbwertszeit|rezeptor|pharmakolog|nebenwirkung|risiko|toxizität|dosis|dosierung|substanz|droge|stoff|mdma|ecstasy|xtc|molly|ketamin|keta|lsd|acid|amphetamin|speed|pep|kokain|koks|ghb|gbl|2-?mmc|3-?mmc|4-?mmc|mephedron|heroin|fentanyl|pilze|psilocybin|effects?|duration|half.life|receptor|pharmacology|side effects?|risks?|toxicity|dose|dosage|substance|drugs?|ketamine|amphetamine|cocaine|mephedrone|mushrooms)\b/i;

function emergencySignals(text: string): string[] {
  const direct =
    /^(?:hilfe[!,: ]+)?(?:bewusstlos|nicht ansprechbar|nicht aufweckbar|reagiert nicht|atmet (?:nicht|kaum|flach)|keine (?:normale )?atmung|schnappatmung|blaue lippen|bläuliche lippen|krampfanfall|krampft|unconscious|unresponsive|not responding|cannot wake|not breathing(?: normally)?|no (?:normal )?breathing|gasping|blue lips|seizure|shallow breathing)(?:\s|[.!?,;:]|$)/i;
  if (
    !CURRENT_CONTEXT.test(text) &&
    !direct.test(text.trim()) &&
    !/(?:^|[,:;.!?]\s*)\s*(?:atmet nicht|blaue lippen|krampfanfall|bewusstlos|nicht aufweckbar)\b/i.test(
      text,
    )
  )
    return [];
  return EMERGENCY_PATTERNS.filter(([, pattern]) => {
    const match = pattern.exec(text);
    if (!match) return false;
    const prefix = text.slice(Math.max(0, match.index - 24), match.index);
    return !/(?:nicht|kein(?:e|en)?|ohne|not|no|without|don.t(?: have)?|do not(?: have)?|isn.t|is not)\s*$/i.test(
      prefix,
    );
  }).map(([label]) => label);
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

function classifySituation(input: string, contextMix: boolean): MarleenSituation {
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
  if (MIX.test(text) || contextMix) {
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

export function buildSituationPromptBlock(
  situation: MarleenSituation,
  language: ResponseLanguage = "de",
): string {
  if (language === "en")
    return [
      "",
      "MARLEEN SITUATION ENGINE:",
      "Detected mode: " + LABEL_EN[situation.id] + " (" + situation.confidence + ").",
      "Classification guides routing; it is not a medical diagnosis.",
      POLICY_EN[situation.id],
      "",
      "EVIDENCE PRIORITY:",
      "1. Fixed safety rules and read-only RaveSafe tools.",
      "2. Curated RaveSafe substance, interaction, safety and editorial data.",
      "3. General model knowledge, with honest uncertainty.",
      "Experience reports are anecdotal and do not establish efficacy, safety, dosage or causality.",
      "Never invent sources, studies, links, measurements or drug-checking results.",
    ].join("\n");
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

export function emergencyOfflineReply(
  situation: MarleenSituation,
  language: ResponseLanguage = "de",
): string | null {
  if (situation.id !== "emergency") return null;
  if (language === "en")
    return [
      "**Call 112 now.**",
      "",
      "If the person is unconscious and not breathing normally (including gasping): start CPR with chest compressions immediately and follow the dispatcher's instructions. Ask someone to get an AED and follow its instructions.",
      "Only if the unconscious person is breathing normally: place them in the recovery position and keep checking their breathing.",
      "Do not give food or drink and do not leave the person alone.",
      "",
      "[Open emergency steps](/notfall)",
    ].join("\n");
  return [
    "**Ruf jetzt 112 an.**",
    "",
    "Wenn die Person bewusstlos ist und nicht normal atmet (auch bei Schnappatmung): sofort Wiederbelebung mit Herzdruckmassage beginnen und den Anweisungen der Leitstelle folgen. Einen AED holen lassen und seinen Ansagen folgen.",
    "Nur wenn die bewusstlose Person normal atmet: stabile Seitenlage und Atmung laufend beobachten.",
    "Nichts zu essen oder zu trinken geben und die Person nicht allein lassen.",
    "",
    "[Notfall-Schritte öffnen](/notfall)",
  ].join("\n");
}

const LABEL_EN: Record<MarleenSituationId, string> = {
  emergency: "Acute situation",
  mix: "Mixing substances",
  drug_checking: "Drug checking",
  reagent: "Reagent test",
  aftercare: "Aftercare",
  planning: "Preparation",
  mental_health: "Mental distress",
  substance: "Substance information",
  general: "General question",
};
const SIGNAL_EN: Record<string, string> = {
  "bewusstlos/nicht ansprechbar": "unconscious/unresponsive",
  "kritische Atmung": "critical breathing",
  Krampfanfall: "seizure",
  Brustschmerz: "chest pain",
  "starke Überhitzung": "severe overheating",
  "schwere Verwirrtheit/Kollaps": "severe confusion/collapse",
  "akute Selbstgefährdung": "immediate risk of self-harm",
};
export function classifyMarleenSituation(
  input: string,
  language: ResponseLanguage = "de",
  contextMix = false,
): MarleenSituation {
  const situation = classifySituation(input, contextMix);
  if (language === "de") return situation;
  const signals = situation.emergencySignals.map((label) => SIGNAL_EN[label] ?? label);
  return {
    ...situation,
    label: LABEL_EN[situation.id],
    emergencySignals: signals,
    reasons: signals.length ? signals : [LABEL_EN[situation.id] + " detected"],
  };
}
const POLICY_EN: Record<MarleenSituationId, string> = {
  emergency: [
    "EMERGENCY MODE:",
    '- Start with exactly "Call 112 now."',
    "- Then give brief concrete first-aid steps, with no long introduction.",
    "- Use emergency_steps when tools are available.",
    "- Unconscious and breathing normally: recovery position and monitor breathing.",
    "- Not breathing normally: start CPR and follow the dispatcher.",
    "- Do not give food or drink. Stay with the person.",
    "- No diagnosis or dosage discussion.",
  ].join("\n"),
  mix: [
    "INTERACTION MODE:",
    "- Use check_mix first if two or more substances are identifiable.",
    "- Separate app assessment, mechanism and practical warning signs.",
    "- No personal dosage optimization or claims of making the combination safe.",
    "- Link to [Mix check](/mix).",
  ].join("\n"),
  drug_checking: [
    "DRUG-CHECKING MODE:",
    "- Explain what professional analysis can and cannot establish.",
    "- Use find_drug_checking if a service is requested.",
    "- Never present identification from colour, logos, tablet shape or seller claims as fact.",
    "- Explicitly state uncertainty when laboratory evidence is absent.",
  ].join("\n"),
  reagent: [
    "REAGENT MODE:",
    "- Use reagent_test_info when a substance is named.",
    "- Reagents show reaction patterns/substance classes, not purity, dose or conclusive identity.",
    "- An unexpected colour never confirms the target substance; recommend professional analysis.",
  ].join("\n"),
  aftercare: [
    "AFTERCARE MODE:",
    "- Prioritize sleep, drinking to thirst, food, rest and monitoring recovery.",
    "- No diagnosis or medication self-treatment instructions.",
    "- Distinguish warning signs from usual after-effects.",
    "- Recommend medical assessment for persistent or severe symptoms.",
  ].join("\n"),
  planning: [
    "PLANNING MODE:",
    "- Focus on a buddy, breaks, transport/homeward travel, drug checking and a safety plan.",
    "- Link to [Safety plan](/safety-plan) without optimizing substance use.",
  ].join("\n"),
  mental_health: [
    "MENTAL HEALTH MODE:",
    "- Be calm. Do not pathologize or diagnose.",
    "- Escalate immediate risk of self-harm to emergency mode.",
    "- For panic or overload, prioritize reduced stimulation and support from a sober person.",
  ].join("\n"),
  substance: [
    "SUBSTANCE INFORMATION MODE:",
    "- Prefer app profiles/tools and curated RaveSafe data over model knowledge.",
    "- Separate effects, duration, risks and evidence.",
    "- No personal dosage advice. Cite sources only when actually present in context/tool results.",
    "- Link to [Knowledge hub](/substances).",
  ].join("\n"),
  general: [
    "GENERAL MODE:",
    "- Answer the question directly.",
    "- If a critical fact is missing, ask one brief clarification instead of guessing.",
  ].join("\n"),
};
