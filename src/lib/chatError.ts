/**
 * Übersetzt rohe Stream-/Netzwerkfehler des Chats in klare, deutsche
 * Statusmeldungen — inklusive Hinweis, ob sich ein erneuter Versuch lohnt.
 */
export interface ChatErrorInfo {
  title: string;
  hint: string;
  retryable: boolean;
  /** true = Anbieter/Dienst ist gerade nicht erreichbar (kein Nutzerfehler) */
  providerDown: boolean;
}

function statusFrom(message: string): number | null {
  const m = message.match(/\b(400|401|402|403|408|413|429|500|502|503|504)\b/);
  return m ? Number(m[1]) : null;
}

export function describeChatError(
  error: unknown,
  http?: { status: number; body: string } | null,
): ChatErrorInfo {
  const fromHttp = http ? `${http.status}: ${http.body}` : "";
  const fromError =
    error instanceof Error && error.message
      ? error.message
      : typeof error === "string"
        ? error
        : "";
  const raw = fromHttp || fromError || "Unbekannt";
  const msg = raw.trim().replace(/^(?:Error:\s*)?\d{3}:\s*/, "").trim() || raw.trim();
  const lower = msg.toLowerCase();
  const status = statusFrom(raw);

  if (
    lower.includes("failed to fetch") ||
    lower.includes("networkerror") ||
    lower.includes("load failed") ||
    lower.includes("network request failed")
  ) {
    return {
      title: "Keine Verbindung",
      hint: "Deine Internetverbindung ist unterbrochen. Sobald du wieder online bist, kannst du es erneut versuchen.",
      retryable: true,
      providerDown: false,
    };
  }

  if (lower.includes("abort")) {
    return {
      title: "Antwort abgebrochen",
      hint: "Die Antwort wurde gestoppt. Du kannst sie neu anfordern.",
      retryable: true,
      providerDown: false,
    };
  }

  switch (status) {
    case 429:
      return {
        title: "Zu viele Anfragen",
        hint: "Kurz durchatmen — in etwa einer Minute geht es weiter.",
        retryable: true,
        providerDown: false,
      };
    case 413:
      return {
        title: "Nachricht zu groß",
        hint: "Der Chat oder die angehängte Datei ist zu lang. Starte einen neuen Chat oder kürze den Text.",
        retryable: false,
        providerDown: false,
      };
    case 400:
      return {
        title: "Anfrage konnte nicht gelesen werden",
        hint: "Formuliere die Frage bitte neu oder starte einen neuen Chat.",
        retryable: false,
        providerDown: false,
      };
    case 401:
    case 402:
    case 403:
      return {
        title: "KI aktuell nicht verfügbar",
        hint: "Der KI-Zugang ist gerade gesperrt oder nicht freigeschaltet. Bitte später erneut versuchen — alle Inhalte der App funktionieren weiterhin.",
        retryable: false,
        providerDown: true,
      };
    case 503:
      return {
        title: "Marleen ist gerade offline",
        hint:
          msg.length < 300 && !/^\d+$/.test(msg) && !lower.startsWith("error")
            ? msg
            : "Kein KI-Anbieter erreichbar. Versuch es in ein paar Minuten nochmal.",
        retryable: true,
        providerDown: true,
      };
    case 500:
    case 502:
    case 504:
    case 408:
      return {
        title: "Der KI-Anbieter antwortet nicht",
        hint: "Das war vermutlich vorübergehend. Ein erneuter Versuch hilft meistens.",
        retryable: true,
        providerDown: true,
      };
  }

  return {
    title: "Etwas ist schiefgelaufen",
    hint: "Die Antwort konnte nicht geladen werden. Versuch es bitte erneut.",
    retryable: true,
    providerDown: false,
  };
}
