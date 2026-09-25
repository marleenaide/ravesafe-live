/**
 * Mix-Engine — Bewertungsschicht über der bestehenden Interaktionsmatrix.
 *
 * Prioritätsstruktur (streng von oben nach unten):
 *   1. Exakter Paar-Override (SPECIFIC_OVERRIDES in substances.ts)
 *   2. Mechanismus-Matrix (Wirkstoffklassen, siehe MECHANISM_MATRIX)
 *   3. Kategorie-Matrix (grobe Substanzkategorien) — nur noch Fallback
 *   4. unknown — Datenlage unzureichend
 *
 * Eine grobe Kategorie kann eine spezifische bekannte Interaktion nie überschreiben.
 *
 * Zusätzlich trennt diese Schicht *Risikostufe* und *Interaktions-Flags*:
 * eine Kombination kann z. B. riskLevel "high" haben UND die Flags
 * cardiovascular + serotonergic tragen.
 */
import {
  SUBSTANCES,
  assessPair,
  assessPairBasis,
  type RiskInfo,
  type RiskLevel,
  type SubstanceCategory,
} from "@/lib/substances";

// ───────── Risikostufen (ohne "synergy", ohne "sicher") ─────────

export type RiskGrade = "low" | "moderate" | "high" | "critical" | "unknown";

export const RISK_GRADE_ORDER: RiskGrade[] = ["critical", "high", "unknown", "moderate", "low"];

export const RISK_GRADE_META: Record<
  RiskGrade,
  { label: string; short: string; color: string; bg: string; description: string }
> = {
  low: {
    label: "Keine bekannte kritische Interaktion",
    short: "Kein bekanntes Hochrisiko",
    color: "text-risk-safe",
    bg: "bg-risk-safe/12 border-risk-safe/40",
    description:
      "In unseren Quellen ist keine kritische Wechselwirkung dokumentiert. Das bedeutet nicht, dass die Kombination medizinisch sicher ist — Dosis, Reinheit, Vorerkrankungen und individuelle Faktoren bleiben relevant.",
  },
  moderate: {
    label: "Erhöhte Vorsicht",
    short: "Erhöhte Vorsicht",
    color: "text-risk-caution",
    bg: "bg-risk-caution/12 border-risk-caution/40",
    description:
      "Es sind Wechselwirkungen beschrieben, die unangenehm oder belastend sein können. Wirkungen können sich verstärken; niedrig ansetzen, nicht nachlegen, nicht allein konsumieren.",
  },
  high: {
    label: "Hohes Interaktionsrisiko",
    short: "Hohes Interaktionsrisiko",
    color: "text-risk-unsafe",
    bg: "bg-risk-unsafe/12 border-risk-unsafe/40",
    description:
      "Bekannte Wechselwirkungen mit deutlich erhöhter körperlicher oder psychischer Belastung. Kombination besser vermeiden.",
  },
  critical: {
    label: "Kritisch — potenziell lebensgefährlich",
    short: "Kritisch – lebensgefährlich",
    color: "text-risk-danger",
    bg: "bg-risk-danger/12 border-risk-danger/40",
    description:
      "Für diese Kombination sind schwere Verläufe bis hin zu Todesfällen dokumentiert (u. a. Atemdepression, Serotonin-Syndrom, kardiale Ereignisse). Bei Symptomen sofort 112.",
  },
  unknown: {
    label: "Datenlage unzureichend",
    short: "Datenlage unzureichend",
    color: "text-muted-foreground",
    bg: "bg-muted/30 border-border",
    description:
      "Für diese Kombination liegen keine ausreichenden belastbaren Daten vor. Die fehlende Evidenz bedeutet nicht, dass keine Wechselwirkung besteht.",
  },
};

/** Legacy-Level → neue Risikostufe. "synergy" ist keine eigene Stufe mehr. */
const LEVEL_TO_GRADE: Record<RiskLevel, RiskGrade> = {
  safe: "low",
  synergy: "moderate",
  caution: "moderate",
  unsafe: "high",
  danger: "critical",
  unknown: "unknown",
};

// ───────── Interaktions-Flags ─────────

export type InteractionFlag =
  | "sedation"
  | "respiratory"
  | "cardiovascular"
  | "serotonergic"
  | "stimulation"
  | "thermoregulatory"
  | "seizure"
  | "qt"
  | "psychosis"
  | "psychedelic_intensification"
  | "neurotoxicity"
  | "hepatorenal";

export const FLAG_META: Record<InteractionFlag, { label: string; icon: string; hint: string }> = {
  sedation: {
    label: "Sedierung",
    icon: "🌙",
    hint: "Verstärkte Dämpfung, Bewusstlosigkeitsrisiko",
  },
  respiratory: { label: "Atmung", icon: "🫁", hint: "Atemdepression möglich" },
  cardiovascular: { label: "Kardiovaskulär", icon: "❤️", hint: "Herzfrequenz und Blutdruck-Last" },
  serotonergic: { label: "Serotonerg", icon: "🧠", hint: "Serotonerge Überlastung möglich" },
  stimulation: { label: "Stimulation", icon: "⚡", hint: "Additive Übererregung, Schlafentzug" },
  thermoregulatory: { label: "Thermoregulation", icon: "🌡️", hint: "Überhitzung/Hyperthermie" },
  seizure: { label: "Krampfrisiko", icon: "⚠️", hint: "Krampfschwelle kann sinken" },
  qt: { label: "QT-Zeit", icon: "📈", hint: "Reizleitung des Herzens betroffen" },
  psychosis: { label: "Psychische Belastung", icon: "🌀", hint: "Verwirrung, Psychose-Risiko" },
  psychedelic_intensification: {
    label: "Psychedelische Verstärkung",
    icon: "✨",
    hint: "Wirkung kann unvorhersehbar intensiver werden",
  },
  neurotoxicity: { label: "Neurotoxische Last", icon: "🧪", hint: "Erhöhte neuronale Belastung" },
  hepatorenal: { label: "Leber/Niere", icon: "🫀", hint: "Abbauwege konkurrieren" },
};

// ───────── Evidenz ─────────

export type EvidenceLevel = "high" | "moderate" | "low" | "very_low" | "unclear";

export const EVIDENCE_META: Record<EvidenceLevel, { label: string; description: string }> = {
  high: { label: "Evidenz: hoch", description: "Mehrere hochwertige Human-Daten bzw. Reviews." },
  moderate: {
    label: "Evidenz: moderat",
    description: "Begrenzte Human-Daten, konsistente Quellen.",
  },
  low: {
    label: "Evidenz: niedrig",
    description: "Fallberichte, kleine Studien oder indirekte Evidenz.",
  },
  very_low: {
    label: "Evidenz: sehr niedrig",
    description: "Präklinische Daten oder rein mechanistische Ableitung.",
  },
  unclear: { label: "Datenlage unzureichend", description: "Keine belastbaren Daten verfügbar." },
};

// ───────── Mechanismus-Klassen ─────────

export type MechanismClass =
  | "gaba_positive"
  | "opioid_mu"
  | "nmda_antagonist"
  | "monoamine_releaser"
  | "monoamine_reuptake"
  | "maoi"
  | "serotonin_agonist"
  | "cannabinoid"
  | "anticholinergic"
  | "dissociative_other"
  | "alpha2_agonist"
  | "cardio_stimulant"
  | "mild_stimulant";

/** Klassen aus Kategorie + bekannten Einzelsubstanzen (keine Erfindung, nur Zuordnung). */
const CATEGORY_CLASSES: Partial<Record<SubstanceCategory, MechanismClass[]>> = {
  depressant: ["gaba_positive"],
  benzodiazepine: ["gaba_positive"],
  alcohol: ["gaba_positive", "nmda_antagonist"],
  opioid: ["opioid_mu"],
  dissociative: ["nmda_antagonist", "dissociative_other"],
  stimulant: ["monoamine_releaser", "monoamine_reuptake", "cardio_stimulant"],
  empathogen: ["monoamine_releaser", "serotonin_agonist", "cardio_stimulant"],
  psychedelic: ["serotonin_agonist"],
  cannabinoid: ["cannabinoid"],
  cathinone: ["monoamine_releaser", "monoamine_reuptake", "cardio_stimulant"],
  neuroleptic: [],
  medication: [],
  other: [],
};

const ID_CLASSES: Record<string, MechanismClass[]> = {
  moclobemide: ["maoi"],
  harmaline: ["maoi"],
  ayahuasca: ["maoi", "serotonin_agonist"],
  tranylcypromine: ["maoi"],
  phenelzine: ["maoi"],
  selegiline: ["maoi"],
  sertraline: ["monoamine_reuptake", "serotonin_agonist"],
  fluoxetine: ["monoamine_reuptake", "serotonin_agonist"],
  citalopram: ["monoamine_reuptake", "serotonin_agonist"],
  escitalopram: ["monoamine_reuptake", "serotonin_agonist"],
  venlafaxine: ["monoamine_reuptake", "serotonin_agonist"],
  tramadol: ["opioid_mu", "monoamine_reuptake", "serotonin_agonist"],
  mirtazapine: ["serotonin_agonist"],
  lithium: ["serotonin_agonist"],
  ssri: ["monoamine_reuptake", "serotonin_agonist"],
  maoi: ["maoi"],
  // Koffein/Nikotin sind keine Monoamin-Freisetzer — nur milde Herz-Kreislauf-Last.
  caffeine: ["mild_stimulant"],
  nicotine: ["mild_stimulant"],
  xylazine: ["alpha2_agonist"],
};

export function mechanismClasses(id: string): MechanismClass[] {
  const s = SUBSTANCES.find((x) => x.id === id);
  const explicit = ID_CLASSES[id];
  if (explicit) return Array.from(new Set(explicit));
  return Array.from(new Set(s ? (CATEGORY_CLASSES[s.category] ?? []) : []));
}

type MechEntry = { level: RiskLevel; reason: string; mechanism?: string; evidence: EvidenceLevel };

/** Mechanismus-Matrix: greift, bevor die grobe Kategorie-Matrix zieht. */
const MECHANISM_MATRIX: Array<{ a: MechanismClass; b: MechanismClass } & MechEntry> = [
  {
    a: "maoi",
    b: "monoamine_releaser",
    level: "danger",
    reason:
      "MAO-Hemmung plus Monoamin-Freisetzer: hypertensive Krise und Serotonin-Syndrom sind dokumentiert.",
    mechanism:
      "Der Abbau von Serotonin/Noradrenalin ist blockiert, während gleichzeitig massiv ausgeschüttet wird — die Konzentration kann unkontrolliert steigen.",
    evidence: "moderate",
  },
  {
    a: "maoi",
    b: "monoamine_reuptake",
    level: "danger",
    reason: "MAO-Hemmung plus Wiederaufnahmehemmung ist mit Serotonin-Syndrom assoziiert.",
    evidence: "moderate",
  },
  {
    a: "maoi",
    b: "serotonin_agonist",
    level: "unsafe",
    reason: "Serotonerge Last kann sich stark und schwer kalkulierbar addieren.",
    evidence: "low",
  },
  {
    a: "opioid_mu",
    b: "gaba_positive",
    level: "danger",
    reason: "µ-Opioid-Agonismus plus GABAerge Dämpfung: Atemdepression ist gut dokumentiert.",
    mechanism:
      "Opioide senken die CO₂-Antwort des Atemzentrums, GABAerge Substanzen dämpfen zusätzlich — Warnsymptome können ausbleiben.",
    evidence: "high",
  },
  {
    a: "gaba_positive",
    b: "gaba_positive",
    level: "danger",
    reason: "Zwei GABAerge Substanzen wirken überadditiv auf Atmung und Bewusstsein.",
    evidence: "high",
  },
  {
    a: "gaba_positive",
    b: "nmda_antagonist",
    level: "unsafe",
    reason:
      "Starke Sedierung, Ataxie und Erbrechen im Liegen (Aspirationsrisiko) sind beschrieben.",
    evidence: "low",
  },
  {
    a: "alpha2_agonist",
    b: "opioid_mu",
    level: "danger",
    reason:
      "Xylazin plus Opioid kann Sedierung, niedrigen Blutdruck und Atemdepression schwerer und länger machen.",
    evidence: "moderate",
  },
  {
    a: "alpha2_agonist",
    b: "gaba_positive",
    level: "unsafe",
    reason: "Additive Sedierung, Kreislaufabfall und Bewusstlosigkeit sind möglich.",
    evidence: "low",
  },
  {
    a: "monoamine_releaser",
    b: "monoamine_releaser",
    level: "unsafe",
    reason: "Additive Herz-Kreislauf- und Temperaturlast; Wirkung ist schlecht abschätzbar.",
    evidence: "moderate",
  },
  {
    a: "monoamine_releaser",
    b: "monoamine_reuptake",
    level: "unsafe",
    reason: "Freisetzer plus Wiederaufnahmehemmer: erhöhte serotonerge und kardiovaskuläre Last.",
    evidence: "moderate",
  },
  {
    a: "monoamine_releaser",
    b: "cardio_stimulant",
    level: "unsafe",
    reason: "Kombinierte sympathomimetische Belastung von Herz und Kreislauf.",
    evidence: "low",
  },
  {
    a: "mild_stimulant",
    b: "monoamine_releaser",
    level: "caution",
    reason:
      "Zusätzliche Herz-Kreislauf- und Temperaturlast — in Maßen meist unproblematisch, in großen Mengen (Energy-Drinks, Kettenrauchen) belastend.",
    evidence: "low",
  },
  {
    a: "mild_stimulant",
    b: "mild_stimulant",
    level: "caution",
    reason: "Puls und Blutdruck steigen etwas; in üblichen Mengen meist unproblematisch.",
    evidence: "low",
  },
  {
    a: "mild_stimulant",
    b: "opioid_mu",
    level: "caution",
    reason:
      "Koffein bzw. Nikotin überdecken Müdigkeit — die atemdämpfende Wirkung des Opioids bleibt voll bestehen.",
    evidence: "low",
  },
  {
    a: "mild_stimulant",
    b: "nmda_antagonist",
    level: "caution",
    reason: "Wacher, aber nicht klarer; Herz-Kreislauf-Last steigt leicht.",
    evidence: "very_low",
  },
  {
    a: "mild_stimulant",
    b: "cardio_stimulant",
    level: "caution",
    reason: "Herzfrequenz und Blutdruck steigen zusätzlich; Menge klein halten.",
    evidence: "low",
  },
  {
    a: "serotonin_agonist",
    b: "serotonin_agonist",
    level: "caution",
    reason: "Serotonerge Effekte können sich verstärken; Wirkung schwer steuerbar.",
    evidence: "low",
  },
  {
    a: "serotonin_agonist",
    b: "monoamine_releaser",
    level: "caution",
    reason:
      "Deutlich intensivere, teils unvorhersehbare Wirkung; Kreislauf- und Temperaturlast steigt.",
    evidence: "low",
  },
  {
    a: "anticholinergic",
    b: "serotonin_agonist",
    level: "unsafe",
    reason: "Delirante und psychedelische Effekte können sich zu schwerer Verwirrung addieren.",
    evidence: "very_low",
  },
  {
    a: "cannabinoid",
    b: "serotonin_agonist",
    level: "caution",
    reason: "Cannabis kann psychedelische Effekte deutlich verstärken und Angst begünstigen.",
    evidence: "low",
  },
];

function matchMechanism(idA: string, idB: string): MechEntry | undefined {
  const ca = mechanismClasses(idA);
  const cb = mechanismClasses(idB);
  let best: MechEntry | undefined;
  const severity: RiskLevel[] = ["danger", "unsafe", "caution", "synergy", "unknown", "safe"];
  for (const e of MECHANISM_MATRIX) {
    const hit = (ca.includes(e.a) && cb.includes(e.b)) || (ca.includes(e.b) && cb.includes(e.a));
    if (!hit) continue;
    if (!best || severity.indexOf(e.level) < severity.indexOf(best.level)) best = e;
  }
  return best;
}

// ───────── Flags ableiten (nur aus vorhandenen Daten) ─────────

const TEXT_FLAGS: Array<{ re: RegExp; flag: InteractionFlag }> = [
  { re: /atem|respirator|hypox|blaue lippen/i, flag: "respiratory" },
  { re: /sedier|dämpf|bewusstlos|blackout|schlaf ein|ataxi/i, flag: "sedation" },
  { re: /herz|kardio|blutdruck|kreislauf|vasokonstrikt|puls/i, flag: "cardiovascular" },
  { re: /serotonin|serotonerg|5-ht/i, flag: "serotonergic" },
  { re: /stimulan|übererreg|schlafentzug|aufputsch/i, flag: "stimulation" },
  { re: /hitze|hyperthermi|temperatur|thermoregul|überhitz/i, flag: "thermoregulatory" },
  { re: /krampf|krampfschwelle|anfall/i, flag: "seizure" },
  { re: /qt|reizleitung|arrhythmi/i, flag: "qt" },
  { re: /psychose|paranoi|verwirr|delir|panik/i, flag: "psychosis" },
  { re: /psychedelisch|trip|halluzin/i, flag: "psychedelic_intensification" },
  { re: /neurotox/i, flag: "neurotoxicity" },
  { re: /leber|niere|cyp|abbau/i, flag: "hepatorenal" },
];

const CLASS_FLAGS: Partial<Record<MechanismClass, InteractionFlag[]>> = {
  gaba_positive: ["sedation", "respiratory"],
  opioid_mu: ["respiratory", "sedation"],
  nmda_antagonist: ["sedation"],
  monoamine_releaser: ["cardiovascular", "stimulation", "thermoregulatory"],
  monoamine_reuptake: ["serotonergic"],
  maoi: ["serotonergic", "cardiovascular"],
  serotonin_agonist: ["serotonergic", "psychedelic_intensification"],
  cardio_stimulant: ["cardiovascular"],
  anticholinergic: ["psychosis"],
  cannabinoid: [],
  dissociative_other: [],
  alpha2_agonist: ["sedation", "cardiovascular"],
  mild_stimulant: ["cardiovascular"],
};

function deriveFlags(
  idA: string,
  idB: string,
  info: RiskInfo,
  grade: RiskGrade,
): InteractionFlag[] {
  const text = [info.reason, info.mechanism ?? "", info.expert ?? ""].join(" ");
  const flags = new Set<InteractionFlag>();
  for (const { re, flag } of TEXT_FLAGS) if (re.test(text)) flags.add(flag);

  // Klassen-Flags nur, wenn beide Substanzen dieselbe Achse belasten —
  // sonst würden wir Risiken behaupten, die aus den Daten nicht folgen.
  if (grade !== "unknown" && grade !== "low") {
    const fa = new Set(mechanismClasses(idA).flatMap((c) => CLASS_FLAGS[c] ?? []));
    const fb = new Set(mechanismClasses(idB).flatMap((c) => CLASS_FLAGS[c] ?? []));
    for (const f of fa) if (fb.has(f)) flags.add(f);
  }
  return Array.from(flags);
}

// ───────── Öffentliche API ─────────

export interface MixAssessment {
  a: string;
  b: string;
  /** Legacy-Level, für bestehende Komponenten. */
  legacyLevel: RiskLevel;
  grade: RiskGrade;
  reason: string;
  mechanism?: string;
  expert?: string;
  flags: InteractionFlag[];
  evidence: EvidenceLevel;
  /** Woher stammt die Bewertung? */
  basis: "pair" | "mechanism" | "category" | "none" | "same";
}

const BASIS_EVIDENCE: Record<MixAssessment["basis"], EvidenceLevel> = {
  pair: "moderate",
  mechanism: "low",
  category: "very_low",
  same: "low",
  none: "unclear",
};

export const BASIS_LABEL: Record<MixAssessment["basis"], string> = {
  pair: "Spezifische Substanzkombination",
  mechanism: "Pharmakologischer Mechanismus",
  category: "Substanzkategorie (Näherung)",
  same: "Gleiche Substanz / Re-Dose",
  none: "Keine ausreichende Datenbasis",
};

const PREFER_MECHANISM = new Set(["caffeine", "nicotine"]);

export function evaluatePair(idA: string, idB: string): MixAssessment {
  const legacyBasis = assessPairBasis(idA, idB);

  // 1. exakter Paar-Override, 4. same substance → direkt übernehmen
  if (legacyBasis.basis === "pair" || legacyBasis.basis === "same") {
    const info = legacyBasis.info;
    const grade = LEVEL_TO_GRADE[info.level];
    return {
      a: idA,
      b: idB,
      legacyLevel: info.level,
      grade,
      reason: info.reason,
      mechanism: info.mechanism,
      expert: info.expert,
      flags: deriveFlags(idA, idB, info, grade),
      evidence: BASIS_EVIDENCE[legacyBasis.basis],
      basis: legacyBasis.basis,
    };
  }

  // 2. Mechanismus-Matrix
  const mech = matchMechanism(idA, idB);
  const catInfo = legacyBasis.basis === "category" ? legacyBasis.info : undefined;
  const severity: RiskLevel[] = ["danger", "unsafe", "caution", "synergy", "unknown", "safe"];
  // Für Substanzen mit genauer Mechanismus-Zuordnung (Koffein, Nikotin) ist die
  // Mechanismus-Bewertung präziser als die grobe Kategorie „Stimulans“.
  const preferMech = PREFER_MECHANISM.has(idA) || PREFER_MECHANISM.has(idB);
  const mechSev = mech ? severity.indexOf(mech.level) : -1;
  const catSev = catInfo ? severity.indexOf(catInfo.level) : -1;
  if (mech && (!catInfo || (preferMech ? mechSev !== catSev : mechSev <= catSev))) {
    const info: RiskInfo = {
      level: mech.level,
      reason: mech.reason,
      mechanism: mech.mechanism ?? catInfo?.mechanism,
      expert: catInfo?.expert,
    };
    const grade = LEVEL_TO_GRADE[info.level];
    return {
      a: idA,
      b: idB,
      legacyLevel: info.level,
      grade,
      reason: info.reason,
      mechanism: info.mechanism,
      expert: info.expert,
      flags: deriveFlags(idA, idB, info, grade),
      evidence: mech.evidence,
      basis: "mechanism",
    };
  }

  // 3. Kategorie-Matrix (Fallback) / 4. unknown
  const info = legacyBasis.info;
  const grade = LEVEL_TO_GRADE[info.level];
  return {
    a: idA,
    b: idB,
    legacyLevel: info.level,
    grade,
    reason:
      legacyBasis.basis === "none"
        ? "Für diese Kombination liegen keine ausreichenden belastbaren Daten vor. Die fehlende Evidenz bedeutet nicht, dass keine Wechselwirkung besteht."
        : info.reason,
    mechanism: info.mechanism,
    expert: info.expert,
    flags: deriveFlags(idA, idB, info, grade),
    evidence: BASIS_EVIDENCE[legacyBasis.basis],
    basis: legacyBasis.basis,
  };
}

export interface MixResult {
  grade: RiskGrade;
  pairs: MixAssessment[];
  /** Alle Flags über alle Paare hinweg. */
  flags: InteractionFlag[];
  /** Schlechteste (= schwächste) Evidenz der ausschlaggebenden Paare. */
  evidence: EvidenceLevel;
  /** Repräsentative Begründung des schwerwiegendsten Paares. */
  reason: string;
  driver?: MixAssessment;
}

export function evaluateMix(ids: string[]): MixResult {
  const pairs: MixAssessment[] = [];
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) pairs.push(evaluatePair(ids[i], ids[j]));
  }
  if (pairs.length === 0) {
    return {
      grade: "low",
      pairs,
      flags: [],
      evidence: "unclear",
      reason: "Noch keine Kombination gewählt.",
    };
  }
  let driver = pairs[0];
  for (const p of pairs) {
    if (RISK_GRADE_ORDER.indexOf(p.grade) < RISK_GRADE_ORDER.indexOf(driver.grade)) driver = p;
  }
  const flags = Array.from(new Set(pairs.flatMap((p) => p.flags)));
  return {
    grade: driver.grade,
    pairs,
    flags,
    evidence: driver.evidence,
    reason: driver.reason,
    driver,
  };
}

/** Für Bestands-Code, der weiterhin RiskInfo erwartet. */
export function toRiskInfo(a: MixAssessment): RiskInfo {
  return assessPair(a.a, a.b);
}
