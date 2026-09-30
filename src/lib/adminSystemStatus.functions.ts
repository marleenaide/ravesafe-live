import { createServerFn } from "@tanstack/react-start";

export type AdminSystemSnapshot = {
  generatedAt: string;
  environment: string;
  provider: "vercel" | "railway" | "render" | "node";
  branch: string | null;
  commit: string | null;
  productionUrl: string | null;
  deploymentUrl: string | null;
  database: "ok" | "degraded";
};

function detectProvider(): AdminSystemSnapshot["provider"] {
  if (process.env.VERCEL) return "vercel";
  if (process.env.RAILWAY_ENVIRONMENT_ID || process.env.RAILWAY_PROJECT_ID) return "railway";
  if (process.env.RENDER) return "render";
  return "node";
}

function deploymentMetadata(provider: AdminSystemSnapshot["provider"]) {
  const configuredSite =
    process.env.RAVESAFE_PUBLIC_URL?.trim() || process.env.PUBLIC_SITE_URL?.trim();

  if (provider === "railway") {
    const host = process.env.RAILWAY_PUBLIC_DOMAIN?.trim();
    return {
      environment: process.env.RAILWAY_ENVIRONMENT_NAME?.trim() || "production",
      branch: process.env.RAILWAY_GIT_BRANCH?.trim() || null,
      commit: process.env.RAILWAY_GIT_COMMIT_SHA?.trim().slice(0, 12) || null,
      productionUrl: configuredSite || (host ? `https://${host}` : null),
      deploymentUrl: host ? `https://${host}` : null,
    };
  }

  if (provider === "render") {
    const url = process.env.RENDER_EXTERNAL_URL?.trim() || null;
    return {
      environment:
        process.env.NODE_ENV === "production" ? "production" : process.env.NODE_ENV || "local",
      branch: process.env.RENDER_GIT_BRANCH?.trim() || null,
      commit: process.env.RENDER_GIT_COMMIT?.trim().slice(0, 12) || null,
      productionUrl: configuredSite || url,
      deploymentUrl: url,
    };
  }

  if (provider === "vercel") {
    const deploymentUrl = process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null;
    const productionUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : null;
    return {
      environment:
        process.env.VERCEL_ENV ?? (process.env.NODE_ENV === "production" ? "production" : "local"),
      branch: process.env.VERCEL_GIT_COMMIT_REF?.trim() || null,
      commit: process.env.VERCEL_GIT_COMMIT_SHA?.trim().slice(0, 12) || null,
      productionUrl: configuredSite || productionUrl,
      deploymentUrl,
    };
  }

  return {
    environment:
      process.env.NODE_ENV === "production" ? "production" : process.env.NODE_ENV || "local",
    branch: process.env.GIT_BRANCH?.trim() || null,
    commit: process.env.GIT_COMMIT_SHA?.trim().slice(0, 12) || null,
    productionUrl: configuredSite || null,
    deploymentUrl: configuredSite || null,
  };
}

/**
 * Provider-neutral, read-only system metadata for the Admin Control Center.
 * Never returns secrets or provider credentials.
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

    const provider = detectProvider();
    const metadata = deploymentMetadata(provider);

    return {
      generatedAt: new Date().toISOString(),
      provider,
      ...metadata,
      database,
    };
  },
);
