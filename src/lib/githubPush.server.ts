import { resolveSecret } from "@/lib/adminSecrets.server";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const FALLBACK_REPO = {
  owner: "marleenaide",
  repository: "ravesafe-live",
  default_branch: "main",
  work_branch_prefix: "marleen",
};

const ALLOWED_PREFIXES = ["src/routes/", "src/components/", "src/lib/theme.ts", "src/styles.css"];
const BLOCKED_PATHS = [
  "src/lib/githubPush.server.ts",
  "src/lib/adminDesign.functions.ts",
  "src/routes/notfall.tsx",
  "src/routes/akut.tsx",
];

const SECURITY_CRITICAL_PATHS = [
  /^src\/routes\/api\//i,
  /^src\/routes\/admin(?:[./]|$)/i,
  /^src\/lib\/admin/i,
  /^src\/lib\/.*(?:auth|session|secret|passkey|recovery|device)/i,
  /^src\/routes\/(?:notfall|akut)(?:[./]|$)/i,
];

export class GithubPushError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

async function token(): Promise<string> {
  const value = await resolveSecret("GITHUB_TOKEN");
  if (!value)
    throw new GithubPushError(
      "GITHUB_TOKEN fehlt. Bitte im Admin unter Keys hinterlegen.",
      500,
    );
  return value;
}

export function isAllowedPath(path: string): boolean {
  if (!path || path.includes("..") || path.startsWith("/") || path.includes("\\")) return false;
  if (BLOCKED_PATHS.includes(path) || SECURITY_CRITICAL_PATHS.some((rule) => rule.test(path))) {
    return false;
  }
  return ALLOWED_PREFIXES.some((prefix) =>
    prefix.endsWith("/") ? path.startsWith(prefix) : path === prefix,
  );
}

async function github<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${await token()}`,
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "ravesave-admin-design-studio",
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    const body = await res.text();
    throw new GithubPushError(`GitHub ${res.status}: ${body.slice(0, 240)}`, res.status);
  }
  if (res.status === 204) return {} as T;
  return res.json() as Promise<T>;
}

export async function repositorySettings() {
  const { data } = await supabaseAdmin
    .from("admin_repository_settings")
    .select("owner, repository, default_branch, work_branch_prefix")
    .eq("id", "default")
    .maybeSingle();
  return data ?? FALLBACK_REPO;
}

export type RepoFile = { path: string; type: "file" | "dir"; size?: number; sha?: string };

export async function listRepoPath(path = "src/routes"): Promise<RepoFile[]> {
  if (!isAllowedPath(path) && path !== "src" && path !== "src/lib") {
    throw new GithubPushError("Pfad nicht erlaubt.");
  }
  const repo = await repositorySettings();
  const data = await github<Array<{ path: string; type: string; size?: number; sha?: string }>>(
    `https://api.github.com/repos/${repo.owner}/${repo.repository}/contents/${encodeURI(path)}?ref=${repo.default_branch}`,
  );
  return data
    .filter((item) => item.type === "file" || item.type === "dir")
    .map(
      (item): RepoFile => ({
        path: item.path,
        type: item.type === "dir" ? "dir" : "file",
        size: item.size,
        sha: item.sha,
      }),
    )
    .sort((a, b) => a.path.localeCompare(b.path));
}

export async function getRepoFile(
  path: string,
  branch?: string,
): Promise<{ path: string; sha: string; content: string; size: number }> {
  if (!isAllowedPath(path)) throw new GithubPushError("Datei nicht erlaubt.");
  const repo = await repositorySettings();
  const data = await github<{
    sha: string;
    size: number;
    encoding: string;
    content: string;
    type: string;
  }>(`https://api.github.com/repos/${repo.owner}/${repo.repository}/contents/${encodeURI(path)}?ref=${branch ?? repo.default_branch}`);
  if (data.type !== "file") throw new GithubPushError("Kein Dateiinhalt.");
  const content =
    data.encoding === "base64"
      ? Buffer.from(data.content.replace(/\n/g, ""), "base64").toString("utf8")
      : data.content;
  return { path, sha: data.sha, content, size: data.size };
}

export async function createWorkBranch(label: string) {
  const repo = await repositorySettings();
  const ref = await github<{ object: { sha: string } }>(
    `https://api.github.com/repos/${repo.owner}/${repo.repository}/git/ref/heads/${encodeURIComponent(repo.default_branch)}`,
  );
  const slug =
    label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 36) || "change";
  const branch = `${repo.work_branch_prefix}/${Date.now()}-${slug}`;
  await github(`https://api.github.com/repos/${repo.owner}/${repo.repository}/git/refs`, {
    method: "POST",
    body: JSON.stringify({ ref: `refs/heads/${branch}`, sha: ref.object.sha }),
  });
  return { branch, base: repo.default_branch };
}

export async function pushRepoFile(
  path: string,
  content: string,
  message: string,
  sha?: string,
  branch?: string,
) {
  if (!isAllowedPath(path)) throw new GithubPushError("Datei nicht erlaubt.");
  const repo = await repositorySettings();
  const targetBranch = branch ?? repo.default_branch;
  if (
    targetBranch === repo.default_branch ||
    !targetBranch.startsWith(`${repo.work_branch_prefix}/`)
  ) {
    throw new GithubPushError("Nur ein frischer Vorschau-Arbeitsbranch ist als Ziel erlaubt.");
  }
  const current = sha ? { sha } : await getRepoFile(path, targetBranch);
  const data = await github<{ commit: { sha: string; html_url: string } }>(
    `https://api.github.com/repos/${repo.owner}/${repo.repository}/contents/${encodeURI(path)}`,
    {
      method: "PUT",
      body: JSON.stringify({
        message: message.startsWith("ai-design:") ? message : `ai-design: ${message}`,
        content: Buffer.from(content, "utf8").toString("base64"),
        sha: current.sha,
        branch: targetBranch,
      }),
    },
  );
  return {
    sha: data.commit.sha,
    url: data.commit.html_url,
    path,
    branch: targetBranch,
    compareUrl: `https://github.com/${repo.owner}/${repo.repository}/compare/${encodeURIComponent(repo.default_branch)}...${encodeURIComponent(targetBranch)}`,
  };
}

export async function openReviewPullRequest(branch: string, title: string, body: string) {
  const repo = await repositorySettings();
  if (!branch.startsWith(`${repo.work_branch_prefix}/`)) {
    throw new GithubPushError("Nur Arbeitsbranches dürfen als Freigabe-PR geöffnet werden.");
  }
  const pr = await github<{ number: number; html_url: string }>(
    `https://api.github.com/repos/${repo.owner}/${repo.repository}/pulls`,
    {
      method: "POST",
      body: JSON.stringify({
        title: title.slice(0, 80),
        head: branch,
        base: repo.default_branch,
        body,
      }),
    },
  );
  return { number: pr.number, url: pr.html_url, branch };
}

export async function mergeReviewPullRequest(number: number, expectedSha: string) {
  const repo = await repositorySettings();
  const baseUrl = `https://api.github.com/repos/${repo.owner}/${repo.repository}`;
  const pull = await github<{
    state: string;
    draft: boolean;
    head: { sha: string; ref: string; repo: { full_name: string } };
    base: { ref: string };
  }>(`${baseUrl}/pulls/${number}`);

  if (
    pull.state !== "open" ||
    pull.draft ||
    pull.base.ref !== repo.default_branch ||
    pull.head.sha !== expectedSha ||
    pull.head.repo.full_name !== `${repo.owner}/${repo.repository}` ||
    !pull.head.ref.startsWith(`${repo.work_branch_prefix}/`)
  ) {
    throw new GithubPushError("PR oder Commit stimmt nicht mehr mit der geprüften Vorschau überein.");
  }

  const [checks, status] = await Promise.all([
    github<{
      total_count: number;
      check_runs: Array<{ status: string; conclusion: string | null }>;
    }>(`${baseUrl}/commits/${expectedSha}/check-runs?per_page=100`),
    github<{ total_count: number; state: string }>(`${baseUrl}/commits/${expectedSha}/status`),
  ]);
  const failedCheck = checks.check_runs.some(
    (check) => check.status !== "completed" || check.conclusion !== "success",
  );
  if (
    (checks.total_count === 0 && status.total_count === 0) ||
    checks.total_count > 100 ||
    failedCheck ||
    (status.total_count > 0 && status.state !== "success")
  ) {
    throw new GithubPushError(
      "Release gesperrt: CI- und Preview-Prüfungen müssen vollständig erfolgreich sein.",
    );
  }

  const merged = await github<{ merged: boolean; sha: string }>(
    `${baseUrl}/pulls/${number}/merge`,
    {
      method: "PUT",
      body: JSON.stringify({ merge_method: "squash", sha: expectedSha }),
    },
  );
  if (!merged.merged) throw new GithubPushError("GitHub hat den Merge nicht bestätigt.");
  return { merged: true as const, sha: merged.sha, repo: `${repo.owner}/${repo.repository}` };
}

export async function deleteWorkBranch(branch: string) {
  const repo = await repositorySettings();
  if (!branch.startsWith(`${repo.work_branch_prefix}/`)) {
    throw new GithubPushError("Nur Arbeitsbranches dürfen verworfen werden.");
  }
  await github(
    `https://api.github.com/repos/${repo.owner}/${repo.repository}/git/refs/heads/${encodeURIComponent(branch)}`,
    { method: "DELETE" },
  );
  return { ok: true as const, branch };
}

export async function githubReady(): Promise<boolean> {
  return (await resolveSecret("GITHUB_TOKEN")).length > 0;
}
