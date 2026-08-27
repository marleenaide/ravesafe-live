import { useSession as getTanstackSession } from "@tanstack/react-start/server";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

type AdminSession = { admin?: boolean; loginAt?: number };
const SESSION_MAX_AGE = 60 * 60 * 24;

function sessionConfig() {
  const password = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!password || password.length < 32) {
    throw new Error("Server session secret missing");
  }
  return {
    password,
    name: "rs_admin",
    maxAge: SESSION_MAX_AGE,
    cookie: { httpOnly: true, sameSite: "lax" as const, secure: true, path: "/" },
  };
}

export async function requireAdminForErrors(): Promise<boolean> {
  try {
    const s = await getTanstackSession<AdminSession>(sessionConfig());
    if (!s.data.admin) return false;
    if (s.data.loginAt && Date.now() - s.data.loginAt > SESSION_MAX_AGE * 1000) {
      await s.clear();
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export type ErrorGroup = {
  fingerprint: string;
  message: string;
  kind: string;
  level: string;
  source: string;
  count: number;
  firstSeen: string;
  lastSeen: string;
  releases: string[];
  paths: string[];
  environments: string[];
  statusCode: number | null;
  stack: string | null;
  resolved: boolean;
};

export async function listErrorEvents(includeResolved: boolean) {
  let query = supabaseAdmin
    .from("error_events")
    .select(
      "fingerprint,message,kind,level,source,created_at,release,environment,path,status_code,stack,resolved",
    )
    .order("created_at", { ascending: false })
    .limit(1000);
  if (!includeResolved) query = query.eq("resolved", false);

  const { data, error } = await query;
  if (error) {
    return { authRequired: false as const, groups: [] as ErrorGroup[], total: 0, releases: [] };
  }

  const rows = data ?? [];
  const map = new Map<string, ErrorGroup>();
  const releases = new Set<string>();

  for (const r of rows) {
    if (r.release) releases.add(r.release);
    const g = map.get(r.fingerprint);
    if (g) {
      g.count += 1;
      if (r.created_at < g.firstSeen) g.firstSeen = r.created_at;
      if (r.created_at > g.lastSeen) g.lastSeen = r.created_at;
      if (r.release && !g.releases.includes(r.release)) g.releases.push(r.release);
      if (r.path && !g.paths.includes(r.path) && g.paths.length < 6) g.paths.push(r.path);
      if (r.environment && !g.environments.includes(r.environment))
        g.environments.push(r.environment);
      if (!g.stack && r.stack) g.stack = r.stack;
    } else {
      map.set(r.fingerprint, {
        fingerprint: r.fingerprint,
        message: r.message,
        kind: r.kind,
        level: r.level,
        source: r.source,
        count: 1,
        firstSeen: r.created_at,
        lastSeen: r.created_at,
        releases: r.release ? [r.release] : [],
        paths: r.path ? [r.path] : [],
        environments: r.environment ? [r.environment] : [],
        statusCode: r.status_code ?? null,
        stack: r.stack ?? null,
        resolved: r.resolved,
      });
    }
  }

  const groups = [...map.values()].sort((a, b) => b.lastSeen.localeCompare(a.lastSeen));
  return {
    authRequired: false as const,
    groups,
    total: rows.length,
    releases: [...releases].sort().reverse(),
  };
}

export async function resolveErrorFingerprint(fingerprint: string) {
  const { error } = await supabaseAdmin
    .from("error_events")
    .update({ resolved: true })
    .eq("fingerprint", fingerprint);
  return { authRequired: false as const, ok: !error };
}

export async function clearResolvedErrors() {
  const { error } = await supabaseAdmin.from("error_events").delete().eq("resolved", true);
  return { authRequired: false as const, ok: !error };
}

/** Serverseitige Fehler (SSR / API) ins zentrale Reporting schreiben. */
export async function reportServerError(input: {
  message: string;
  stack?: string | null;
  path?: string | null;
  release?: string | null;
  statusCode?: number | null;
  kind?: string;
}): Promise<void> {
  try {
    await supabaseAdmin.from("error_events").insert({
      fingerprint: `server|${input.message.slice(0, 200)}`,
      level: "error",
      source: "server",
      kind: input.kind ?? "exception",
      message: input.message.slice(0, 500),
      stack: (input.stack || "").slice(0, 4000) || null,
      path: (input.path || "").slice(0, 300) || null,
      release: (input.release || "unknown").slice(0, 80),
      environment: "production",
      status_code: input.statusCode ?? null,
    });
  } catch {
    /* Reporting darf den Request nie brechen */
  }
}
