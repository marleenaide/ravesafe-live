import { createServerFn } from "@tanstack/react-start";
import { requireAdminSession } from "@/lib/adminSession.server";

/**
 * Read-only Übersicht aller serverseitigen Keys/Zugänge. Es werden niemals
 * Werte ausgegeben — nur "gesetzt / nicht gesetzt" und die letzten 4 Zeichen.
 *
 * status:
 *  - "required"   Pflicht
 *  - "optional"   optional, wird genutzt, wenn gesetzt
 *  - "not_needed" wird von der App nicht (mehr) verwendet — bewusst leer lassen
 */

type KeyStatus = "required" | "optional" | "not_needed";

type KeyDef = {
  name: string;
  label: string;
  purpose: string;
  required: boolean;
  status: KeyStatus;
  /** Auch im Admin-Secret-Store (Datenbank) hinterlegbar. */
  stored?: boolean;
};

const KEYS: KeyDef[] = [
  {
    name: "GROQ_API_KEY",
    label: "Groq (Marleen KI)",
    purpose:
      "Primärer, kostenfreier KI-Anbieter (Chat, Akuthilfe, Studio) und Spracherkennung (Whisper)",
    required: true,
    status: "required",
    stored: true,
  },
  {
    name: "GEMINI_API_KEY",
    label: "Google Gemini (Free Tier)",
    purpose:
      "Sprachmodus (Gemini Live), Marleen-Stimme (TTS), Wissenssuche/Training (Embeddings) und kostenloser KI-Fallback, wenn Groq ausfällt",
    required: true,
    status: "required",
  },
  {
    name: "AI_GATEWAY_BASE_URL",
    label: "KI-Gateway URL",
    purpose: "Optional — ohne Eintrag wird automatisch Gemini (OpenAI-kompatibel) genutzt",
    required: false,
    status: "optional",
  },
  {
    name: "AI_GATEWAY_API_KEY",
    label: "KI-Gateway Key",
    purpose: "Optional — ohne Eintrag wird GEMINI_API_KEY verwendet",
    required: false,
    status: "optional",
  },
  {
    name: "AI_GATEWAY_MODEL",
    label: "KI-Gateway Modell",
    purpose:
      "Optional — erstes Fallback-Modell (weitere kostenlose Gemini-Modelle folgen automatisch)",
    required: false,
    status: "optional",
  },
  {
    name: "OPENAI_API_KEY",
    label: "OpenAI (ChatGPT)",
    purpose: "Nicht benötigt — kostenpflichtig, wird von der App nicht mehr verwendet",
    required: false,
    status: "not_needed",
    stored: true,
  },
  {
    name: "ELEVENLABS_API_KEY",
    label: "ElevenLabs",
    purpose: "Nicht benötigt — Sprachmodus und Stimme laufen kostenlos über Gemini",
    required: false,
    status: "not_needed",
  },
  {
    name: "ELEVENLABS_AGENT_ID",
    label: "ElevenLabs Agent",
    purpose: "Nicht benötigt — ersetzt durch Gemini Live",
    required: false,
    status: "not_needed",
  },
  {
    name: "ADMIN_ACCESS_KEY",
    label: "Admin-Passwort",
    purpose: "Login für diesen Bereich",
    required: true,
    status: "required",
  },
  {
    name: "ADMIN_SESSION_SECRET",
    label: "Admin-Session-Secret",
    purpose: "Signiert das Admin-Cookie",
    required: false,
    status: "optional",
  },
  {
    name: "GITHUB_TOKEN",
    label: "GitHub Token",
    purpose: "Code-Push aus dem Design Studio",
    required: false,
    status: "optional",
    stored: true,
  },
  {
    name: "VERCEL_API_TOKEN",
    label: "Vercel Telemetrie",
    purpose:
      "Optional: Deployment-Historie, Runtime-Signale und Rollback-Kandidaten im Admin-Control-Center",
    required: false,
    status: "optional",
  },
  {
    name: "SUPABASE_URL",
    label: "Backend-URL",
    purpose: "Datenbank-Verbindung",
    required: true,
    status: "required",
  },
  {
    name: "SUPABASE_SERVICE_ROLE_KEY",
    label: "Backend Service-Key",
    purpose: "Serverseitiger Datenbankzugriff",
    required: true,
    status: "required",
  },
];

export const adminGetKeyOverview = createServerFn({ method: "GET" }).handler(async () => {
    await (await import("@/lib/adminSession.server")).requireAdminCapability("access_manage");
  type Row = KeyDef & { set: boolean; last4: string; source: "env" | "admin" | "" };
  try {
    await requireAdminSession();
  } catch {
    return { authenticated: false, keys: [] as Row[] };
  }
  const { readStoredSecret } = await import("@/lib/adminSecrets.server");
  const keys: Row[] = await Promise.all(
    KEYS.map(async (k) => {
      const stored = k.stored ? await readStoredSecret(k.name) : "";
      const env = process.env[k.name]?.trim() ?? "";
      const v = stored || env;
      return {
        ...k,
        set: v.length > 0,
        last4: v.length >= 8 ? v.slice(-4) : "",
        source: stored ? ("admin" as const) : env ? ("env" as const) : ("" as const),
      };
    }),
  );
  return { authenticated: true, keys };
});
