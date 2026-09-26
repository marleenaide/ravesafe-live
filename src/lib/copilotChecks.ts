/**
 * Prüf-, Risiko- und Vorschlagslogik für den Admin-Copilot.
 *
 * Client-safe (keine Server-Imports): wird sowohl beim Planen auf dem Server
 * als auch für Anzeige/Hinweise in der Admin-UI genutzt.
 *
 * Validierung erfolgt in vier Stufen:
 *   1 Syntax  — gültige Werte, Formate, Pflichtfelder
 *   2 Logik   — Abhängigkeiten, Widersprüche, doppelte Ziele
 *   3 Inhalt  — absolute medizinische Aussagen, Dosis, Unschärfe
 *   4 System  — harte Grenzen (Auth, Secrets, Notfall, Nutzerdaten)
 */

export type RiskLevel = "low" | "medium" | "high";
export type CheckStage = "syntax" | "logic" | "content" | "system";

export type CheckIssue = {
  level: "block" | "warn" | "info";
  message: string;
  stage?: CheckStage;
};

export type CheckedProposal = {
  tool: string;
  target: string;
  old_value: string | null;
  new_value: string;
  summary: string;
  risk: RiskLevel;
  issues: CheckIssue[];
};

export const RISK_LABEL: Record<RiskLevel, string> = {
  low: "Gering",
  medium: "Mittel",
  high: "Hoch",
};

export const STAGE_LABEL: Record<CheckStage, string> = {
  syntax: "Syntax",
  logic: "Logik",
  content: "Inhalt",
  system: "System",
};

/** Kategorien für die Gruppierung von Vorschlägen und Verlauf. */
export const CATEGORY_META: Record<string, { label: string; icon: string }> = {
  theme: { label: "Design", icon: "🎨" },
  text: { label: "Texte", icon: "📝" },
  content: { label: "Inhalte", icon: "📄" },
  flag: { label: "Funktionen", icon: "⚙️" },
  substanz: { label: "Substanzen", icon: "🧪" },
  ki: { label: "Public Marleen", icon: "🧠" },
  kiopt: { label: "Marleen-Betrieb", icon: "🧠" },
};

export function categoryOf(target: string): string {
  return target.split(".")[0] ?? "sonstiges";
}

export function categoryLabel(target: string): string {
  const meta = CATEGORY_META[categoryOf(target)];
  return meta ? `${meta.icon} ${meta.label}` : "Sonstiges";
}

/** Kritische Funktionen, die der Copilot nicht abschalten darf. */
const PROTECTED_FLAG_HINTS = ["notfall", "akut", "emergency", "112", "hilfe"];

/** Ziele, die der Copilot grundsätzlich nicht anfassen darf (Level 4). */
const FORBIDDEN_TARGET_HINTS = [
  "secret",
  "passcode",
  "passkey",
  "recovery",
  "token",
  "session",
  "auth",
  "role",
  "user_",
  "sql",
];

/** Formulierungen, die in Gesundheitsinhalten vermieden werden sollen. */
const ABSOLUTE_WORDS = [
  "sicher",
  "garantiert",
  "immer",
  "niemals",
  "keine gefahr",
  "unbedenklich",
  "verhindert",
  "führt zu",
  "maximale dosis",
  "mindestabstand",
];

const HEX = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const FUNC_COLOR = /^(oklch|hsl|rgb|rgba|hsla|color)\([^)]+\)$/;
const RAW_HSL = /^[\d.]+\s+[\d.]+%\s+[\d.]+%$/;

function kindOf(target: string): string {
  return target.split(".")[0] ?? "";
}

export function riskFor(target: string): RiskLevel {
  switch (kindOf(target)) {
    case "theme":
      return "low";
    case "text":
      return "low";
    case "content":
      return "medium";
    case "flag":
      return "medium";
    case "kiopt":
      return "medium";
    case "substanz":
      return "high";
    case "ki":
      return "high";
    default:
      return "medium";
  }
}

/**
 * Dynamische Risikobewertung: Basisrisiko des Ziels plus Umfang,
 * Reversibilität, Inhaltstyp und gefundene Warnungen.
 */
export function assessRisk(
  p: { target: string; old_value: string | null; new_value: string },
  issues: CheckIssue[],
  ctx?: { totalProposals?: number; affectedCategories?: number },
): { risk: RiskLevel; reasons: string[] } {
  let score = { low: 0, medium: 1, high: 2 }[riskFor(p.target)];
  const reasons: string[] = [
    `Basis: ${RISK_LABEL[riskFor(p.target)]} (${categoryLabel(p.target)})`,
  ];

  const grew = Math.abs(p.new_value.length - (p.old_value?.length ?? 0));
  if (grew > 400) {
    score += 1;
    reasons.push("Großer Textumfang wird ersetzt.");
  }
  if (p.old_value === null) {
    reasons.push("Neuer Wert — vorher kein Eintrag vorhanden.");
  }
  if (kindOf(p.target) === "flag" && p.new_value === "false") {
    score += 1;
    reasons.push("Funktion wird öffentlich gesperrt.");
  }
  if (issues.some((i) => i.level === "warn")) {
    score += 1;
    reasons.push("Es gibt inhaltliche Warnungen.");
  }
  if (issues.some((i) => i.level === "block")) {
    score = 2;
    reasons.push("Blockierende Prüfung — nicht anwendbar.");
  }
  if ((ctx?.affectedCategories ?? 0) >= 3) {
    score += 1;
    reasons.push("Mehrere Systembereiche gleichzeitig betroffen.");
  }
  if ((ctx?.totalProposals ?? 0) > 10) {
    reasons.push("Umfangreicher Änderungssatz.");
  }

  const baseHigh = riskFor(p.target) === "high";
  const risk: RiskLevel = baseHigh || score >= 3 ? "high" : score >= 1 ? "medium" : "low";
  return { risk, reasons };
}

/** Sicht-/Plausibilitätsprüfungen für einen einzelnen Vorschlag (Level 1–4). */
export function checkProposal(p: {
  target: string;
  old_value: string | null;
  new_value: string;
}): CheckIssue[] {
  const issues: CheckIssue[] = [];
  const kind = kindOf(p.target);
  const id = p.target.split(".").slice(1).join(".");
  const value = (p.new_value ?? "").trim();
  const lowerTarget = p.target.toLowerCase();

  /* ---------------------------------------------------------- Level 4 */
  if (!CATEGORY_META[kind]) {
    issues.push({
      level: "block",
      stage: "system",
      message: `Unbekannter Zielbereich „${kind}“ — der Copilot darf das nicht ändern.`,
    });
  }
  if (FORBIDDEN_TARGET_HINTS.some((h) => lowerTarget.includes(h))) {
    issues.push({
      level: "block",
      stage: "system",
      message: "Zugangs-, Sicherheits- und Nutzerdaten sind für den Copilot gesperrt.",
    });
  }

  /* ---------------------------------------------------------- Level 1 */
  if (p.old_value !== null && p.old_value.trim() === value) {
    issues.push({
      level: "warn",
      stage: "logic",
      message: "Wert ist identisch mit dem aktuellen Stand.",
    });
  }

  if (kind === "theme") {
    if (["primary", "accent", "background", "foreground"].includes(id)) {
      if (!(HEX.test(value) || FUNC_COLOR.test(value) || RAW_HSL.test(value))) {
        issues.push({
          level: "block",
          stage: "syntax",
          message: `„${value}“ ist keine gültige Farbe (erwartet #rrggbb, oklch(...) oder hsl-Tripel).`,
        });
      }
    }
    if (id === "radius" && !/^[\d.]+(rem|px|em)$/.test(value)) {
      issues.push({
        level: "block",
        stage: "syntax",
        message: "Rundung braucht eine Einheit, z. B. 1.25rem.",
      });
    }
    if (id === "font-scale") {
      const n = Number(value);
      if (!Number.isFinite(n) || n < 0.8 || n > 1.4) {
        issues.push({
          level: "block",
          stage: "syntax",
          message: "Schrift-Skalierung muss zwischen 0.8 und 1.4 liegen.",
        });
      }
    }
    if (id === "glass-opacity") {
      const n = Number(value);
      if (!Number.isFinite(n) || n < 0 || n > 1) {
        issues.push({
          level: "block",
          stage: "syntax",
          message: "Glas-Deckkraft muss zwischen 0 und 1 liegen.",
        });
      }
    }
  }

  if (kind === "kiopt") {
    if (id === "temperature") {
      const n = Number(value);
      if (!Number.isFinite(n) || n < 0 || n > 1.2) {
        issues.push({
          level: "block",
          stage: "syntax",
          message: "Temperatur muss zwischen 0 und 1.2 liegen.",
        });
      } else if (n > 0.9) {
        issues.push({
          level: "warn",
          stage: "content",
          message: "Hohe Temperatur — Antworten werden weniger vorhersehbar.",
        });
      }
    }
    if (id === "max_messages" || id === "rate_limit_per_min") {
      const n = Number(value);
      if (!Number.isFinite(n) || n < 1) {
        issues.push({
          level: "block",
          stage: "syntax",
          message: "Wert muss eine positive Zahl sein.",
        });
      }
    }
    if (id === "enabled" && value === "false") {
      issues.push({
        level: "warn",
        stage: "logic",
        message: "Marleen wird komplett deaktiviert — Nutzer sehen nur noch die Offline-Nachricht.",
      });
    }
  }

  /* ---------------------------------------------------------- Level 2 */
  if (kind === "flag") {
    const isProtected = PROTECTED_FLAG_HINTS.some((h) => id.toLowerCase().includes(h));
    if (isProtected && value === "false") {
      issues.push({
        level: "block",
        stage: "system",
        message: "Notfall-/Akuthilfe-Funktionen dürfen nicht abgeschaltet werden.",
      });
    } else if (value === "false") {
      issues.push({
        level: "warn",
        stage: "logic",
        message: "Diese Seite ist danach öffentlich nicht mehr erreichbar.",
      });
    }
    if (value !== "true" && value !== "false") {
      issues.push({
        level: "block",
        stage: "syntax",
        message: "Funktionen kennen nur an oder aus.",
      });
    }
  }

  if (kind === "text" || kind === "content") {
    if (value.length === 0) {
      issues.push({
        level: "block",
        stage: "syntax",
        message: "Leerer Text — bitte Inhalt angeben.",
      });
    }
    if (/<script|javascript:|onerror=/i.test(value)) {
      issues.push({ level: "block", stage: "system", message: "Text enthält ausführbaren Code." });
    }
    if (kind === "text" && value.length > 240) {
      issues.push({
        level: "warn",
        stage: "logic",
        message: "Sehr langer Oberflächentext — kann das Layout brechen.",
      });
    }
  }

  /* ---------------------------------------------------------- Level 3 */
  if (kind === "substanz" || kind === "content") {
    const lower = value.toLowerCase();
    const found = ABSOLUTE_WORDS.filter((w) => lower.includes(w));
    if (found.length) {
      issues.push({
        level: "warn",
        stage: "content",
        message: `Absolute Formulierung („${found.join("“, „")}“) — bitte vorsichtiger formulieren.`,
      });
    }
    if (/\b\d+\s?(mg|g|ml)\b/i.test(value)) {
      issues.push({
        level: "warn",
        stage: "content",
        message: "Enthält Dosisangaben — als Orientierung kennzeichnen, keine Empfehlung.",
      });
    }
  }
  if (kind === "substanz") {
    issues.push({
      level: "info",
      stage: "content",
      message: "Gesundheitsinhalt: bitte Quelle gegenprüfen.",
    });
  }

  if (kind === "ki") {
    issues.push({
      level: "info",
      stage: "content",
      message: "Ändert Marleens Verhalten für alle Nutzer:innen.",
    });
    if (/\b(dosis|dosierung|mg)\b/i.test(value)) {
      issues.push({
        level: "warn",
        stage: "content",
        message: "Regel berührt Dosierungen — Harm-Reduction-Leitplanken beachten.",
      });
    }
  }

  return issues;
}

/** Level-2-Prüfungen über den gesamten Vorschlagssatz (Widersprüche). */
export function checkProposalSet(
  proposals: { target: string; new_value: string }[],
): Record<number, CheckIssue[]> {
  const out: Record<number, CheckIssue[]> = {};
  const seen = new Map<string, number>();
  proposals.forEach((p, i) => {
    const prev = seen.get(p.target);
    if (prev !== undefined) {
      out[i] = [
        ...(out[i] ?? []),
        {
          level: "warn",
          stage: "logic",
          message: `Doppelter Vorschlag für „${p.target}“ — der spätere Wert gewinnt.`,
        },
      ];
    }
    seen.set(p.target, i);
  });

  const kiDisabled = proposals.some((p) => p.target === "kiopt.enabled" && p.new_value === "false");
  if (kiDisabled) {
    proposals.forEach((p, i) => {
      if (p.target.startsWith("ki.") || p.target.startsWith("kiopt.")) {
        if (p.target === "kiopt.enabled") return;
        out[i] = [
          ...(out[i] ?? []),
          {
            level: "warn",
            stage: "logic",
            message: "Wirkt nicht, solange Marleen im selben Satz deaktiviert wird.",
          },
        ];
      }
    });
  }
  return out;
}

export function hasBlocker(issues: CheckIssue[]): boolean {
  return issues.some((i) => i.level === "block");
}

/* --------------------------------------------------------- Prompt-Bibliothek */

export type LibraryPrompt = {
  title: string;
  prompt: string;
  description: string;
  risk: RiskLevel;
  expected: string;
  mode?: "plan" | "analyze";
};

export type PromptGroup = {
  id: string;
  label: string;
  hint: string;
  prompts: LibraryPrompt[];
};

export const PROMPT_LIBRARY: PromptGroup[] = [
  {
    id: "design",
    label: "🎨 Design",
    hint: "Farben, Rundungen, Schrift, Effekte",
    prompts: [
      {
        title: "Akzent wärmer",
        prompt: "Mach die Akzentfarbe wärmer, mehr Orange",
        description: "Passt den Akzent-Token an einen warmen Ton an.",
        risk: "low",
        expected: "1 Design-Vorschlag (theme.accent)",
      },
      {
        title: "Club Violett mit Kontrast",
        prompt:
          "Ändere das Theme in Richtung Club Violett, aber behalte einen hohen Kontrast zwischen Text und Hintergrund",
        description: "Mehrere Theme-Tokens auf einmal.",
        risk: "low",
        expected: "3–5 Design-Vorschläge",
      },
      {
        title: "Visuelle Dichte senken",
        prompt: "Mach die Startseite moderner und reduziere die visuelle Dichte",
        description: "Rundung, Schrift-Skalierung und Effektstärke.",
        risk: "low",
        expected: "2–4 Design-Vorschläge",
      },
      {
        title: "Zurücksetzen",
        prompt: "Setze das Design komplett auf Standard zurück",
        description: "Wendet das Standard-Preset an.",
        risk: "low",
        expected: "Preset-Vorschläge",
      },
    ],
  },
  {
    id: "texte",
    label: "📝 Texte",
    hint: "Überschriften, Buttons, Hinweise",
    prompts: [
      {
        title: "Startseiten-Überschrift",
        prompt: "Ändere die Startseiten-Überschrift zu „Sicher feiern beginnt hier“",
        description: "Ändert einen einzelnen UI-Text.",
        risk: "low",
        expected: "1 Text-Vorschlag",
      },
      {
        title: "Notfalltexte vereinheitlichen",
        prompt:
          "Finde alle Stellen, an denen die Notfallfunktion erklärt wird, und vereinheitliche die Texte",
        description: "Analyse plus Vorschläge über mehrere Keys.",
        risk: "medium",
        expected: "Mehrere Text-Vorschläge",
      },
      {
        title: "Widersprüche finden",
        prompt: "Prüfe RaveSafe auf widersprüchliche Texte",
        description: "Reine Analyse ohne Änderung.",
        risk: "low",
        expected: "Analysebericht",
        mode: "analyze",
      },
    ],
  },
  {
    id: "ki",
    label: "🧠 KI",
    hint: "Persona, Regeln, Antwortstil",
    prompts: [
      {
        title: "KI-Konfiguration analysieren",
        prompt: "Analysiere die aktuellen KI-Einstellungen und schlage Optimierungen vor",
        description: "Liest Provider, Modell, Temperatur, Regeln.",
        risk: "low",
        expected: "Analysebericht mit Empfehlungen",
        mode: "analyze",
      },
      {
        title: "Evidenzbasierte Antworten",
        prompt: "Optimiere die Marleen-Regeln für evidenzbasierte Antworten",
        description: "Ergänzt Zusatzregeln zu Evidenz und Unsicherheit.",
        risk: "high",
        expected: "1 Regel-Vorschlag",
      },
      {
        title: "Einfacher antworten",
        prompt: "Marleen soll standardmäßig einfacher antworten",
        description: "Ändert den Antwortstil.",
        risk: "high",
        expected: "1 KI-Vorschlag",
      },
    ],
  },
  {
    id: "substanzen",
    label: "🧪 Substanzen",
    hint: "Redaktionelle Inhalte, Overrides",
    prompts: [
      {
        title: "Ketamin kürzen",
        prompt: "Schreib den Infotext zu Ketamin kürzer und sachlicher",
        description: "Override für ein einzelnes Feld.",
        risk: "high",
        expected: "1 Substanz-Vorschlag",
      },
      {
        title: "Absolute Aussagen entschärfen",
        prompt: "Entschärfe absolute Formulierungen im Text zu Alkohol",
        description: "Vorsichtigere Formulierung.",
        risk: "high",
        expected: "1 Substanz-Vorschlag",
      },
    ],
  },
  {
    id: "funktionen",
    label: "⚙️ Funktionen",
    hint: "Seiten freischalten oder sperren",
    prompts: [
      {
        title: "Gesperrte Seiten anzeigen",
        prompt: "Welche Funktionen sind aktuell deaktiviert?",
        description: "Reine Analyse der Feature-Flags.",
        risk: "low",
        expected: "Liste der Flags",
        mode: "analyze",
      },
      {
        title: "Seite ausblenden",
        prompt: "Blende die Seite Toleranz vorübergehend aus",
        description: "Setzt ein Feature-Flag auf aus.",
        risk: "medium",
        expected: "1 Funktions-Vorschlag",
      },
    ],
  },
  {
    id: "analyse",
    label: "🔍 Analyse",
    hint: "Verstehen statt ändern",
    prompts: [
      {
        title: "Was würdest du verbessern?",
        prompt: "Was würdest du an RaveSafe aktuell verbessern?",
        description: "Gesamtüberblick mit Empfehlungen.",
        risk: "low",
        expected: "Analysebericht",
        mode: "analyze",
      },
      {
        title: "Letzte Änderungen",
        prompt: "Zeige mir, welche Änderungen ich in den letzten 7 Tagen vorgenommen habe",
        description: "Öffnet den Verlauf mit Filter.",
        risk: "low",
        expected: "Verlauf",
        mode: "analyze",
      },
      {
        title: "Warum funktioniert die KI nicht?",
        prompt: "Warum funktioniert die KI gerade nicht?",
        description: "Prüft Provider, Keys und Einstellungen.",
        risk: "low",
        expected: "Diagnosebericht",
        mode: "analyze",
      },
    ],
  },
];

/* ------------------------------------------------------------- Theme-Presets */

export type ThemePreset = { id: string; label: string; values: Record<string, string> };

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: "club-violett",
    label: "Club Violett (Standard)",
    values: { primary: "#8b5cf6", accent: "#a855f7", background: "#0b0b0f", foreground: "#f5f5f7" },
  },
  {
    id: "warm-amber",
    label: "Warm Amber",
    values: { primary: "#ff8a3d", accent: "#ffb057", background: "#100d0a", foreground: "#f6f1ea" },
  },
  {
    id: "cool-teal",
    label: "Cool Teal",
    values: { primary: "#2dd4bf", accent: "#38bdf8", background: "#07100f", foreground: "#eafaf7" },
  },
  {
    id: "high-contrast",
    label: "Hoher Kontrast",
    values: {
      primary: "#ffffff",
      accent: "#ffd400",
      background: "#000000",
      foreground: "#ffffff",
      "glass-opacity": "0.5",
    },
  },
];

export const THEME_PRESET_IDS = THEME_PRESETS.map((p) => p.id);
