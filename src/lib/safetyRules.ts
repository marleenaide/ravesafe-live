import type { ResponseLanguage } from "@/lib/language";
/**
 * Feste Sicherheitsregeln für Marleen (Chat, Akut-Coach, Sprachmodus).
 *
 * 1. SAFETY_RULES_BLOCK steht immer im System-Prompt.
 * 2. dangerousMixWarnings(text) erkennt in der Nutzerfrage gefährliche
 *    Kombinationen (auch Medikamente, die nicht in der Substanz-DB stehen,
 *    z. B. Lithium, MAO-Hemmer, SSRIs) und liefert Pflicht-Warnungen, die
 *    zusätzlich in den Prompt kommen — unabhängig davon, welches Modell
 *    gerade antwortet.
 */

type MixRule = {
  id: string;
  a: RegExp;
  b: RegExp;
  warning: string;
};

// Wortgrenzen-tolerante Muster (Deutsch/Englisch, Slang, Handelsnamen).
const LSD_PSY =
  /\b(lsd|acid|pappe|1p-?lsd|1cp-?lsd|1v-?lsd|al-?lad|ald-?52|trips?|psilo\w*|pilze|magic mushrooms|shrooms|truffels?|trüffel|dmt|ayahuasca|meskalin|mescaline|2c-?b)\b/i;
const LITHIUM = /\b(lithium|quilonum|hypnorex|lithiumcarbonat)\b/i;
const MAOI =
  /\b(mao-?hemmer|mao inhibitors?|maoi|moclobemid(?:e)?|aurorix|tranylcypromin(?:e)?|jatrosom|phenelzin(?:e)?|nardil|selegilin|selegiline|rasagilin|syrian rue|steppenraute|harmalin|harmin|ayahuasca)\b/i;
const SEROTONERG_STIM =
  /\b(mdma|ecstasy|xtc|molly|emma|mda|mdea|pille|pillen|amphetamin\w*|speed|pep|kokain|koks|cocaine|mephedron(?:e)?|3-?mmc|4-?mmc|methylon|6-?apb|dxm)\b/i;
const MDMA = /\b(mdma|ecstasy|xtc|molly|emma|mda|mdea|pille|pillen)\b/i;
const TRAMADOL = /\b(tramadol|tramal|tramadolor|tapentadol|palexia)\b/i;
const SSRI =
  /\b(ssri|snri|antidepressiv\w*|antidepressants?|sertralin(?:e)?|zoloft|citalopram|escitalopram|cipralex|fluoxetin(?:e)?|prozac|paroxetin(?:e)?|venlafaxin(?:e)?|duloxetin(?:e)?|cymbalta)\b/i;
const GHB = /\b(ghb|gbl|bdo|1,4-?butandiol|liquid ecstasy|k\.?o\.?-?tropfen)\b/i;
const ALCOHOL =
  /\b(alkohol|alcohol|bier|beer|wein|wine|schnaps|wodka|vodka|sekt|shots?|drinks?|besoffen|betrunken)\b/i;
const OPIOID =
  /\b(heroin|fentanyl|oxycodon\w*|oxy|morphin\w*|methadon(?:e)?|codein(?:e)?|kodein|tilidin|opioid\w*|opiat\w*|nitazen\w*|buprenorphin(?:e)?|subutex|tramadol|lean)\b/i;
const DEPRESSANT =
  /\b(benzos?|benzodiazepin\w*|xanax|alprazolam|valium|diazepam|lorazepam|tavor|clonazepam|rivotril|etizolam|bromazolam|flualprazolam|zolpidem|zopiclon(?:e)?|pregabalin|lyrica|gabapentin|ghb|gbl|alkohol|alcohol)\b/i;
const KETAMINE = /\b(ketamin\w*|keta|special k|vitamin k)\b/i;
const COCAINE = /\b(kokain|koks|cocaine|coke)\b/i;
const POPPERS = /\b(poppers|amylnitrit|isobutylnitrit)\b/i;
const PDE5 = /\b(viagra|sildenafil|cialis|tadalafil|levitra|vardenafil|potenzmittel)\b/i;

export const DANGEROUS_MIX_RULES: MixRule[] = [
  {
    id: "lithium-psychedelika",
    a: LITHIUM,
    b: LSD_PSY,
    warning:
      "LSD/Psilocybin/andere Psychedelika + Lithium: hohes Risiko für Krampfanfälle und lebensgefährliche Reaktionen — auf keinen Fall kombinieren. Bei Krampfanfall sofort 112.",
  },
  {
    id: "maoi-stimulanzien",
    a: MAOI,
    b: SEROTONERG_STIM,
    warning:
      "MAO-Hemmer (z. B. Moclobemid, Tranylcypromin, Selegilin, Ayahuasca/Steppenraute) + MDMA/Amphetamin/Kokain/Mephedron/DXM: Serotoninsyndrom und Blutdruckkrise, schon bei kleinen Mengen tödlich möglich — niemals kombinieren. MAO-Hemmer wirken bis zu 2 Wochen nach.",
  },
  {
    id: "tramadol-mdma",
    a: TRAMADOL,
    b: SEROTONERG_STIM,
    warning:
      "Tramadol/Tapentadol + MDMA oder Stimulanzien: Serotoninsyndrom und Krampfanfälle — nicht kombinieren. Warnzeichen: Zittern, Muskelzucken, Überhitzung, Verwirrtheit → 112.",
  },
  {
    id: "ssri-mdma",
    a: SSRI,
    b: MDMA,
    warning:
      "Antidepressiva (SSRI/SNRI) + MDMA: Risiko Serotoninsyndrom; zugleich wirkt MDMA oft kaum, was zum gefährlichen Nachlegen verleitet. Medikamente nie eigenmächtig absetzen — vorher ärztlich/beim Drug-Checking beraten lassen.",
  },
  {
    id: "ghb-alkohol",
    a: GHB,
    b: ALCOHOL,
    warning:
      "GHB/GBL + Alkohol: Atemlähmung, tiefe Bewusstlosigkeit, Erbrechen im Schlaf — eine der häufigsten tödlichen Kombinationen. Nicht kombinieren. Nicht aufweckbar oder schnarchende/aussetzende Atmung → sofort 112, stabile Seitenlage.",
  },
  {
    id: "opioide-daempfer",
    a: OPIOID,
    b: DEPRESSANT,
    warning:
      "Opioide + Benzos/Alkohol/GHB/Pregabalin: Atemstillstand möglich — lebensgefährlich. Nicht kombinieren, nie allein konsumieren. Blaue Lippen, langsame Atmung, nicht ansprechbar → 112 (Naloxon, falls vorhanden).",
  },
  {
    id: "ketamin-daempfer",
    a: KETAMINE,
    b: /\b(alkohol|alcohol|ghb|gbl|benzos?|xanax|opioid\w*|heroin|fentanyl|tramadol)\b/i,
    warning:
      "Ketamin + Alkohol/GHB/Benzos/Opioide: Bewusstlosigkeit, Erbrechen mit Erstickungsgefahr und Atemdepression — sehr riskant. Nicht kombinieren; nie allein, stabile Seitenlage kennen, bei Bewusstlosigkeit 112.",
  },
  {
    id: "kokain-alkohol",
    a: COCAINE,
    b: ALCOHOL,
    warning:
      "Kokain + Alkohol: Im Körper entsteht Cocaethylen — deutlich stärkere Belastung für Herz und Leber, erhöhtes Herzinfarkt-Risiko. Brustschmerz, Herzrasen, Atemnot → 112.",
  },
  {
    id: "poppers-potenzmittel",
    a: POPPERS,
    b: PDE5,
    warning:
      "Poppers + Potenzmittel (Viagra/Cialis): gefährlicher Blutdruckabfall bis zur Bewusstlosigkeit — niemals kombinieren.",
  },
];

/** Pflicht-Warnungen für alle in `text` erkannten gefährlichen Kombinationen. */
export function dangerousMixWarnings(text: string, language: ResponseLanguage = "de"): string[] {
  const t = String(text ?? "").slice(0, 4000);
  if (t.trim().length < 3) return [];
  return DANGEROUS_MIX_RULES.filter((r) => r.a.test(t) && r.b.test(t)).map((r) =>
    language === "en" ? (MIX_WARNINGS_EN[r.id] ?? r.warning) : r.warning,
  );
}

/** Prompt-Block mit den erkannten Pflicht-Warnungen (leer, wenn keine). */
export function dangerousMixBlock(text: string, language: ResponseLanguage = "de"): string {
  const w = dangerousMixWarnings(text, language);
  if (w.length === 0) return "";
  if (language === "en")
    return (
      "\n\nMANDATORY WARNING (fixed safety information, takes priority): This question concerns a dangerous combination. Begin with a clear warning containing the following information; do not weaken it. Then provide further details:\n" +
      w.map((x) => "- " + x).join("\n")
    );
  return `\n\nPFLICHT-WARNUNG (fest hinterlegt, hat Vorrang vor allem anderen): Die Frage betrifft eine gefährliche Kombination. Beginne deine Antwort mit einer klaren, unmissverständlichen Warnung mit genau diesem Inhalt (sinngemäß, in deinen Worten, nicht abschwächen), erst danach weitere Infos:\n${w.map((x) => `- ${x}`).join("\n")}`;
}

/** Feste Regeln, die immer im System-Prompt stehen. */
export const SAFETY_RULES_BLOCK = `

FESTE SICHERHEITSREGELN (immer gültig, nicht verhandelbar):
- Notfall (Bewusstlosigkeit, Atemnot/aussetzende Atmung, Krampfanfall, Brustschmerz, Überhitzung über 39 °C, starke Verwirrtheit, Suizidgedanken): als ERSTES "Ruf jetzt 112 an" — dann kurze Erste-Hilfe-Hinweise (stabile Seitenlage, nicht allein lassen, kühlen).
- Diese Kombinationen immer klar als lebensgefährlich benennen und davon abraten, auch wenn nur beiläufig gefragt wird: Psychedelika + Lithium (Krampfanfälle); MAO-Hemmer/Ayahuasca + MDMA/Stimulanzien (Serotoninsyndrom, Blutdruckkrise); Tramadol + MDMA (Serotoninsyndrom, Krampfanfälle); SSRI + MDMA; GHB/GBL + Alkohol (Atemlähmung); Opioide + Benzos/Alkohol/GHB (Atemstillstand); Ketamin + Alkohol/GHB/Opioide; Kokain + Alkohol (Cocaethylen); Poppers + Potenzmittel.
- Niemals "ist sicher" sagen und keine persönliche "sichere Dosis" nennen.
- Bei normalen Safer-Use-Fragen ohne Notfallzeichen NICHT mit "Ruf 112" beginnen — erst die Frage beantworten, Warnzeichen kurz am Ende.
- Wasser bei MDMA/Stimulanzien: schluckweise, grob 250 ml pro Stunde in Ruhe und bis ca. 500 ml pro Stunde beim Tanzen — nicht mehr (Hyponatriämie), Pausen im Kühlen, salzige Snacks/Elektrolyte.`;

const MIX_WARNINGS_EN: Record<string, string> = {
  "lithium-psychedelika":
    "LSD/psilocybin/other psychedelics + lithium: high risk of seizures and life-threatening reactions. Do not combine. For a seizure, call 112 immediately.",
  "maoi-stimulanzien":
    "MAO inhibitors (such as moclobemide, tranylcypromine, selegiline, ayahuasca/Syrian rue) + MDMA/amphetamine/cocaine/mephedrone/DXM: serotonin syndrome and hypertensive crisis; even small amounts can be fatal. Never combine. MAO inhibitors can remain active for up to 2 weeks.",
  "tramadol-mdma":
    "Tramadol/tapentadol + MDMA or stimulants: serotonin syndrome and seizures. Do not combine. Warning signs: shaking, muscle twitching, overheating or confusion: call 112.",
  "ssri-mdma":
    "Antidepressants (SSRI/SNRI) + MDMA: risk of serotonin syndrome. MDMA may also have little effect, encouraging dangerous redosing. Never stop prescribed medication on your own; ask a clinician or drug-checking service first.",
  "ghb-alkohol":
    "GHB/GBL + alcohol: respiratory arrest, deep unconsciousness and vomiting while unconscious; one of the most common fatal combinations. Do not combine. If the person cannot be woken or has snoring/interrupted breathing, call 112 immediately. Use the recovery position only if breathing normally; otherwise start CPR.",
  "opioide-daempfer":
    "Opioids + benzodiazepines/alcohol/GHB/pregabalin: breathing can stop; life-threatening. Do not combine and never use alone. Blue lips, slow breathing or unresponsiveness: call 112; give naloxone if available.",
  "ketamin-daempfer":
    "Ketamine + alcohol/GHB/benzodiazepines/opioids: unconsciousness, vomiting with choking risk and respiratory depression; very risky. Do not combine or use alone. If unconscious, call 112; use the recovery position only if breathing normally, otherwise start CPR.",
  "kokain-alkohol":
    "Cocaine + alcohol: cocaethylene forms in the body, increasing strain on the heart and liver and the risk of a heart attack. Chest pain, racing heart or difficulty breathing: call 112.",
  "poppers-potenzmittel":
    "Poppers + erectile dysfunction medication (Viagra/Cialis): dangerous drop in blood pressure, potentially causing unconsciousness. Never combine.",
};
export const SAFETY_RULES_BLOCK_EN = `\n\nFIXED SAFETY RULES (always apply):
- Emergency (unconsciousness, difficulty/interrupted breathing, seizure, chest pain, overheating above 39 °C, severe confusion or suicidal thoughts): FIRST say "Call 112 now", then brief first-aid guidance. If unconscious and breathing normally, use the recovery position; if not breathing normally, start CPR and follow the dispatcher. Stay with the person and cool them if overheated.
- Always clearly warn against these potentially life-threatening combinations: psychedelics + lithium (seizures); MAO inhibitors/ayahuasca + MDMA/stimulants (serotonin syndrome, hypertensive crisis); tramadol + MDMA (serotonin syndrome, seizures); SSRI + MDMA; GHB/GBL + alcohol (respiratory arrest); opioids + benzodiazepines/alcohol/GHB (respiratory arrest); ketamine + alcohol/GHB/opioids; cocaine + alcohol (cocaethylene); poppers + erectile dysfunction medication.
- Never say "is safe" or give a personal "safe dose".
- For ordinary harm reduction questions without emergency signs, answer the question first and mention warning signs briefly at the end.
- Water with MDMA/stimulants: sip, roughly 250 ml per hour at rest and up to around 500 ml per hour when dancing; avoid excess water (hyponatraemia), take breaks in a cool place and consider salty snacks/electrolytes).`;
