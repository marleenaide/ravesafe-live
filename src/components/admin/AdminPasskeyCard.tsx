import { useEffect, useState } from "react";
import { Fingerprint, Loader2, Trash2 } from "lucide-react";
import {
  adminPasskeyStatus,
  adminPasskeyRegisterOptions,
  adminPasskeyRegisterVerify,
  adminPasskeyDelete,
} from "@/lib/adminPasskey.functions";

type Device = { id: string; label: string | null; created_at: string; last_used_at: string | null };

export function AdminPasskeyCard() {
  const [devices, setDevices] = useState<Device[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [supported, setSupported] = useState(false);

  async function refresh() {
    try {
      const r = await adminPasskeyStatus();
      setDevices((r.devices ?? []) as Device[]);
    } catch {
      setErr("Geräte konnten nicht geladen werden.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
    void (async () => {
      try {
        const { platformAuthenticatorIsAvailable } = await import("@simplewebauthn/browser");
        setSupported(await platformAuthenticatorIsAvailable());
      } catch {
        setSupported(false);
      }
    })();
  }, []);

  async function register() {
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      const { startRegistration } = await import("@simplewebauthn/browser");
      const options = await adminPasskeyRegisterOptions();
      const response = await startRegistration({ optionsJSON: options as never });
      const label =
        typeof navigator !== "undefined" && /iphone|ipad/i.test(navigator.userAgent)
          ? "iPhone / iPad (Face ID)"
          : /macintosh/i.test(navigator.userAgent)
            ? "Mac (Touch ID)"
            : "Dieses Gerät";
      await adminPasskeyRegisterVerify({ data: { response, label } });
      setMsg("Gerät gespeichert — Anmeldung per Face ID / Touch ID ist aktiv.");
      await refresh();
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Registrierung abgebrochen.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    setBusy(true);
    try {
      await adminPasskeyDelete({ data: { id } });
      await refresh();
    } catch {
      setErr("Gerät konnte nicht entfernt werden.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-3 border border-border p-5">
      <div className="flex items-center gap-2">
        <Fingerprint className="text-muted-foreground" size={20} />
        <h3 className="text-lg font-medium">Face ID / Touch ID</h3>
      </div>
      <p className="text-sm text-muted-foreground">
        Registriere dieses Gerät, um dich künftig ohne Code anzumelden. Die biometrischen Daten
        bleiben auf dem Gerät; der Server speichert nur den öffentlichen Schlüssel und prüft jede
        Anmeldung kryptografisch.
      </p>

      {loading && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Lade Geräte…
        </p>
      )}
      {msg && <p className="text-sm text-primary">{msg}</p>}
      {err && <p className="text-sm text-destructive">{err}</p>}

      {devices.length > 0 && (
        <ul className="divide-y divide-border border border-border">
          {devices.map((d) => (
            <li key={d.id} className="flex items-center justify-between gap-3 p-3 text-sm">
              <span>
                {d.label ?? "Gerät"}
                <span className="block text-[0.7rem] text-muted-foreground">
                  {d.last_used_at
                    ? `zuletzt genutzt ${new Date(d.last_used_at).toLocaleDateString("de-DE")}`
                    : "noch nicht genutzt"}
                </span>
              </span>
              <button
                type="button"
                onClick={() => void remove(d.id)}
                disabled={busy}
                aria-label="Gerät entfernen"
                className="text-muted-foreground hover:text-destructive disabled:opacity-40"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <button
        type="button"
        onClick={() => void register()}
        disabled={busy || !supported}
        className="inline-flex items-center gap-2 border border-primary px-4 py-2.5 text-sm font-semibold text-primary transition-colors hover:bg-primary/10 disabled:opacity-50"
      >
        <Fingerprint className="h-4 w-4" />
        {busy ? "Warte auf Gerät…" : "Dieses Gerät registrieren"}
      </button>
      {!supported && (
        <p className="text-xs text-muted-foreground">
          Dieses Gerät bzw. dieser Browser unterstützt keine biometrische Anmeldung.
        </p>
      )}
    </section>
  );
}
