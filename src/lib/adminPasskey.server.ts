import {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
} from "@simplewebauthn/server";
import type { RegistrationResponseJSON, AuthenticationResponseJSON } from "@simplewebauthn/server";
import { getRequestHeader, getRequestHost } from "@tanstack/react-start/server";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

/**
 * Face ID / Touch ID (WebAuthn Platform-Authenticator) für den Admin-Login.
 * Registrierung ist nur mit bestehender Admin-Sitzung möglich; die Anmeldung
 * wird vollständig serverseitig kryptografisch geprüft (Signatur, Challenge,
 * Origin, RP-ID, Signaturzähler). Der Client kann nichts davon fälschen.
 */

const CHALLENGE_TTL_MS = 5 * 60 * 1000;
const RP_NAME = "Rave Safe Admin";
// Stabile, nicht personenbezogene Kennung — es gibt genau einen Admin.
const ADMIN_HANDLE = "ravesave-admin";

function toB64Url(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromB64Url(value: string): Uint8Array<ArrayBuffer> {
  const b64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(b64.padEnd(Math.ceil(b64.length / 4) * 4, "="));
  const out = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** RP-ID und Origin werden aus dem Request abgeleitet, nie vom Client übernommen. */
export function relyingParty(): { rpID: string; origin: string } {
  const host = getRequestHost() ?? "localhost";
  const rpID = host.split(":")[0];
  const proto =
    getRequestHeader("x-forwarded-proto") ??
    (rpID === "localhost" || rpID === "127.0.0.1" ? "http" : "https");
  return { rpID, origin: `${proto}://${host}` };
}

async function saveChallenge(kind: "register" | "auth", challenge: string) {
  await supabaseAdmin
    .from("admin_passkey_challenges")
    .delete()
    .lt("expires_at", new Date().toISOString());
  const { error } = await supabaseAdmin.from("admin_passkey_challenges").insert({
    challenge,
    kind,
    expires_at: new Date(Date.now() + CHALLENGE_TTL_MS).toISOString(),
  });
  if (error) throw new Error("Sicherheits-Challenge konnte nicht gespeichert werden.");
}

/** Challenge einmalig einlösen — Replay ist damit ausgeschlossen. */
async function consumeChallenge(kind: "register" | "auth", challenge: string): Promise<boolean> {
  const { data, error } = await supabaseAdmin
    .from("admin_passkey_challenges")
    .delete()
    .eq("kind", kind)
    .eq("challenge", challenge)
    .gt("expires_at", new Date().toISOString())
    .select("id");
  return !error && data?.length === 1;
}

export async function listPasskeys() {
  const { data } = await supabaseAdmin
    .from("admin_passkeys")
    .select("id, label, created_at, last_used_at")
    .order("created_at", { ascending: true });
  return data ?? [];
}

export async function countPasskeys(): Promise<number> {
  const { count } = await supabaseAdmin
    .from("admin_passkeys")
    .select("id", { count: "exact", head: true });
  return count ?? 0;
}

export async function buildRegistrationOptions() {
  const { rpID } = relyingParty();
  const { data: existing } = await supabaseAdmin
    .from("admin_passkeys")
    .select("credential_id, transports");
  const options = await generateRegistrationOptions({
    rpName: RP_NAME,
    rpID,
    userID: new TextEncoder().encode(ADMIN_HANDLE),
    userName: "RaveSafe Admin",
    attestationType: "none",
    excludeCredentials: (existing ?? []).map((c) => ({ id: c.credential_id })),
    authenticatorSelection: {
      residentKey: "required",
      userVerification: "required",
      authenticatorAttachment: "platform",
    },
  });
  await saveChallenge("register", options.challenge);
  return options;
}

export async function verifyRegistration(
  response: RegistrationResponseJSON,
  label: string,
  expectedChallenge: string,
) {
  const { rpID, origin } = relyingParty();
  const challenge = JSON.parse(
    new TextDecoder().decode(fromB64Url(response.response.clientDataJSON)),
  ).challenge as string;
  if (challenge !== expectedChallenge) {
    throw new Error("Registrierung gehört zu einer anderen Sitzung.");
  }
  if (!(await consumeChallenge("register", challenge))) {
    throw new Error("Anfrage abgelaufen. Bitte erneut versuchen.");
  }
  const verification = await verifyRegistrationResponse({
    response,
    expectedChallenge: challenge,
    expectedOrigin: origin,
    expectedRPID: rpID,
    requireUserVerification: true,
  });
  if (!verification.verified || !verification.registrationInfo) {
    throw new Error("Gerät konnte nicht verifiziert werden.");
  }
  const cred = verification.registrationInfo.credential;
  const { error } = await supabaseAdmin.from("admin_passkeys").upsert(
    {
      credential_id: cred.id,
      public_key: toB64Url(cred.publicKey),
      counter: cred.counter,
      transports: cred.transports ?? [],
      label: label.slice(0, 60) || "Dieses Gerät",
    },
    { onConflict: "credential_id" },
  );
  if (error) throw new Error("Gerät konnte nicht gespeichert werden.");
  return { ok: true as const };
}

export async function buildAuthenticationOptions() {
  const { rpID } = relyingParty();
  const options = await generateAuthenticationOptions({
    rpID,
    userVerification: "required",
  });
  await saveChallenge("auth", options.challenge);
  return options;
}

export async function verifyAuthentication(
  response: AuthenticationResponseJSON,
  expectedChallenge: string,
) {
  const { rpID, origin } = relyingParty();
  const challenge = JSON.parse(
    new TextDecoder().decode(fromB64Url(response.response.clientDataJSON)),
  ).challenge as string;
  if (challenge !== expectedChallenge) {
    throw new Error("Bestätigung gehört zu einer anderen Sitzung.");
  }
  if (!(await consumeChallenge("auth", challenge))) {
    throw new Error("Anfrage abgelaufen. Bitte erneut versuchen.");
  }
  const { data: row } = await supabaseAdmin
    .from("admin_passkeys")
    .select("id, credential_id, public_key, counter, transports")
    .eq("credential_id", response.id)
    .maybeSingle();
  if (!row) throw new Error("Unbekanntes Gerät.");

  const verification = await verifyAuthenticationResponse({
    response,
    expectedChallenge: challenge,
    expectedOrigin: origin,
    expectedRPID: rpID,
    requireUserVerification: true,
    credential: {
      id: row.credential_id,
      publicKey: fromB64Url(row.public_key),
      counter: Number(row.counter ?? 0),
      transports: (row.transports ?? []) as never,
    },
  });
  if (!verification.verified) throw new Error("Biometrische Prüfung fehlgeschlagen.");

  const newCounter = verification.authenticationInfo.newCounter;
  if (newCounter > 0 && newCounter <= Number(row.counter ?? 0)) {
    throw new Error("Sicherheitsprüfung fehlgeschlagen.");
  }
  const { error: updateError } = await supabaseAdmin
    .from("admin_passkeys")
    .update({ counter: newCounter, last_used_at: new Date().toISOString() })
    .eq("id", row.id);
  if (updateError) throw new Error("Passkey-Status konnte nicht aktualisiert werden.");
  return { ok: true as const };
}

export async function deletePasskey(id: string) {
  const { error } = await supabaseAdmin.from("admin_passkeys").delete().eq("id", id);
  if (error) throw new Error("Passkey konnte nicht gelöscht werden.");
  return { ok: true as const };
}
