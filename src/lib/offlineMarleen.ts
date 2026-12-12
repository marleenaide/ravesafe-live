import { classifyMarleenSituation, emergencyOfflineReply } from "./marleenSituation";
/**
 * Offline-Marleen — deterministische Antwort-Engine.
 *
 * Läuft komplett im Browser, ohne Netz, ohne API-Key, ohne Credits.
 * Quelle sind ausschließlich die bereits gebündelten App-Daten
 * (Substanz-Wiki, Mix-Engine, Safer-Use-Checklisten). Es wird nichts
 * generiert oder geraten — dadurch keine Halluzinationen bei
 * Notfall- und Mischkonsum-Fragen.
 */
import {
  SUBSTANCES,
  CATEGORY_LABEL,
  CATEGORY_HR_TIPS,
  HARM_REDUCTION,
  type Substance,
} from "@/lib/substances";
import { evaluatePair, RISK_GRADE_META, FLAG_META, BASIS_LABEL } from "@/lib/mixEngine";

export type OfflineAnswerKind = "emergency" | "mix" | "substance" | "general";

export interface OfflineAnswer {
  kind: OfflineAnswerKind;
  /** Markdown für den Chat. */
  text: string;
  /** Kurze, sprechbare Fassung (Sprachmodus). */
  spoken: string;
}

const EMERGENCY_PATTERNS =
  /(notfall|112|krampf|krampft|bewusstlos|ohnmacht|atemnot|atmet nicht|keine atmung|überhitz|uberhitz|hitzschlag|kollab|brustschmerz|herzrasen|herz rast|reanim|überdos|uberdos|vergiftung|panikattacke|panik|suizid|umbringen|serotonin.?syndrom)/i;

const DOSE_PATTERNS = /(dosis|dosier|wie ?viel|wieviel|mg |menge|milligramm)/i;
const DURATION_PATTERNS = /(wie lange|dauer|wirkdauer|onset|wirkeintritt|anflut|runter ?kommen)/i;
const MIX_PATTERNS =
  /(\bmit\b|\bund\b|kombin|mischen|mischkonsum|zusammen|gleichzeitig|\+|dazu nehmen)/i;

function norm(s: string): string {
  return s
    .toLowerCase()
    .replace(/[äÄ]/g, "a")
    .replace(/[öÖ]/g, "o")
    .replace(/[üÜ]/g, "u")
    .replace(/ß/g, "ss")
    .replace(/[^a-z0-9\s+-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

interface Alias {
  key: string;
  substance: Substance;
}

let aliasIndex: Alias[] | null = null;

function index(): Alias[] {
  if (aliasIndex) return aliasIndex;
  const out: Alias[] = [];
  for (const s of SUBSTANCES) {
    const keys = new Set<string>([s.name, s.id, ...s.aliases]);
    for (const k of keys) {
      const n = norm(k);
      if (n.length >= 2) out.push({ key: n, substance: s });
    }
  }
  // Längere Aliase zuerst, damit "2C-B" nicht von "B" geschlagen wird.
  out.sort((a, b) => b.key.length - a.key.length);
  aliasIndex = out;
  return out;
}

/** Findet erwähnte Substanzen in der Reihenfolge ihres Auftretens im Text. */
export function findSubstances(question: string): Substance[] {
  const text = ` ${norm(question)} `;
  const found: { at: number; s: Substance }[] = [];
  const taken = new Set<string>();
  for (const { key, substance } of index()) {
    if (taken.has(substance.id)) continue;
    const at = text.indexOf(` ${key} `);
    const at2 = at >= 0 ? at : text.indexOf(`${key} `) === 0 ? 0 : -1;
    if (at2 < 0) continue;
    taken.add(substance.id);
    found.push({ at: at2, s: substance });
  }
  return found.sort((a, b) => a.at - b.at).map((f) => f.s);
}

/** Only user turns count. Context may suggest a mix, never an old emergency. */
export function hasMixContext(current: string, previous: string[]) {
  const mentioned = findSubstances(current);
  if (mentioned.length > 1) return true;
  if (
    !mentioned.length ||
    !/^(?:und|dazu|auch|mit|plus|and|also|with|what about)\b/i.test(current.trim())
  )
    return false;
  return previous
    .slice(-2)
    .some((turn) => findSubstances(turn).some((item) => item.id !== mentioned[0].id));
}

function doseBlock(s: Substance): string {
  if (!s.doses.length) return "";
  const lines = s.doses.slice(0, 3).map((d) => {
    const parts = [
      d.threshold && `Schwelle ${d.threshold}`,
      d.light && `leicht ${d.light}`,
      d.common && `üblich ${d.common}`,
      d.strong && `stark ${d.strong}`,
      d.heavy && `hoch ${d.heavy}`,
    ].filter(Boolean);
    return `- **${d.route}:** ${parts.join(" · ") || "keine Bereiche hinterlegt"}${d.notes ? ` — ${d.notes}` : ""}`;
  });
  return `\n\n**Orientierungsbereiche** (keine Empfehlung — Reinheit und individuelle Verträglichkeit sind unbekannt):\n${lines.join("\n")}`;
}

function emergencyAnswer(): OfflineAnswer {
  const text = `**Wenn es akut ist: ruf jetzt 112 an.** Notrufe wegen Substanzen sind straffrei — sag ehrlich, was genommen wurde.

**Sofort-Schritte**
- Bleib bei der Person, sprich ruhig mit ihr, lass sie nicht allein.
- Atmet sie nicht normal oder ist sie bewusstlos: stabile Seitenlage, Atmung prüfen, bei Atemstillstand Herzdruckmassage.
- Überhitzung: raus aus der Hitze, Kleidung öffnen, Nacken und Achseln kühlen, schluckweise Wasser (nicht literweise).
- Panik: ruhiger Ort, weniger Reize, langsam mitatmen lassen, nicht diskutieren.
- Nichts mehr nachlegen, kein Alkohol, kein Kaffee als "Gegenmittel".

Diese Hinweise stammen direkt aus der RaveSafe-Datenbank und funktionieren auch ohne Internet.`;
  return {
    kind: "emergency",
    text,
    spoken:
      "Wenn es akut ist, ruf jetzt 112 an. Bleib bei der Person, prüfe die Atmung und bring sie bei Bewusstlosigkeit in die stabile Seitenlage. Nichts mehr nachlegen.",
  };
}

function mixAnswer(a: Substance, b: Substance): OfflineAnswer {
  const res = evaluatePair(a.id, b.id);
  const meta = RISK_GRADE_META[res.grade];
  const flags = res.flags.map((f) => FLAG_META[f].label);
  const hr = HARM_REDUCTION[res.legacyLevel];

  const text = `**${a.name} + ${b.name} — ${meta.label}**

${res.reason}

${meta.description}${res.mechanism ? `\n\n**Wirkmechanismus:** ${res.mechanism}` : ""}${
    flags.length ? `\n\n**Betroffene Systeme:** ${flags.join(", ")}` : ""
  }

**Worauf achten**
${[...hr.actions, ...hr.warningSigns]
  .slice(0, 5)
  .map((i) => `- ${i}`)
  .join("\n")}

_Bewertungsgrundlage: ${BASIS_LABEL[res.basis]} · Offline-Antwort aus der RaveSafe-Datenbank._`;

  return {
    kind: "mix",
    text,
    spoken: `${a.name} zusammen mit ${b.name}: ${meta.label}. ${res.reason}`,
  };
}

function substanceAnswer(s: Substance, question: string): OfflineAnswer {
  const wantsDose = DOSE_PATTERNS.test(question);
  const wantsTiming = DURATION_PATTERNS.test(question);
  const tips = CATEGORY_HR_TIPS[s.category] ?? [];

  let text = `**${s.name}** (${CATEGORY_LABEL[s.category]})

${s.shortDescription}

**Wirkeintritt:** ${s.onset} · **Dauer:** ${s.duration}${s.afterEffects ? `\n**Nachwirkungen:** ${s.afterEffects}` : ""}`;

  if (wantsDose || !wantsTiming) text += doseBlock(s);

  if (s.warnings.length) {
    text += `\n\n**Warnhinweise**\n${s.warnings
      .slice(0, 5)
      .map((w) => `- ${w}`)
      .join("\n")}`;
  }
  if (tips.length) {
    text += `\n\n**Safer Use**\n${tips
      .slice(0, 4)
      .map((t) => `- ${t}`)
      .join("\n")}`;
  }
  text += `\n\n_Offline-Antwort direkt aus der RaveSafe-Datenbank._`;

  return {
    kind: "substance",
    text,
    spoken: `${s.name}: ${s.shortDescription} Wirkeintritt ${s.onset}, Dauer ${s.duration}.`,
  };
}

const GENERAL = `Ich bin gerade **offline** unterwegs — ohne Netz kann ich nicht frei formulieren, aber die geprüfte RaveSafe-Datenbank steht komplett zur Verfügung.

Das beantworte ich auch ohne Internet:
- **Mischkonsum:** z. B. „MDMA und Ketamin zusammen?“
- **Substanz-Infos & Dosisbereiche:** z. B. „Wie lange wirkt 2C-B?“
- **Notfall:** z. B. „Was tun bei Überhitzung?“

Bei akuter Gefahr zählt nur eines: **112 anrufen**.`;

/**
 * Beantwortet eine Frage ausschließlich aus lokalen Daten.
 * Gibt immer eine Antwort zurück — im Zweifel den Hilfetext.
 */
export function answerOffline(question: string): OfflineAnswer {
  const q = question.slice(0, 2000);

  const urgent = emergencyOfflineReply(classifyMarleenSituation(question));
  if (urgent)
    return { kind: "emergency", text: urgent, spoken: urgent.replaceAll("*", "").split("[")[0] };
  if (
    EMERGENCY_PATTERNS.test(q) &&
    !(
      /^(?:was (?:bedeutet|ist|sind)|wie definiert man|warum (?:kann|können))\b[^.!?;]*[?!. ]*$/i.test(
        q.trim(),
      ) && !/\b(?:ich|wir|jetzt|gerade|hilfe|atmet nicht|bewusstlos|nicht aufweckbar)\b/i.test(q)
    )
  )
    return emergencyAnswer();

  const found = findSubstances(q);

  if (found.length >= 2 && (MIX_PATTERNS.test(q) || found.length >= 2)) {
    const first = found[0];
    const second = found[1];
    if (first && second) return mixAnswer(first, second);
  }
  const only = found[0];
  if (only) return substanceAnswer(only, q);

  return { kind: "general", text: GENERAL, spoken: GENERAL.replace(/[*_#]/g, "") };
}
