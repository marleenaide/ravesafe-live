import { createHash, randomBytes, timingSafeEqual } from "crypto";
import { getRequestIP, getRequestHeader } from "@tanstack/react-start/server";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // ohne verwechselbare Zeichen

function normalize(code: string) {
  return code.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

function hashCode(code: string) {
  return createHash("sha256").update(normalize(code)).digest("hex");
}

function randomCode() {
  const bytes = randomBytes(10);
  let out = "";
  for (const b of bytes) out += ALPHABET[b % ALPHABET.length];
  return `${out.slice(0, 5)}-${out.slice(5)}`;
}

// Brute-Force-Schutz (best effort, pro Isolate)
const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000;
const attempts = new Map<string, { count: number; firstAt: number }>();

function clientKey() {
  try {
    const ip = getRequestIP({ xForwardedFor: true });
    if (ip) return `ip:${ip}`;
  } catch {
    /* ignore */
  }
  try {
    const fwd = getRequestHeader("x-forwarded-for");
    if (fwd) return `xff:${fwd.split(",")[0]?.trim()}`;
  } catch {
    /* ignore */
  }
  return "global";
}

export async function generateRecoveryCodes(count: number, replaceAll: boolean) {
  if (replaceAll) {
    await supabaseAdmin.from("admin_recovery_codes").delete().not("id", "is", null);
  }
  const codes: string[] = [];
  const rows: { code_hash: string; label: string }[] = [];
  for (let i = 0; i < count; i++) {
    const code = randomCode();
    codes.push(code);
    rows.push({ code_hash: hashCode(code), label: `Code ${i + 1}` });
  }
  const { error } = await supabaseAdmin.from("admin_recovery_codes").insert(rows);
  if (error) throw new Error("Recovery-Codes konnten nicht gespeichert werden.");
  return { codes };
}

export async function listRecoveryCodes() {
  const { data, error } = await supabaseAdmin
    .from("admin_recovery_codes")
    .select("id,label,used_at,created_at")
    .order("created_at", { ascending: true });
  if (error) throw new Error("Recovery-Codes konnten nicht geladen werden.");
  return data ?? [];
}

export async function deleteRecoveryCode(id: string) {
  const { error } = await supabaseAdmin.from("admin_recovery_codes").delete().eq("id", id);
  if (error) throw new Error("Recovery-Code konnte nicht gelöscht werden.");
}

export async function redeemRecoveryCode(input: string): Promise<boolean> {
  const key = clientKey();
  const now = Date.now();
  const rec = attempts.get(key);
  if (rec && now - rec.firstAt < WINDOW_MS && rec.count >= MAX_ATTEMPTS) {
    throw new Error("Zu viele Fehlversuche. Bitte später erneut versuchen.");
  }

  const hash = hashCode(input);
  const { data } = await supabaseAdmin
    .from("admin_recovery_codes")
    .select("id,code_hash,used_at")
    .is("used_at", null);

  await new Promise((r) => setTimeout(r, 250));

  let matchId: string | null = null;
  const target = Buffer.from(hash, "hex");
  for (const row of data ?? []) {
    const candidate = Buffer.from(row.code_hash, "hex");
    if (candidate.length === target.length && timingSafeEqual(candidate, target)) {
      matchId = row.id;
    }
  }

  if (!matchId) {
    if (!rec || now - rec.firstAt > WINDOW_MS) attempts.set(key, { count: 1, firstAt: now });
    else rec.count += 1;
    return false;
  }

  attempts.delete(key);
  // Einmalverwendung: nur erfolgreich, wenn der Code noch unbenutzt war.
  const { data: updated, error } = await supabaseAdmin
    .from("admin_recovery_codes")
    .update({ used_at: new Date().toISOString() })
    .eq("id", matchId)
    .is("used_at", null)
    .select("id");
  if (error || !updated || updated.length === 0) return false;
  return true;
}
