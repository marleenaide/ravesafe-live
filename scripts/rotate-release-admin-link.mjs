#!/usr/bin/env node
/**
 * Nach erfolgreichem Production-Deploy:
 * alten Release-Admin-Link löschen, einen neuen erzeugen.
 * Token nur in GITHUB_STEP_SUMMARY / stdout als URL — Logs maskieren.
 */
import { createHash, randomBytes } from "node:crypto";

const LABEL = "Release-Link";
const ORIGIN = process.env.RAVESAFE_ORIGIN || "https://ravesafe.app";
const DAYS = Number(process.env.RELEASE_LINK_DAYS || 90);
const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SERVICE_KEY) {
  console.error("SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY fehlen.");
  process.exit(1);
}

const token = randomBytes(32).toString("base64url");
const tokenHash = createHash("sha256").update(token).digest("hex");
const expiresAt =
  DAYS > 0 ? new Date(Date.now() + DAYS * 86_400_000).toISOString() : null;
const url = `${ORIGIN.replace(/\/$/, "")}/admin?dt=${token}`;

if (process.env.GITHUB_ACTIONS === "true") {
  console.log(`::add-mask::${token}`);
}

const headers = {
  apikey: SERVICE_KEY,
  Authorization: `Bearer ${SERVICE_KEY}`,
  "Content-Type": "application/json",
  Prefer: "return=minimal",
};

const del = await fetch(
  `${SUPABASE_URL}/rest/v1/admin_device_tokens?label=eq.${encodeURIComponent(LABEL)}`,
  { method: "DELETE", headers },
);
if (!del.ok) {
  console.error("Alte Release-Links konnten nicht gelöscht werden:", del.status);
  process.exit(1);
}

const ins = await fetch(`${SUPABASE_URL}/rest/v1/admin_device_tokens`, {
  method: "POST",
  headers,
  body: JSON.stringify({
    label: LABEL,
    token_hash: tokenHash,
    expires_at: expiresAt,
  }),
});
if (!ins.ok) {
  console.error("Neuer Release-Link konnte nicht angelegt werden:", ins.status);
  process.exit(1);
}

const summary = process.env.GITHUB_STEP_SUMMARY;
if (summary) {
  const { appendFileSync } = await import("node:fs");
  appendFileSync(
    summary,
    `## Release-Admin-Link\n\nNeuer einmaliger Login-Link (vorheriger gelöscht):\n\n\`${url}\`\n\nGültig ${DAYS} Tage oder bis zum nächsten Production-Deploy.\n`,
  );
}

console.log("Release-Admin-Link rotiert.");
console.log(url);
