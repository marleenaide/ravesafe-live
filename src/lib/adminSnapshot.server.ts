import { createHash } from "node:crypto";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  cleanDatabaseSnapshot,
  cleanSnapshot,
  snapshotDiff,
  type SnapshotTables,
} from "./adminSnapshot";
import {
  requireAdminCapability,
  requireAdminStepUp,
  type AdminSession,
} from "./adminSession.server";

type RpcResult<T> = Promise<{ data: T | null; error: { message: string } | null }>;
type InternalRpcClient = {
  rpc: (name: string, args?: Record<string, unknown>) => RpcResult<unknown>;
};
const rpcClient = supabaseAdmin as unknown as InternalRpcClient;

function binding(data: AdminSession) {
  return createHash("sha256")
    .update(
      JSON.stringify({
        loginAt: data.loginAt ?? null,
        deviceTokenId: data.deviceTokenId ?? null,
        userId: data.userId ?? null,
        role: data.role ?? null,
      }),
    )
    .digest("hex");
}

async function currentSnapshot(): Promise<SnapshotTables> {
  const { data, error } = await rpcClient.rpc("admin_content_snapshot");
  if (error || !data) {
    throw new Error(
      "Sicherer Snapshot-Dry-Run ist serverseitig noch nicht verfügbar; nichts wurde geändert.",
    );
  }
  return cleanDatabaseSnapshot(data);
}

export async function prepareSnapshot(input: unknown) {
  const session = await requireAdminCapability("access_manage");
  const clean = cleanSnapshot(input);
  const before = await currentSnapshot();
  const diff = snapshotDiff(before, clean.tables, clean.mode);
  const sessionBinding = binding(session.data);

  const { data: plan, error } = await supabaseAdmin
    .from("admin_change_log")
    .insert({
      tool: "snapshot_prepare",
      target: sessionBinding,
      old_value: JSON.stringify(before),
      new_value: JSON.stringify(clean),
      summary: `Snapshot-${clean.mode}: Dry Run + Backup`,
      category: "content",
      risk: "high",
      reason: "Atomarer Restore-Plan; noch nicht angewendet.",
    })
    .select("id,created_at")
    .single();
  if (error || !plan) throw new Error("Backup/Restore-Plan konnte nicht gespeichert werden.");

  await session.update({ snapshotPlanId: plan.id });
  return {
    id: plan.id,
    mode: clean.mode,
    createdAt: plan.created_at,
    expiresInSeconds: 15 * 60,
    diff,
  };
}

export async function applySnapshot(id: string, confirmation: "IMPORT") {
  const session = await requireAdminStepUp("access_manage");
  if (confirmation !== "IMPORT" || session.data.snapshotPlanId !== id) {
    throw new Error("Bitte genau den aktuell geprüften Snapshot freigeben.");
  }

  const { data, error } = await rpcClient.rpc("admin_apply_content_snapshot", {
    plan_id: id,
    session_binding: binding(session.data),
  });
  if (error) {
    throw new Error(
      "Snapshot wurde nicht angewendet. Vorschau abgelaufen, Daten zwischenzeitlich geändert oder Healthcheck fehlgeschlagen.",
    );
  }
  await session.update({ snapshotPlanId: undefined });
  return { ok: true as const, counts: (data ?? {}) as Record<string, number> };
}
