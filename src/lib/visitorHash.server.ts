// Täglich wechselnde, anonyme Besuchs-Kennung für die Statistik.
// HMAC-SHA256(geheimer Schlüssel, Datum | IP | User-Agent) → 16 Hex-Zeichen.
// Ohne den serverseitigen Schlüssel nicht rückrechenbar; am nächsten Tag
// entsteht für dieselbe Person eine andere Kennung. Die IP wird nicht gespeichert.
import { createHmac } from "node:crypto";

export function dailyVisitorId(ip: string, userAgent: string, now = new Date()): string | null {
  const secret =
    process.env.ANALYTICS_SALT ||
    process.env.ADMIN_SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "";
  if (!secret || !ip || ip === "unknown") return null;
  const day = now.toISOString().slice(0, 10);
  return createHmac("sha256", secret)
    .update(`rs-analytics-v2|${day}|${ip}|${userAgent.slice(0, 300)}`)
    .digest("hex")
    .slice(0, 16);
}

/** Gehashte IP für die Tages-Zähler der Rate-Limits (keine Klar-IP in der Datenbank). */
export function hashedIpBucket(ip: string, now = new Date()): string {
  const secret =
    process.env.ANALYTICS_SALT ||
    process.env.ADMIN_SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "rs-rate";
  const day = now.toISOString().slice(0, 10);
  return createHmac("sha256", secret).update(`rs-rate-v1|${day}|${ip}`).digest("hex").slice(0, 24);
}
