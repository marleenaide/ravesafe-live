import { createServerFn } from "@tanstack/react-start";
import { requireAdminSession } from "@/lib/adminSession.server";

type VercelDeployment = {
  uid?: string;
  id?: string;
  name?: string;
  url?: string;
  state?: string;
  readyState?: string;
  target?: string | null;
  created?: number;
  createdAt?: number;
  meta?: {
    githubCommitSha?: string;
    githubCommitRef?: string;
    githubCommitMessage?: string;
  };
};

export type AdminReleaseItem = {
  id: string;
  url: string | null;
  state: string;
  createdAt: string | null;
  commit: string | null;
  branch: string | null;
  message: string | null;
  current: boolean;
};

export type AdminRuntimeSignal = {
  errors: number;
  aiCompletions: number;
  aiFailures: number;
  totalTokens: number;
  avgAiLatencyMs: number | null;
  marleenContexts: number;
  marleenEmergencies: number;
  ragCuratedHits: number;
  ragAnecdotalHits: number;
  marleenSituations: Record<string, number>;
};

export type AdminReleaseOperationsSnapshot = {
  generatedAt: string;
  telemetryConfigured: boolean;
  currentCommit: string | null;
  currentDeploymentUrl: string | null;
  deployments: AdminReleaseItem[];
  rollbackCandidates: AdminReleaseItem[];
  runtime: AdminRuntimeSignal | null;
  note: string | null;
};

function token(): string {
  return process.env.VERCEL_API_TOKEN?.trim() || process.env.VERCEL_TOKEN?.trim() || "";
}

function projectId(): string {
  return process.env.VERCEL_PROJECT_ID?.trim() || "ravesafe";
}

function teamQuery(): string {
  const team = process.env.VERCEL_TEAM_ID?.trim() || process.env.VERCEL_ORG_ID?.trim() || "";
  return team ? `&teamId=${encodeURIComponent(team)}` : "";
}

async function vercelJson<T>(path: string): Promise<T> {
  const auth = token();
  if (!auth) throw new Error("Vercel API nicht verbunden.");
  const response = await fetch(`https://api.vercel.com${path}`, {
    headers: { Authorization: `Bearer ${auth}` },
    signal: AbortSignal.timeout(6_000),
  });
  if (!response.ok) throw new Error(`Vercel API Status ${response.status}`);
  return (await response.json()) as T;
}

function toRelease(row: VercelDeployment, currentCommit: string | null): AdminReleaseItem {
  const sha = row.meta?.githubCommitSha ?? null;
  const created = row.createdAt ?? row.created ?? null;
  return {
    id: row.uid ?? row.id ?? "",
    url: row.url ? `https://${row.url}` : null,
    state: row.readyState ?? row.state ?? "UNKNOWN",
    createdAt: created ? new Date(created).toISOString() : null,
    commit: sha?.slice(0, 12) ?? null,
    branch: row.meta?.githubCommitRef ?? null,
    message: row.meta?.githubCommitMessage?.slice(0, 180) ?? null,
    current: Boolean(currentCommit && sha && sha.startsWith(currentCommit)),
  };
}

function runtimeSignals(raw: string): AdminRuntimeSignal {
  let errors = 0;
  let aiCompletions = 0;
  let aiFailures = 0;
  let totalTokens = 0;
  let latencyTotal = 0;
  let latencyCount = 0;
  let marleenContexts = 0;
  let marleenEmergencies = 0;
  let ragCuratedHits = 0;
  let ragAnecdotalHits = 0;
  const marleenSituations: Record<string, number> = {};

  for (const line of raw.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    let event: Record<string, unknown> | null = null;
    try {
      event = JSON.parse(trimmed) as Record<string, unknown>;
    } catch {
      continue;
    }
    const text = typeof event.text === "string" ? event.text : "";
    const level = String(event.level ?? event.type ?? "").toLowerCase();
    if (level.includes("error") || level.includes("stderr")) errors += 1;

    let payload: Record<string, unknown> | null = null;
    if (text.startsWith("{")) {
      try {
        payload = JSON.parse(text) as Record<string, unknown>;
      } catch {
        payload = null;
      }
    }
    const name = String(payload?.event ?? "");
    if (name === "ai_completion") {
      aiCompletions += 1;
      const tokens = Number(payload?.total_tokens ?? 0);
      const latency = Number(payload?.latency_ms ?? 0);
      if (Number.isFinite(tokens) && tokens > 0) totalTokens += tokens;
      if (Number.isFinite(latency) && latency >= 0) {
        latencyTotal += latency;
        latencyCount += 1;
      }
    }
    if (name === "ai_provider_failure" || name === "ai_provider_exception") aiFailures += 1;
    if (name === "marleen_context") {
      marleenContexts += 1;
      if (payload?.emergency === true) marleenEmergencies += 1;
      const curated = Number(payload?.rag_curated ?? 0);
      const anecdotal = Number(payload?.rag_anecdotal ?? 0);
      if (Number.isFinite(curated) && curated > 0) ragCuratedHits += curated;
      if (Number.isFinite(anecdotal) && anecdotal > 0) ragAnecdotalHits += anecdotal;
      const situation = String(payload?.situation ?? "unknown");
      marleenSituations[situation] = (marleenSituations[situation] ?? 0) + 1;
    }
  }

  return {
    errors,
    aiCompletions,
    aiFailures,
    totalTokens,
    avgAiLatencyMs: latencyCount ? Math.round(latencyTotal / latencyCount) : null,
    marleenContexts,
    marleenEmergencies,
    ragCuratedHits,
    ragAnecdotalHits,
    marleenSituations,
  };
}

export const adminGetReleaseOperationsSnapshot = createServerFn({ method: "GET" }).handler(
  async (): Promise<AdminReleaseOperationsSnapshot> => {
    await (await import("@/lib/adminSession.server")).requireAdminCapability("read");
    await requireAdminSession();

    const currentCommit = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 12) ?? null;
    const currentDeploymentUrl = process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : null;

    if (!token()) {
      return {
        generatedAt: new Date().toISOString(),
        telemetryConfigured: false,
        currentCommit,
        currentDeploymentUrl,
        deployments: [],
        rollbackCandidates: [],
        runtime: null,
        note: "Die optionale Vercel-Deployment-Historie ist nicht verbunden. RaveSafe selbst benötigt diese Telemetrie nicht; auf Railway, Render oder Node/Docker bleibt der Betrieb vollständig verfügbar.",
      };
    }

    try {
      const project = encodeURIComponent(projectId());
      const data = await vercelJson<{ deployments?: VercelDeployment[] }>(
        `/v13/deployments?projectId=${project}&limit=8&target=production${teamQuery()}`,
      );
      const deployments = (data.deployments ?? []).map((row) => toRelease(row, currentCommit));
      const current = deployments.find((item) => item.current) ?? deployments[0] ?? null;

      let runtime: AdminRuntimeSignal | null = null;
      if (current?.id) {
        try {
          const auth = token();
          const response = await fetch(
            `https://api.vercel.com/v3/deployments/${encodeURIComponent(current.id)}/events?limit=200${teamQuery()}`,
            {
              headers: { Authorization: `Bearer ${auth}` },
              signal: AbortSignal.timeout(6_000),
            },
          );
          if (response.ok) runtime = runtimeSignals(await response.text());
        } catch {
          runtime = null;
        }
      }

      return {
        generatedAt: new Date().toISOString(),
        telemetryConfigured: true,
        currentCommit,
        currentDeploymentUrl,
        deployments,
        rollbackCandidates: deployments.filter(
          (item) => !item.current && item.state.toUpperCase() === "READY",
        ),
        runtime,
        note: "Rollback-Punkte sind bewusst read-only. Ein Production-Rollback wird nicht ohne separate, explizite Freigabe ausgelöst.",
      };
    } catch (error) {
      return {
        generatedAt: new Date().toISOString(),
        telemetryConfigured: true,
        currentCommit,
        currentDeploymentUrl,
        deployments: [],
        rollbackCandidates: [],
        runtime: null,
        note:
          error instanceof Error ? error.message : "Vercel-Telemetrie konnte nicht geladen werden.",
      };
    }
  },
);
