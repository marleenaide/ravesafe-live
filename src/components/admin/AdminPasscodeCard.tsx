import { useEffect, useState } from "react";
import { Lock, RotateCcw, Check } from "lucide-react";
import {
  adminAccessKeyStatus,
  adminSetAccessKey,
  adminResetAccessKey,
} from "@/lib/admin.functions";

/** Admin-Code (6 Ziffern) selbst ändern oder auf den Umgebungs-Code zurücksetzen. */
export function AdminPasscodeCard() {
  const [custom, setCustom] = useState(false);
  const [envKey, setEnvKey] = useState(false);
  const [code, setCode] = useState("");
  const [repeat, setRepeat] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  function load() {
    adminAccessKeyStatus()
      .then((r) => {
        setCustom(r.custom);
        setEnvKey(r.envKey);
      })
      .catch(() => undefined);
  }

  useEffect(load, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    if (!/^\d{6}$/.test(code)) {
      setErr("Bitte genau 6 Ziffern eingeben.");
      return;
    }
    if (code !== repeat) {
      setErr("Die Codes stimmen nicht überein.");
      return;
    }
    setBusy(true);
    try {
      await adminSetAccessKey({ data: { key: code } });
      setCode("");
      setRepeat("");
      setMsg("Neuer Admin-Code gespeichert. Er gilt ab sofort.");
      load();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "Speichern fehlgeschlagen");
    } finally {
      setBusy(false);
    }
  }

  async function reset() {
    if (!confirm("Eigenen Code entfernen und wieder den hinterlegten Umgebungs-Code nutzen?"))
      return;
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      await adminResetAccessKey();
      setMsg("Zurückgesetzt — es gilt wieder der hinterlegte Umgebungs-Code.");
      load();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "Zurücksetzen fehlgeschlagen");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-3 border border-border p-5">
      <div className="flex items-center gap-2">
        <Lock className="text-muted-foreground" size={20} />
        <h3 className="text-lg font-medium">Admin-Code ändern</h3>
      </div>
      <p className="text-sm text-muted-foreground">
        Sechsstelliger Code für den Login.{" "}
        {custom
          ? "Aktuell ist ein eigener Code gesetzt."
          : "Aktuell gilt der hinterlegte Umgebungs-Code."}
      </p>

      <form onSubmit={save} className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <input
            inputMode="numeric"
            autoComplete="new-password"
            maxLength={6}
            placeholder="Neuer Code"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            className="w-full border border-border bg-background px-3 py-2 text-sm tracking-[0.4em]"
          />
          <input
            inputMode="numeric"
            autoComplete="new-password"
            maxLength={6}
            placeholder="Wiederholen"
            value={repeat}
            onChange={(e) => setRepeat(e.target.value.replace(/\D/g, "").slice(0, 6))}
            className="w-full border border-border bg-background px-3 py-2 text-sm tracking-[0.4em]"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-2 bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"
          >
            <Check size={16} /> Code speichern
          </button>
          {custom && envKey ? (
            <button
              type="button"
              onClick={reset}
              disabled={busy}
              className="inline-flex items-center gap-2 border border-border px-4 py-2 text-sm disabled:opacity-50"
            >
              <RotateCcw size={16} /> Zurücksetzen
            </button>
          ) : null}
        </div>
      </form>

      {msg ? <p className="text-sm text-primary">{msg}</p> : null}
      {err ? <p className="text-sm text-destructive">{err}</p> : null}
      <p className="text-xs text-muted-foreground">
        Code vergessen? Beim Login „Recovery-Code verwenden“ wählen — danach kannst du hier sofort
        einen neuen Code setzen.
      </p>
    </section>
  );
}
