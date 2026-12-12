import { createServerFn } from "@tanstack/react-start";

export type AdminSystemSnapshot = {
  generatedAt: string;
  environment: string;
  branch: string | null;
  commit: string | null;
  productionUrl: string | null;
  deploymentUrl: string | null;
  database: "ok" | "degraded";
  evidence: {
    dataDate: string;
    dataAgeDays: number;
    freshness: "current" | "review" | "stale";
    substanceCount: number;
    profilesWithSources: number;
    profilesWithoutSources: number;
    coveragePercent: number;
    sourceCount: number;
    invalidSourceCount: number;
    duplicateIdCount: number;
  };
};

/**
 * Read-only system metadata for the Admin Control Center.
 * Never returns secrets, provider keys or environment-variable values beyond
 * Vercel's public release metadata.
 */
export const adminGetSystemSnapshot = createServerFn({ method: "GET" }).handler(
  async (): Promise<AdminSystemSnapshot> => {
    const { requireAdminCapability } = await import("@/lib/adminSession.server");
    await requireAdminCapability("read");

    let database: AdminSystemSnapshot["database"] = "ok";
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { error } = await supabaseAdmin.from("ai_settings").select("id").limit(1);
      if (error) database = "degraded";
    } catch {
      database = "degraded";
    }

    const { getEvidenceQualitySnapshot } = await import("@/lib/evidenceQuality");
    const evidence = getEvidenceQualitySnapshot();

    return {
      generatedAt: new Date().toISOString(),
      environment:
        process.env.VERCEL_ENV ?? (process.env.NODE_ENV === "production" ? "production" : "local"),
      branch: process.env.VERCEL_GIT_COMMIT_REF ?? null,
      commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 12) ?? null,
      productionUrl: process.env.VERCEL_PROJECT_PRODUCTION_URL ?? null,
      deploymentUrl: process.env.VERCEL_URL ?? null,
      database,
      evidence,
    };
  },
);
