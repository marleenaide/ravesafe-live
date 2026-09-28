import { createServerFn } from "@tanstack/react-start";

export type AdminSystemSnapshot = {
  generatedAt: string;
  environment: string;
  branch: string | null;
  commit: string | null;
  productionUrl: string | null;
  deploymentUrl: string | null;
  database: "ok" | "degraded";
};

/**
 * Read-only system metadata for the Admin Control Center.
 * Never returns secrets, provider keys or environment-variable values beyond
 * Vercel's public release metadata.
 */
export const adminGetSystemSnapshot = createServerFn({ method: "GET" }).handler(
  async (): Promise<AdminSystemSnapshot> => {
    const { requireAdminSession } = await import("@/lib/adminSession.server");
    await requireAdminSession();

    let database: AdminSystemSnapshot["database"] = "ok";
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { error } = await supabaseAdmin.from("ai_settings").select("id").limit(1);
      if (error) database = "degraded";
    } catch {
      database = "degraded";
    }

    return {
      generatedAt: new Date().toISOString(),
      environment:
        process.env.VERCEL_ENV ?? (process.env.NODE_ENV === "production" ? "production" : "local"),
      branch: process.env.VERCEL_GIT_COMMIT_REF ?? null,
      commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 12) ?? null,
      productionUrl: process.env.VERCEL_PROJECT_PRODUCTION_URL ?? null,
      deploymentUrl: process.env.VERCEL_URL ?? null,
      database,
    };
  },
);
