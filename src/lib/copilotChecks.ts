/**
 * Prüf- und Vorschlagslogik für den Admin-Copilot.
 *
 * Client-safe (keine Server-Imports): wird sowohl beim Planen auf dem Server
 * als auch für Anzeige/Hinweise in der Admin-UI genutzt.
 */

export type RiskLevel = "low" | "medium" | "high";

export type CheckIssue = {
  level: "block" | "warn" | "info";
  message: string;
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

/** Kritische Funktionen, die der Copilot nicht abschalten darf. */
const PROTECTED_FLAG_HINTS = ["notfall", "akut", "emergency", "112", "hilfe"];

/** Formulierungen, die in Gesundheitsinhalten vermieden werden sollen. */
const ABSOLUTE_WORDS = [
  "sicher",
  "garantiert",
  "immer",
  "niemals",
  "keine gefahr",
  "unbedenklich",
  "verhindert",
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
    case "substanz":
      return "high";
    case "ki":
      return "high";
    default:
      return "medium";
  }
}

/** Sicht-/Plausibilitätsprüfungen für einen einzelnen Vorschlag. */
export function checkProposal(p: {
  target: string;
  old_value: string | null;
  new_value: string;
}): CheckIssue[] {
  const issues: CheckIssue[] = [];
  const kind = kindOf(p.target);
  const id = p.target.split(".").slice(1).join(".");
  const value = (p.new_value ?? "").trim();

  if (p.old_value !== null && p.old_value.trim() === value) {
    issues.push({ level: "warn", message: "Wert ist identisch mit dem aktuellen Stand." });
  }

  if (kind === "theme") {
    if (["primary", "accent", "background", "foreground"].includes(id)) {
      if (!(HEX.test(value) || FUNC_COLOR.test(value) || RAW_HSL.test(value))) {
        issues.push({
          level: "block",
          message: `„${value}“ ist keine gültige Farbe (erwartet #rrggbb, oklch(...) oder hsl-Tripel).`,
        });
      }
    }
    if (id === "radius" && !/^[\d.]+(rem|px|em)$/.test(value)) {
      issues.push({ level: "block", message: "Rundung braucht eine Einheit, z. B. 1.25rem." });
    }
    if (id === "font-scale") {
      const n = Number(value);
      if (!Number.isFinite(n) || n < 0.8 || n > 1.4) {
        issues.push({
          level: "block",
          message: "Schrift-Skalierung muss zwischen 0.8 und 1.4 liegen.",
        });
      }
    }
    if (id === "glass-opacity") {
      const n = Number(value);
      if (!Number.isFinite(n) || n < 0 || n > 1) {
        issues.push({ level: "block", message: "Glas-Deckkraft muss zwischen 0 und 1 liegen." });
      }
    }
  }

  if (kind === "flag") {
    const isProtected = PROTECTED_FLAG_HINTS.some((h) => id.toLowerCase().includes(h));
    if (isProtected && value === "false") {
      issues.push({
        level: "block",
        message: "Notfall-/Akuthilfe-Funktionen dürfen nicht abgeschaltet werden.",
      });
    } else if (value === "false") {
      issues.push({
        level: "warn",
        message: "Diese Seite ist danach öffentlich nicht mehr erreichbar.",
      });
    }
  }

  if (kind === "text" || kind === "content") {
    if (value.length === 0) {
      issues.push({ level: "block", message: "Leerer Text — bitte Inhalt angeben." });
    }
    if (/<script|javascript:|onerror=/i.test(value)) {
      issues.push({ level: "block", message: "Text enthält ausführbaren Code." });
    }
    if (kind === "text" && value.length > 240) {
      issues.push({
        level: "warn",
        message: "Sehr langer Oberflächentext — kann das Layout brechen.",
      });
    }
  }

  if (kind === "substanz") {
    const lower = value.toLowerCase();
    const found = ABSOLUTE_WORDS.filter((w) => lower.includes(w));
    if (found.length) {
      issues.push({
        level: "warn",
        message: `Absolute Formulierung („${found.join("“, „")}“) — bitte vorsichtiger formulieren.`,
      });
    }
    if (/\b\d+\s?(mg|g|ml)\b/i.test(value)) {
      issues.push({
        level: "warn",
        message: "Enthält Dosisangaben — als Orientierung kennzeichnen, keine Empfehlung.",
      });
    }
    issues.push({ level: "info", message: "Gesundheitsinhalt: bitte Quelle gegenprüfen." });
  }

  if (kind === "ki") {
    issues.push({ level: "info", message: "Ändert Marleens Verhalten für alle Nutzer:innen." });
  }

  return issues;
}

export function hasBlocker(issues: CheckIssue[]): boolean {
  return issues.some((i) => i.level === "block");
}

/* --------------------------------------------------------- Prompt-Bibliothek */

export type PromptGroup = {
  id: string;
  label: string;
  hint: string;
  prompts: string[];
};

export const PROMPT_LIBRARY: PromptGroup[] = [
  {
    id: "design",
    label: "Design & Farben",
    hint: "Farben, Rundungen, Schrift, Effekte",
    prompts: [
      "Mach die Akzentfarbe wärmer, mehr Orange",
      "Setze die Primärfarbe auf ein kräftiges Violett (#8b5cf6)",
      "Runde Ecken etwas stärker, ca. 1.25rem",
      "Erhöhe die Schriftgröße leicht auf 1.05",
      "Mach den Glas-Effekt dezenter (Deckkraft 0.25)",
      "Setze das Design komplett auf Standard zurück",
    ],
  },
  {
    id: "texte",
    label: "Texte & Wording",
    hint: "Überschriften, Buttons, Hinweise",
    prompts: [
      "Ändere die Startseiten-Überschrift zu „Sicher feiern beginnt hier“",
      "Formuliere den Notfall-Hinweis kürzer und ruhiger",
      "Schreib alle Button-Labels konsequent in Du-Form",
      "Mach den Einleitungstext auf der Substanzseite verständlicher",
    ],
  },
  {
    id: "seiten",
    label: "Seiten & Funktionen",
    hint: "Freischalten oder sperren",
    prompts: [
      "Blende die Seite Toleranz vorübergehend aus",
      "Schalte die Seite Erfahrungen wieder frei",
      "Welche Seiten sind aktuell gesperrt?",
      "Deaktiviere die Sprachausgabe für alle Nutzer",
    ],
  },
  {
    id: "inhalte",
    label: "Substanzen & Wissen",
    hint: "Redaktionelle Inhalte, Overrides",
    prompts: [
      "Schreib den Infotext zu Ketamin kürzer und sachlicher",
      "Ergänze bei MDMA einen Hinweis zur Nachwirkung",
      "Entschärfe absolute Formulierungen im Text zu Alkohol",
      "Aktualisiere den Sicherheitshinweis bei GHB",
    ],
  },
  {
    id: "ki",
    label: "Marleen (KI)",
    hint: "Persona, Regeln, Antwortstil",
    prompts: [
      "Marleen soll standardmäßig einfacher antworten",
      "Ergänze die Regel: niemals konkrete Bezugsquellen nennen",
      "Sperre das Thema Selbstmedikation bei psychischen Erkrankungen",
      "Marleen soll bei akuten Symptomen zuerst 112 nennen",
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
