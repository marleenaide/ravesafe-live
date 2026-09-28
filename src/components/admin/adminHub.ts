import {
  LayoutGrid,
  FileText,
  Type,
  FlaskConical,
  Newspaper,
  Inbox,
  Bot,
  Sparkles,
  BarChart3,
  Radio,
  Users,
  Wrench,
  KeyRound,
  type LucideIcon,
} from "lucide-react";

export type AdminHubTab =
  | "pages"
  | "copilot"
  | "autofix"
  | "info"
  | "sessions"
  | "stats"
  | "texts"
  | "substances"
  | "mix"
  | "posts"
  | "submissions"
  | "ai"
  | "quality"
  | "keys"
  | "users"
  | "dev";

export type AdminHubItem = {
  id: AdminHubTab;
  label: string;
  desc: string;
  icon: LucideIcon;
  keywords?: string;
};

export const TAB_GROUPS: { group: string; hint: string; items: AdminHubItem[] }[] = [
  {
    group: "Redaktion",
    hint: "Was Besucher auf ravesafe.app sehen",
    items: [
      {
        id: "pages",
        label: "Seiten",
        desc: "Seite sichtbar machen oder sperren",
        icon: LayoutGrid,
        keywords: "sperren freigeben feature flags routen",
      },
      {
        id: "info",
        label: "Lange Texte",
        desc: "Start, About, Chat schreiben und veröffentlichen",
        icon: FileText,
        keywords: "artikel wissen inhalte about hero",
      },
      {
        id: "texts",
        label: "Kurze Texte",
        desc: "Überschriften und Buttons",
        icon: Type,
        keywords: "ui labels buttons übersetzung",
      },
      {
        id: "substances",
        label: "Substanzen",
        desc: "Steckbriefe und Warnhinweise",
        icon: FlaskConical,
        keywords: "dosis wirkung mix daten",
      },
      {
        id: "mix",
        label: "Mischkonsum",
        desc: "Ampel für Kombinationen",
        icon: FlaskConical,
        keywords: "mix kombination interaktion risiko",
      },
      {
        id: "posts",
        label: "Beiträge",
        desc: "Blog und Erfahrungsberichte",
        icon: Newspaper,
        keywords: "blog erfahrungen veröffentlichen",
      },
      {
        id: "submissions",
        label: "Einsendungen",
        desc: "Leserbeiträge prüfen",
        icon: Inbox,
        keywords: "leser vorschläge moderation",
      },
    ],
  },
  {
    group: "KI",
    hint: "Öffentliche Marleen getrennt von interner Diagnose",
    items: [
      {
        id: "ai",
        label: "Marleen (öffentlich)",
        desc: "Ton und Regeln für Besucher",
        icon: Bot,
        keywords: "public marleen provider groq modell persona sicherheit",
      },
      {
        id: "copilot",
        label: "Interne KI",
        desc: "Fragen, erklären, planen — ändert nichts von allein",
        icon: Sparkles,
        keywords: "ops ki änderungen coding design qualität release prompt diagnose fix agent",
      },
      {
        id: "autofix",
        label: "Fehler beheben",
        desc: "Prüfen, sichere Fixes, Risiko bestätigen",
        icon: Wrench,
        keywords: "autofix test fehler fix retest agent bot diagnose deployment",
      },
    ],
  },
  {
    group: "Betrieb",
    hint: "Lesen und Zugang — Technik nach hinten",
    items: [
      {
        id: "stats",
        label: "Zahlen",
        desc: "Besuche und Seiten",
        icon: BarChart3,
        keywords: "analytics zahlen besucher statistik",
      },
      {
        id: "sessions",
        label: "Gerade online",
        desc: "Wer die App jetzt nutzt",
        icon: Radio,
        keywords: "aktiv online jetzt live sessions",
      },
      {
        id: "users",
        label: "Konten",
        desc: "Nutzerdaten und Löschen",
        icon: Users,
        keywords: "accounts löschen dsgvo nutzer",
      },
      {
        id: "keys",
        label: "Zugang",
        desc: "Gerätelinks, Code, Schlüssel",
        icon: KeyRound,
        keywords: "passwort passkey token secrets login keys zugänge",
      },
      {
        id: "dev",
        label: "Technik",
        desc: "Export und App-Details",
        icon: Wrench,
        keywords: "backup snapshot deploy entwickler pwa",
      },
    ],
  },
];

export const ALL_TABS: AdminHubItem[] = TAB_GROUPS.flatMap((g) => g.items);
