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
        desc: "Sichtbar oder gesperrt",
        icon: LayoutGrid,
        keywords: "sperren flags",
      },
      {
        id: "info",
        label: "Lange Texte",
        desc: "Studio: schreiben und live schalten",
        icon: FileText,
        keywords: "about hero studio",
      },
      {
        id: "texts",
        label: "Kurze Texte",
        desc: "Buttons und Überschriften",
        icon: Type,
        keywords: "ui labels",
      },
      {
        id: "substances",
        label: "Substanzen",
        desc: "Steckbriefe",
        icon: FlaskConical,
        keywords: "dosis",
      },
      { id: "mix", label: "Mischkonsum", desc: "Ampel", icon: FlaskConical, keywords: "mix" },
      { id: "posts", label: "Beiträge", desc: "Blog", icon: Newspaper, keywords: "blog" },
      {
        id: "submissions",
        label: "Einsendungen",
        desc: "Leserbeiträge",
        icon: Inbox,
        keywords: "moderation",
      },
    ],
  },
  {
    group: "KI",
    hint: "Öffentlich getrennt von intern",
    items: [
      {
        id: "ai",
        label: "Marleen (öffentlich)",
        desc: "Ton für Besucher auf /chat",
        icon: Bot,
        keywords: "public marleen",
      },
      {
        id: "copilot",
        label: "Interne KI",
        desc: "Erklären und planen — ändert nichts allein",
        icon: Sparkles,
        keywords: "ops copilot",
      },
      {
        id: "autofix",
        label: "Fehler beheben",
        desc: "Prüfen, sichere Fixes, Risiko",
        icon: Wrench,
        keywords: "autofix",
      },
    ],
  },
  {
    group: "Betrieb",
    hint: "Lesen zuerst, Technik hinten",
    items: [
      { id: "stats", label: "Zahlen", desc: "Besuche", icon: BarChart3, keywords: "statistik" },
      {
        id: "sessions",
        label: "Gerade online",
        desc: "Aktive Nutzung",
        icon: Radio,
        keywords: "live",
      },
      { id: "users", label: "Konten", desc: "Daten und Löschen", icon: Users, keywords: "dsgvo" },
      {
        id: "keys",
        label: "Zugang",
        desc: "Gerätelinks und Code",
        icon: KeyRound,
        keywords: "keys",
      },
      { id: "dev", label: "Technik", desc: "Export", icon: Wrench, keywords: "dev" },
    ],
  },
];

export const ALL_TABS: AdminHubItem[] = TAB_GROUPS.flatMap((g) => g.items);
