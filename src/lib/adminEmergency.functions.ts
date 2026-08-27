import { createServerFn } from "@tanstack/react-start";
import { getRequestIP, getRequestHeader } from "@tanstack/react-start/server";
import { createHash, timingSafeEqual } from "crypto";
import { z } from "zod";
import { getAdminSession } from "./adminSession.server";

/**
 * ADMIN-NOTFALLZUGANG ("Fallbeil")
 * ---------------------------------------------------------------------------
 * Zweck: Der Admin-Bereich muss auch dann erreichbar bleiben, wenn Supabase
 * (Datenbank / Auth / Service-Role-Key) komplett ausfällt.
 *
 * Dieses Modul importiert BEWUSST nichts aus @/integrations/supabase/*.
 * Es prüft ausschließlich einen Notfallcode gegen einen Hash aus der
 * Server-Umgebung und setzt danach dieselbe verschlüsselte Admin-Session,
 * die auch der reguläre Login verwendet.
 *
 * Benötigte Server-Env-Variablen:
 *  - ADMIN_EMERGENCY_CODE_HASH  = SHA-256-Hex des Notfallcodes (empfohlen)
 *      Alternativ: ADMIN_EMERGENCY_CODE (Klartext, nur wenn kein Hash gesetzt)
 *  - ADMIN_SESSION_SECRET       = >=32 Zeichen, unabhängig von Supabase
 *      (siehe adminSession.server.ts — sonst wird der Supabase-Key genutzt,
 *       was im Ausfallszenario fehlen kann)
 *
 * Ist kein Code/Hash gesetzt, ist der Notfallzugang deaktiviert.
 * Der Klartext-Code steht nirgends im Repo und nie im Client-Bundle.
 */

const MAX_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000;
const WINDOW_MS = 15 * 60 * 1000;

type AttemptRec = { count: number; firstAt: number; lockedUntil: number };
const attempts = new Map<string, AttemptRec>();

// Technisches Event-Log (kein Personenbezug, nur Zeitpunkt + Ergebnis).
export type EmergencyEvent = { ts: number; ok: boolean };
const events: EmergencyEvent[] = [];

function clientKey(): string {
  try {
    const ip = getRequestIP({ xForwardedFor: true });
    if (ip) return `ip:${ip}`;
  } catch {
    /* ignore */
  }
  try {
    const fwd = getRequestHeader("x-forwarded-for");
    if (fwd) return `xff:${fwd.split(",")[0].trim()}`;
  } catch {
    /* ignore */
  }
  return "global";
}

function expectedHash(): string | null {
  const hash = process.env.ADMIN_EMERGENCY_CODE_HASH?.trim();
  if (hash && /^[0-9a-f]{64}$/i.test(hash)) return hash.toLowerCase();
  const plain = process.env.ADMIN_EMERGENCY_CODE?.trim();
  if (plain) return createHash("sha256").update(plain).digest("hex");
  return null;
}

/** Sagt dem Client nur, OB der Notfallzugang konfiguriert ist. */
export const adminEmergencyStatus = createServerFn({ method: "GET" }).handler(async () => {
  return { enabled: expectedHash() !== null };
});

export const adminEmergencyLogin = createServerFn({ method: "POST" })
  .inputValidator((d: { code: string }) => z.object({ code: z.string().min(6).max(256) }).parse(d))
  .handler(async ({ data }) => {
    const expected = expectedHash();
    if (!expected) throw new Error("Notfallzugang ist nicht konfiguriert.");

    const key = clientKey();
    const now = Date.now();
    const rec = attempts.get(key);
    if (rec) {
      if (rec.lockedUntil > now) throw new Error("Zu viele Fehlversuche. Bitte später erneut.");
      if (now - rec.firstAt > WINDOW_MS) attempts.delete(key);
    }

    const got = createHash("sha256").update(data.code.trim()).digest("hex");
    const ok = timingSafeEqual(Buffer.from(got, "hex"), Buffer.from(expected, "hex"));
    await new Promise((r) => setTimeout(r, 250));

    events.unshift({ ts: Date.now(), ok });
    if (events.length > 50) events.length = 50;

    if (!ok) {
      const cur = attempts.get(key);
      if (!cur || now - cur.firstAt > WINDOW_MS) {
        attempts.set(key, { count: 1, firstAt: now, lockedUntil: 0 });
      } else {
        cur.count += 1;
        if (cur.count >= MAX_ATTEMPTS) cur.lockedUntil = now + LOCKOUT_MS;
      }
      throw new Error("Notfallcode ungültig.");
    }

    attempts.delete(key);
    const s = await getAdminSession();
    await s.update({ admin: true, loginAt: Date.now(), via: "emergency" });
    return { ok: true as const };
  });

/** Nur für eingeloggte Admins: technische Events des Notfallzugangs. */
export const adminEmergencyEvents = createServerFn({ method: "GET" }).handler(async () => {
  const s = await getAdminSession();
  if (!s.data.admin) return [];
  return events.slice(0, 50);
});
