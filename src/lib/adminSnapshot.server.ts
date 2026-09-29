import { createHash } from "node:crypto";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { cleanSnapshot, snapshotDiff } from "./adminSnapshot";
import { requireAdminCapability, requireAdminStepUp } from "./adminSession.server";

function sessionBinding(session: {
  data: { loginAt?: number; deviceTokenId?: string; userId?: string };
}) {
  return createHash("sha256")
    .update(JSON.stringify([session.data.loginAt, session.data.deviceTokenId, session.data.userId]))
    .digest("hex");
}

export async function prepareSnapshot(input: unknown) {
  const session = await requireAdminCapability("access_manage");
  const clean = cleanSnapshot(input);
  const { data: before, error } = await supabaseAdmin.rpc("admin_content_snapshot");
  if (error || !before) {
    throw new Error(\n      "Sichere Snapshot-Funktion nicht verfügbar. Migration prüfen; nichts geändert.",\n    );
  }
  const diff = snapshotDiff(before as never, clean.tables, clean.mode);
  const binding = sessionBinding(session);
  const { data: plan, error: saveError } = await supabaseAdmin
    .from("admin_change_log")
    .insert({
      tool: "snapshot_prepare",
      target: binding,
      old_value: JSON.stringify(before),
      new_value: JSON.stringify(clean),
      category: "content",
      risk: "high",
      summary: `Snapshot ${clean.mode}: Vorschau und Sicherung`,
    })
    .select("id")
    .single();
  if (saveError || !plan) {
    throw new Error("Sicherung konnte nicht erstellt werden; nichts geändert.");
  }
  await session.update({ snapshotPlanId: plan.id });
  return {
    id: plan.id,
    mode: clean.mode,
    diff: diff.map((item) => ({ ...item, changes: JSON.stringify(item.changes, null, 2) })),
  };
}

export async function applySnapshot(id: string, confirmation: string) {
  const session = await requireAdminStepUp("access_manage");
  if (confirmation !== "IMPORT" || session.data.snapshotPlanId !== id) {
    throw new Error("Bitte die geprüfte Vorschau ausdrücklich freigeben.");
  }
  const { data, error } = await supabaseAdmin.rpc("admin_apply_content_snapshot", {
    plan_id: id,
    session_binding: sessionBinding(session),
  });
  if (error) {
    throw new Error(
      "Import nicht angewendet. Vorschau abgelaufen, Daten geändert oder Validierung fehlgeschlagen. Bitte neu prüfen.",
    );
  }
  await session.update({ snapshotPlanId: undefined });
  return { ok: true as const, counts: data as Record<string, number> };
}
