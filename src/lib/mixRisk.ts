// Risiko-Parameter-Modell für Mischkonsum.
//
// Idee: Statt nur einer Ampel pro Paar zeigen wir, WELCHE Körpersysteme durch
// die konkrete Auswahl belastet werden. Jede Substanz bekommt ein Basis-Profil
// (0–4 je Achse), Kombinationen werden bewusst NICHT additiv gerechnet:
// zwei Atemdämpfer sind gefährlicher als die Summe ihrer Einzelrisiken.
//
// Quellen für die Einordnung: TripSit Combo-Matrix, PsychonautWiki,
// EMCDDA Risk Assessments, Baumeister 2015 (NPS-Kardiotoxizität),
// Boyer & Shannon 2005 (Serotonin-Syndrom, NEJM), White & Irvine 1999
// (Opioid-induzierte Atemdepression).

import { SUBSTANCES, type Substance, type SubstanceCategory } from "./substances";

export type RiskAxis =
  | "respiratory"
  | "cardio"
  | "thermo"
  | "serotonin"
  | "consciousness"
  | "organ";

export const RISK_AXES: RiskAxis[] = [
  "respiratory",
  "cardio",
  "thermo",
  "serotonin",
  "consciousness",
  "organ",
];

export interface AxisMeta {
  label: string;
  short: string;
  /** Was dieser Parameter im Körper beschreibt (Alltagssprache). */
  description: string;
  /** Pharmakologische Vertiefung für den Experten-Modus. */
  expert: string;
  /** Beobachtbare Warnzeichen. */
  signs: string[];
  /** Konkrete Safer-Use-Maßnahme, wenn dieser Parameter hoch ist. */
  action: string;
}

export const AXIS_META: Record<RiskAxis, AxisMeta> = {
  respiratory: {
    label: "Atemdepression",
    short: "Atmung",
    description:
      "Wie stark die Kombination den Atemantrieb dämpft. Der häufigste Weg, auf dem Mischkonsum tödlich endet.",
    expert:
      "Additive Hemmung am Hirnstamm-Atemzentrum (µ-Opioid-Rezeptor + GABA-A-Modulation). Die Dosis-Wirkungs-Kurve ist bei Kombination nach links verschoben — supra-additiv, nicht additiv.",
    signs: [
      "Atemfrequenz unter 10/min, flach oder aussetzend",
      "Schnarchendes oder gurgelndes Atmen",
      "Blaue Lippen, blasse oder graue Haut",
      "Nicht erweckbar auf lautes Ansprechen oder Schmerzreiz",
    ],
    action:
      "Niemals allein. Stabile Seitenlage bei Schläfrigkeit, Naloxon-Nasenspray griffbereit bei Opioid-Beteiligung, bei flacher Atmung sofort 112.",
  },
  cardio: {
    label: "Herz & Kreislauf",
    short: "Herz",
    description:
      "Belastung von Puls, Blutdruck und Herzrhythmus. Relevant für Herzrasen, Brustschmerz und Kollaps.",
    expert:
      "Noradrenerge Überstimulation, Vasokonstriktion und QT-Verlängerung. Kokain zusätzlich Natriumkanal-Blockade; Kombination mit weiteren Stimulanzien erhöht Arrhythmie- und Infarktrisiko überproportional.",
    signs: [
      "Puls dauerhaft über 140 in Ruhe",
      "Druck oder Schmerz in der Brust, Ausstrahlung in Arm/Kiefer",
      "Starke Kopfschmerzen, Sehstörungen (Blutdruckspitze)",
      "Kalter Schweiß, Schwindel beim Aufstehen",
    ],
    action:
      "Nicht nachlegen, hinsetzen, kühlen, langsam atmen. Kein weiteres Stimulans. Brustschmerz über wenige Minuten → 112.",
  },
  thermo: {
    label: "Überhitzung & Dehydrierung",
    short: "Hitze",
    description:
      "Risiko, dass Körpertemperatur und Flüssigkeitshaushalt entgleisen — im Club durch Tanzen und Hitze verstärkt.",
    expert:
      "Serotonerg/dopaminerg getriebene Hyperthermie plus periphere Vasokonstriktion behindert Wärmeabgabe. Gegenrisiko: Hyponatriämie durch SIADH bei exzessiver Wasserzufuhr (MDMA).",
    signs: [
      "Heiße, trockene Haut trotz Anstrengung",
      "Muskelzittern, Krämpfe, Steifheit",
      "Verwirrtheit, Sprachprobleme",
      "Kein Wasserlassen über mehrere Stunden",
    ],
    action:
      "Jede Stunde Tanzpause im Kühlen, ca. 250–500 ml Wasser pro Stunde (nicht mehr), Elektrolyte. Bei heißer Haut + Verwirrtheit sofort kühlen und 112.",
  },
  serotonin: {
    label: "Serotonin-Überlastung",
    short: "Serotonin",
    description:
      "Gefahr eines Serotonin-Syndroms, wenn mehrere Substanzen Serotonin freisetzen oder dessen Abbau blockieren.",
    expert:
      "Kombination aus Freisetzern (MDMA, Cathinone), Wiederaufnahmehemmern (Kokain, Tramadol, DXM, SSRI) und MAO-Hemmern. Hunter-Kriterien: Klonus, Hyperreflexie, Agitation, Hyperthermie.",
    signs: [
      "Muskelzucken, unwillkürliches Zittern der Beine (Klonus)",
      "Starkes Schwitzen bei gleichzeitigem Frieren",
      "Weite Pupillen, Unruhe, Durchfall",
      "Fieber über 39 °C mit Muskelsteifheit",
    ],
    action:
      "Keine weiteren serotonergen Substanzen, keine MAO-Hemmer. Kühlen, ruhige Umgebung. Bei Zuckungen + Fieber ist das ein Notfall → 112.",
  },
  consciousness: {
    label: "Bewusstsein & Kontrollverlust",
    short: "Bewusstsein",
    description:
      "Wie wahrscheinlich Blackout, Umkippen oder Handlungsunfähigkeit werden — inklusive Erstickungsgefahr durch Erbrechen.",
    expert:
      "Sedierung, Amnesie und dissoziative Anästhesie schalten Schutzreflexe ab. Aspirationsrisiko steigt stark, sobald Erbrechen bei reduziertem Würgereflex auftritt.",
    signs: [
      "Sprache verwaschen, Person kippt weg",
      "Erinnerungslücken, wiederholte gleiche Fragen",
      "Erbrechen im Liegen",
      "Person reagiert nicht mehr sinnvoll auf Ansprache",
    ],
    action:
      "Sitter festlegen, der nüchtern bleibt. Stabile Seitenlage bei Schläfrigkeit, nie allein schlafen lassen, keine Treppen/Wasser/Straßenverkehr.",
  },
  organ: {
    label: "Organ- & Nervenbelastung",
    short: "Organe",
    description:
      "Längerfristige Belastung von Leber, Nieren, Blase und Nervensystem — auch wenn die Nacht gut ausgeht.",
    expert:
      "CYP-Konkurrenz (z. B. CYP2D6 bei MDMA) verschiebt Plasmaspiegel; Rhabdomyolyse bei Hyperthermie belastet die Nieren; Ketamin-Urotoxizität und Lachgas-B12-Depletion sind kumulativ.",
    signs: [
      "Dunkler Urin, Flankenschmerz",
      "Anhaltende Übelkeit, gelbe Augen",
      "Brennen beim Wasserlassen (Ketamin-Blase)",
      "Kribbeln oder Taubheit in Händen/Füßen (Lachgas)",
    ],
    action:
      "Abstände einhalten, gut trinken, keine Kombination mit Paracetamol-Exzess oder Alkohol als 'Runterkommer'. Bei anhaltenden Beschwerden ärztlich abklären.",
  },
};

type AxisScores = Record<RiskAxis, number>;

const ZERO: AxisScores = {
  respiratory: 0,
  cardio: 0,
  thermo: 0,
  serotonin: 0,
  consciousness: 0,
  organ: 0,
};

const mk = (p: Partial<AxisScores>): AxisScores => ({ ...ZERO, ...p });

/** Basisprofil nach Substanzklasse (0 = unauffällig, 4 = kritisch). */
const CATEGORY_PROFILE: Record<SubstanceCategory, AxisScores> = {
  opioid: mk({ respiratory: 3, cardio: 1, consciousness: 3, organ: 1 }),
  benzodiazepine: mk({ respiratory: 2, consciousness: 3, organ: 1 }),
  depressant: mk({ respiratory: 2, cardio: 1, consciousness: 3, organ: 1 }),
  alcohol: mk({ respiratory: 2, cardio: 1, thermo: 1, consciousness: 3, organ: 2 }),
  stimulant: mk({ cardio: 3, thermo: 2, serotonin: 1, consciousness: 1, organ: 2 }),
  cathinone: mk({ cardio: 3, thermo: 2, serotonin: 2, consciousness: 1, organ: 2 }),
  empathogen: mk({ cardio: 2, thermo: 3, serotonin: 3, consciousness: 1, organ: 2 }),
  psychedelic: mk({ cardio: 1, thermo: 1, serotonin: 2, consciousness: 2 }),
  dissociative: mk({ respiratory: 1, cardio: 1, consciousness: 3, organ: 2 }),
  cannabinoid: mk({ cardio: 1, consciousness: 2, organ: 1 }),
  neuroleptic: mk({ respiratory: 1, cardio: 2, thermo: 1, consciousness: 2, organ: 1 }),
  other: mk({ cardio: 1, consciousness: 1, organ: 1 }),
};

/** Substanz-spezifische Korrekturen, wo die Klasse zu grob ist. */
const SUBSTANCE_OVERRIDES: Record<string, Partial<AxisScores>> = {
  // Opioide mit extremer Potenz
  fentanyl: { respiratory: 4, consciousness: 4 },
  isotonitazene: { respiratory: 4, consciousness: 4 },
  metonitazene: { respiratory: 4, consciousness: 4 },
  etonitazene: { respiratory: 4, consciousness: 4 },
  protonitazepyne: { respiratory: 4, consciousness: 4 },
  brorphine: { respiratory: 4, consciousness: 4 },
  "u-47700": { respiratory: 4, consciousness: 3 },
  "u-48800": { respiratory: 4, consciousness: 3 },
  "u-49900": { respiratory: 4, consciousness: 3 },
  "ah-7921": { respiratory: 4, consciousness: 3 },
  heroin: { respiratory: 4, consciousness: 3 },
  morphine: { respiratory: 3 },
  methadone: { respiratory: 3, cardio: 3, organ: 2 },
  buprenorphine: { respiratory: 2 },
  tramadol: { respiratory: 2, serotonin: 3, organ: 2 },
  tapentadol: { serotonin: 2 },
  codeine: { respiratory: 2, serotonin: 1 },
  tilidin: { respiratory: 2 },
  "o-dsmt": { respiratory: 3 },
  kratom: { respiratory: 1, serotonin: 1, organ: 2 },
  "7-oh-mitragynin": { respiratory: 3, consciousness: 3 },
  // Sedativa
  ghb: { respiratory: 3, consciousness: 4 },
  phenibut: { respiratory: 2, consciousness: 3, organ: 2 },
  clonazolam: { respiratory: 3, consciousness: 4 },
  flualprazolam: { respiratory: 3, consciousness: 4 },
  bromazolam: { respiratory: 2, consciousness: 4 },
  etizolam: { respiratory: 2, consciousness: 3 },
  zolpidem: { consciousness: 4 },
  zopiclone: { consciousness: 3 },
  promethazine: { cardio: 2, consciousness: 3 },
  pregabalin: { respiratory: 2, consciousness: 3 },
  gabapentin: { respiratory: 1, consciousness: 2 },
  // Stimulanzien
  cocaine: { cardio: 4, thermo: 2, serotonin: 2, organ: 3 },
  methamphetamine: { cardio: 3, thermo: 3, serotonin: 2, organ: 3 },
  amphetamine: { cardio: 3, thermo: 2, organ: 2 },
  caffeine: { cardio: 1, thermo: 1, organ: 0 },
  nicotine: { cardio: 1, organ: 1 },
  modafinil: { cardio: 1, thermo: 0, organ: 1 },
  methylphenidate: { cardio: 2, thermo: 1 },
  "4-fa": { cardio: 3, thermo: 3, serotonin: 3 },
  "2-fa": { cardio: 2, thermo: 2 },
  poppers: { cardio: 3, organ: 2, consciousness: 1 },
  // Entaktogene / stark serotonerg
  mdma: { serotonin: 3, thermo: 3, cardio: 2, organ: 2 },
  mda: { serotonin: 3, thermo: 3, cardio: 3 },
  mdea: { serotonin: 3, thermo: 2 },
  "6-apb": { serotonin: 3, cardio: 3, thermo: 2 },
  methylone: { serotonin: 3, thermo: 2 },
  mdai: { serotonin: 3 },
  pma: { serotonin: 4, thermo: 4, cardio: 4, organ: 3 },
  pmma: { serotonin: 4, thermo: 4, cardio: 4, organ: 3 },
  "mmda-2": { serotonin: 3, thermo: 2 },
  bzp: { cardio: 3, serotonin: 2 },
  tfmpp: { serotonin: 3 },
  // Pyrrolidin-Cathinone: sehr lange, zwanghafte Redose-Muster
  "alpha-pvp": { cardio: 3, thermo: 3, consciousness: 2, organ: 3 },
  mdpv: { cardio: 3, thermo: 3, consciousness: 2, organ: 3 },
  "a-php": { cardio: 3, thermo: 3, organ: 3 },
  mdphp: { cardio: 3, thermo: 3, organ: 3 },
  "alpha-pbp": { cardio: 3, thermo: 2, organ: 3 },
  "alpha-pcyp": { cardio: 3, organ: 3 },
  "alpha-phpp": { cardio: 3, organ: 3 },
  "4-me-pvp": { cardio: 3, organ: 3 },
  mdpbp: { cardio: 3, organ: 3 },
  pv9: { cardio: 3, organ: 3 },
  "3mmc": { cardio: 3, serotonin: 2, thermo: 2 },
  "3-cmc": { cardio: 3, serotonin: 2 },
  mephedrone: { cardio: 3, serotonin: 3, thermo: 2 },
  // Psychedelika mit kardialem Profil
  "25i-nbome": { cardio: 4, thermo: 3, serotonin: 3, organ: 2 },
  "25c-nbome": { cardio: 4, thermo: 3, serotonin: 3, organ: 2 },
  "25b-nbome": { cardio: 4, thermo: 3, serotonin: 3, organ: 2 },
  doc: { cardio: 3, thermo: 2, serotonin: 3 },
  dom: { cardio: 3, thermo: 2, serotonin: 3 },
  dob: { cardio: 3, thermo: 2, serotonin: 3 },
  "5-meo-dmt": { cardio: 2, serotonin: 3, consciousness: 3 },
  ibogaine: { cardio: 4, serotonin: 2, consciousness: 3, organ: 3 },
  lsd: { serotonin: 2, consciousness: 2 },
  salvia: { consciousness: 3 },
  // Dissoziativa
  ketamine: { consciousness: 3, organ: 3 },
  "3-meo-pcp": { cardio: 2, consciousness: 4, organ: 2 },
  pcp: { cardio: 2, consciousness: 4, organ: 2 },
  mxe: { consciousness: 4, organ: 2 },
  dxm: { serotonin: 3, consciousness: 3, organ: 2 },
  nitrous: { respiratory: 2, consciousness: 2, organ: 3 },
  // Sonstige
  alcohol: { respiratory: 2, consciousness: 3, organ: 3, thermo: 1 },
  "mdmb-4en-pinaca": { cardio: 2, consciousness: 4, organ: 2 },
  "adb-butinaca": { cardio: 2, consciousness: 4, organ: 2 },
  thcp: { cardio: 2, consciousness: 3 },
  quetiapine: { cardio: 2, consciousness: 3 },
  olanzapine: { cardio: 2, consciousness: 3 },
  mirtazapine: { serotonin: 2, consciousness: 3 },
  selegiline: { serotonin: 4, cardio: 3 },
  kava: { consciousness: 2, organ: 3 },
  kanna: { serotonin: 2 },
  clonidine: { cardio: 2, consciousness: 2 },
  dexmedetomidine: { respiratory: 2, cardio: 2, consciousness: 3 },
};

/** MAO-Hemmung oder starke CYP-Blockade — macht Serotonin-Kombis unkalkulierbar. */
const MAOI_IDS = new Set(["selegiline", "ibogaine"]);

export function substanceProfile(s: Substance): AxisScores {
  return { ...CATEGORY_PROFILE[s.category], ...(SUBSTANCE_OVERRIDES[s.id] ?? {}) };
}

export type AxisLevel = 0 | 1 | 2 | 3 | 4;

export const AXIS_LEVEL_LABEL: Record<AxisLevel, string> = {
  0: "unauffällig",
  1: "gering",
  2: "erhöht",
  3: "hoch",
  4: "kritisch",
};

export interface AxisResult {
  axis: RiskAxis;
  /** 0–4, gerundet für die Anzeige. */
  level: AxisLevel;
  /** Ungerundeter Score, nützlich für Sortierung. */
  score: number;
  /** Substanzen, die diesen Parameter maßgeblich treiben. */
  drivers: string[];
  /** Erklärt, warum die Kombination über dem Einzelrisiko liegt. */
  interaction?: string;
}

export interface MixRiskProfile {
  axes: AxisResult[];
  /** Achsen ab "erhöht", nach Score sortiert. */
  top: AxisResult[];
  /** Kürzeste und längste Wirkdauer der Auswahl (Stunden), wenn ableitbar. */
  durationSpread?: {
    shortest: { name: string; hours: number };
    longest: { name: string; hours: number };
  };
}

/** Extrahiert die obere Grenze der Wirkdauer in Stunden aus Freitext wie "8–12 h" / "45–90 min". */
export function parseDurationHours(text: string): number | undefined {
  const m = text.match(/(\d+(?:[.,]\d+)?)\s*(?:[–\-—]\s*(\d+(?:[.,]\d+)?))?\s*(h|std|min)/i);
  if (!m) return undefined;
  const upper = Number((m[2] ?? m[1]).replace(",", "."));
  if (!Number.isFinite(upper)) return undefined;
  return /min/i.test(m[3]) ? upper / 60 : upper;
}

const clamp = (n: number) => Math.max(0, Math.min(4, n));

function driversFor(subs: Substance[], axis: RiskAxis, min = 2): string[] {
  return subs
    .filter((s) => substanceProfile(s)[axis] >= min)
    .sort((a, b) => substanceProfile(b)[axis] - substanceProfile(a)[axis])
    .map((s) => s.name);
}

/**
 * Berechnet das Risiko-Parameter-Profil für eine Auswahl von Substanz-IDs.
 * Kombinationen werden supra-additiv gewertet: der höchste Einzelwert plus
 * ein Aufschlag, wenn mehrere Substanzen dieselbe Achse belasten.
 */
export function mixRiskProfile(ids: string[]): MixRiskProfile {
  const subs = ids
    .map((id) => SUBSTANCES.find((s) => s.id === id))
    .filter((s): s is Substance => !!s);

  const results: AxisResult[] = RISK_AXES.map((axis) => {
    const values = subs.map((s) => substanceProfile(s)[axis]).sort((a, b) => b - a);
    const base = values[0] ?? 0;
    const second = values[1] ?? 0;
    let score = base;
    let interaction: string | undefined;

    if (axis === "organ" && subs.length >= 2 && second >= 1) {
      // Organbelastung ist eher kumulativ als akut supra-additiv.
      score = base + 0.4; // bleibt unter der nächsten Stufe, wenn die Basis nicht selbst kritisch ist
    } else if (subs.length >= 2 && second >= 1) {
      // Zwei Substanzen auf derselben Achse: überproportionaler Aufschlag.
      score = base + (second >= 2 ? 1.5 : 0.5);
      const third = values[2] ?? 0;
      if (third >= 2) score += 0.5;
      if (second >= 2) {
        interaction = `Mehrere Substanzen belasten dieses System gleichzeitig — die Wirkung addiert sich nicht nur, sie verstärkt sich.`;
      }
    }

    // Achsen-spezifische Sonderregeln
    if (axis === "respiratory") {
      const depressants = subs.filter((s) => substanceProfile(s).respiratory >= 2);
      const hasOpioid = subs.some((s) => s.category === "opioid");
      if (hasOpioid && depressants.length >= 2) {
        score = 4;
        interaction =
          "Opioid plus ein zweiter Atemdämpfer (Benzo, Alkohol, GHB, Pregabalin) — die häufigste Konstellation bei tödlichen Überdosierungen.";
      } else if (depressants.length >= 2) {
        score = Math.max(score, 3.5);
        interaction =
          "Zwei dämpfende Substanzen wirken am selben Atemzentrum — die gefährliche Dosis liegt dadurch deutlich niedriger als einzeln.";
      }
    }

    if (axis === "serotonin") {
      const maoi = subs.filter((s) => MAOI_IDS.has(s.id));
      const serotonergic = subs.filter((s) => substanceProfile(s).serotonin >= 2);
      if (maoi.length > 0 && serotonergic.length >= 2) {
        score = 4;
        interaction = `MAO-Hemmung (${maoi.map((s) => s.name).join(", ")}) blockiert den Abbau — Serotonin staut sich unkontrolliert auf. Diese Kombination gilt als potenziell tödlich.`;
      } else if (serotonergic.length >= 2) {
        score = Math.max(score, 3);
        interaction =
          "Mehrere serotonerge Substanzen: Freisetzung plus Wiederaufnahmehemmung ist die klassische Auslöser-Konstellation für ein Serotonin-Syndrom.";
      }
    }

    if (axis === "thermo") {
      const hot = subs.filter((s) => substanceProfile(s).thermo >= 2);
      if (hot.length >= 2) {
        score = Math.max(score, 3.5);
        interaction =
          "Zwei hitzetreibende Substanzen im Club: Wärmeproduktion steigt, während die Gefäßverengung die Abgabe bremst.";
      }
    }

    if (axis === "cardio") {
      const cardiacs = subs.filter((s) => substanceProfile(s).cardio >= 3);
      if (cardiacs.length >= 2) {
        score = Math.max(score, 4);
        interaction =
          "Zwei stark kreislaufaktive Substanzen — Blutdruckspitzen und Rhythmusstörungen werden deutlich wahrscheinlicher.";
      }
      const hasCocaine = subs.some((s) => s.id === "cocaine");
      const hasAlcohol = subs.some((s) => s.id === "alcohol");
      if (hasCocaine && hasAlcohol) {
        score = 4;
        interaction =
          "Kokain + Alkohol bildet Cocaethylen in der Leber: länger wirksam, stärker herztoxisch als Kokain allein.";
      }
    }

    if (axis === "consciousness") {
      const sedating = subs.filter((s) => substanceProfile(s).consciousness >= 3);
      if (sedating.length >= 2) {
        score = Math.max(score, 4);
        interaction =
          "Zwei stark sedierende/dissoziative Substanzen: Blackout und Erbrechen bei abgeschwächtem Würgereflex — Erstickungsgefahr.";
      }
    }

    return {
      axis,
      score: clamp(score),
      level: Math.round(clamp(score)) as AxisLevel,
      drivers: driversFor(subs, axis),
      interaction,
    };
  });

  // Wirkdauer-Spanne (Nachlege- und Überlagerungsrisiko)
  const durations = subs
    .map((s) => ({ name: s.name, hours: parseDurationHours(s.duration) }))
    .filter((d): d is { name: string; hours: number } => typeof d.hours === "number");
  let durationSpread: MixRiskProfile["durationSpread"];
  if (durations.length >= 2) {
    const sorted = [...durations].sort((a, b) => a.hours - b.hours);
    durationSpread = { shortest: sorted[0], longest: sorted[sorted.length - 1] };
  }

  return {
    axes: results,
    top: results.filter((r) => r.level >= 2).sort((a, b) => b.score - a.score),
    durationSpread,
  };
}
