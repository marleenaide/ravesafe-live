import { createServerFn } from "@tanstack/react-start";
import { requireAdminSession } from "@/lib/adminSession.server";

/**
 * Read-only Übersicht aller serverseitigen Keys/Zugänge. Es werden niemals
 * Werte ausgegeben — nur "gesetzt / nicht gesetzt" und die letzten 4 Zeichen.
 */

type KeyDef = {
  name: string;
  label: string;
  purpose: string;
  required: boolean;
};

const KEYS: KeyDef[] = [
  {
    name: "GROQ_API_KEY",
    label: "Groq (Marleen KI)",
    purpose: "Primärer, kostenfreier KI-Anbieter",
    required: true,
  },
  {
    name: "OPENAI_API_KEY",
    label: "OpenAI (ChatGPT)",
    purpose: "Fallback, wenn Groq ausfällt; zweite Wahl für Sprachausgabe",
    required: false,
  },
  {
    name: "AI_GATEWAY_BASE_URL",
    label: "KI-Gateway URL",
    purpose: "Optionaler OpenAI-kompatibler Gateway (letzter Fallback)",
    required: false,
  },
  {
    name: "AI_GATEWAY_API_KEY",
    label: "KI-Gateway Key",
    purpose: "Schlüssel für den optionalen KI-Gateway",
    required: false,
  },
  {
    name: "GEMINI_API_KEY",
    label: "Google Gemini",
    purpose: "Embeddings für Marleen-Training & Wissenssuche",
    required: false,
  },
  {
    name: "ELEVENLABS_API_KEY",
    label: "ElevenLabs",
    purpose: "Optionale Sprachausgabe",
    required: false,
  },
  {
    name: "ELEVENLABS_AGENT_ID",
    label: "ElevenLabs Agent",
    purpose: "Optionaler Voice-Agent",
    required: false,
  },
  {
    name: "ADMIN_ACCESS_KEY",
    label: "Admin-Passwort",
    purpose: "Login für diesen Bereich",
    required: true,
  },
  {
    name: "ADMIN_SESSION_SECRET",
    label: "Admin-Session-Secret",
    purpose: "Signiert das Admin-Cookie",
    required: false,
  },
  {
    name: "GITHUB_TOKEN",
    label: "GitHub Token",
    purpose: "Code-Push aus dem Design Studio",
    required: false,
  },
  { name: "SUPABASE_URL", label: "Backend-URL", purpose: "Datenbank-Verbindung", required: true },
  {
    name: "SUPABASE_SERVICE_ROLE_KEY",
    label: "Backend Service-Key",
    purpose: "Serverseitiger Datenbankzugriff",
    required: true,
  },
];

export const adminGetKeyOverview = createServerFn({ method: "GET" }).handler(async () => {
  try {
    await requireAdminSession();
  } catch {
    return { authenticated: false, keys: [] as Array<KeyDef & { set: boolean; last4: string }> };
  }
  const keys = KEYS.map((k) => {
    const v = process.env[k.name]?.trim() ?? "";
    return { ...k, set: v.length > 0, last4: v.length >= 4 ? v.slice(-4) : "" };
  });
  return { authenticated: true, keys };
});
