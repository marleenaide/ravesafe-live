import { createServerFn } from "@tanstack/react-start";
import { useSession as getTanstackSession } from "@tanstack/react-start/server";
import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  adminSessionConfig,
  ADMIN_SESSION_MAX_AGE,
  type AdminSession,
} from "@/lib/adminSession.server";

/**
 * Präzise Besucherstatistik für das Admin-Dashboard.
 * Die eigentliche Auswertung läuft in der Datenbankfunktion `admin_analytics`
 * (siehe Migration 20260925210000_analytics_quality.sql), damit die Zahlen
 * exakt und per SQL nachprüfbar sind.
 */

export type AnalyticsPeriod = "today" | "7d" | "30d" | "90d" | "all";

export type AnalyticsRow = { path: string; views: number; visitors: number };
export type AnalyticsResult = {
  from: string;
  to: string;
  totals: {
    views: number;
    visitors: number;
    visits: number;
    bounces: number;
    avg_visit_seconds: number;
    returning_legacy: number;
    legacy_visitors: number;
    views_without_id: number;
  };
  excluded: { internal: number; bot: number };
  daily: { day: string; views: number; visitors: number; visits: number }[];
  sources: Partial<Record<"direct" | "search" | "social" | "referral", number>>;
  referrers: { host: string; source: string; visits: number }[];
  pages: AnalyticsRow[];
  substance_pages: AnalyticsRow[];
  mix_pages: AnalyticsRow[];
  entry_pages: { path: string; visits: number }[];
  countries: { country: string; visitors: number }[];
  devices: Record<string, number>;
  features: {
    marleen_chat: number;
    marleen_chat_visitors: number;
    mix_check: number;
    akut_coach: number;
    voice_start: number;
    akut_page_views: number;
    chat_page_views: number;
    mix_page_views: number;
    pwa_installed: number;
    pwa_standalone_open: number;
    by_type: Record<string, number>;
  };
};

async function isAdmin(): Promise<boolean> {
  const s = await getTanstackSession<AdminSession>(adminSessionConfig());
  if (!s.data.admin) return false;
  if (s.data.loginAt && Date.now() - s.data.loginAt > ADMIN_SESSION_MAX_AGE * 1000) return false;
  return true;
}

const TZ = "Europe/Berlin";

/** Offset von Europe/Berlin zu UTC in Minuten für einen Zeitpunkt. */
function tzOffsetMinutes(at: Date): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TZ,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(at);
  const g = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asUtc = Date.UTC(g("year"), g("month") - 1, g("day"), g("hour"), g("minute"), g("second"));
  return Math.round((asUtc - Math.floor(at.getTime() / 1000) * 1000) / 60000);
}

/** Mitternacht (Europe/Berlin) vor `daysAgo` Tagen als UTC-Zeitpunkt. */
function berlinMidnight(daysAgo: number, now = new Date()): Date {
  const ymd = new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(now); // YYYY-MM-DD
  const [y, m, d] = ymd.split("-").map(Number);
  const guess = new Date(Date.UTC(y, m - 1, d - daysAgo, 0, 0, 0));
  const off = tzOffsetMinutes(guess);
  return new Date(guess.getTime() - off * 60000);
}

async function runAnalytics(from: Date, to: Date, includeInternal: boolean) {
  const { data, error } = await supabaseAdmin.rpc("admin_analytics", {
    p_from: from.toISOString(),
    p_to: to.toISOString(),
    p_include_internal: includeInternal,
  });
  if (error) throw new Error(error.message);
  return data as unknown as AnalyticsResult;
}

export const adminGetAnalytics = createServerFn({ method: "POST" })
  .inputValidator((d: { period?: AnalyticsPeriod; includeInternal?: boolean }) =>
    z
      .object({
        period: z.enum(["today", "7d", "30d", "90d", "all"]).default("30d"),
        includeInternal: z.boolean().default(false),
      })
      .parse(d ?? {}),
  )
  .handler(async ({ data }) => {
    await (await import("@/lib/adminSession.server")).requireAdminCapability("read");
    if (!(await isAdmin())) return { authRequired: true as const };
    const now = new Date();
    const days = { today: 1, "7d": 7, "30d": 30, "90d": 90 } as const;

    let from: Date;
    let prev: { from: Date; to: Date } | null = null;
    if (data.period === "all") {
      const { data: first } = await supabaseAdmin
        .from("page_views")
        .select("created_at")
        .order("created_at", { ascending: true })
        .limit(1);
      from = first?.[0]?.created_at
        ? berlinMidnight(
            Math.max(
              0,
              Math.ceil((now.getTime() - new Date(first[0].created_at).getTime()) / 86400_000),
            ),
            now,
          )
        : berlinMidnight(0, now);
    } else {
      const n = days[data.period];
      from = berlinMidnight(n - 1, now);
      // Vergleich: derselbe Zeitraum um n Tage verschoben (gleiche Uhrzeit).
      const shift = n * 86400_000;
      prev = { from: new Date(from.getTime() - shift), to: new Date(now.getTime() - shift) };
    }

    const [current, previous] = await Promise.all([
      runAnalytics(from, now, data.includeInternal),
      prev ? runAnalytics(prev.from, prev.to, data.includeInternal) : Promise.resolve(null),
    ]);
    return {
      authRequired: false as const,
      period: data.period,
      includeInternal: data.includeInternal,
      generatedAt: now.toISOString(),
      current,
      previous,
    };
  });
