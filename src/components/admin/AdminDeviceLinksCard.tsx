import { ADMIN_ROLE_LABEL, type AdminRole } from "@/lib/adminRoles";
import { useEffect, useState } from "react";
import { Copy, Check, Smartphone, Trash2, Ban, Loader2, RefreshCw } from "lucide-react";
import {
  adminListDeviceTokens,
  adminCreateDeviceToken,
  adminRevokeDeviceToken,
  adminDeleteDeviceToken,
  adminRotateReleaseLink,
} from "@/lib/adminDevice.functions";

type Row = {
  id: string;
  label: string;
  created_at: string;
  last_used_at: string | null;
  expires_at: string | null;
  revoked: boolean;
};

function fmt(v: string | null) {
  if (!v) return "—";
  return new Date(v).toLocaleString("de-DE");
}

export function AdminDeviceLinksCard() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [label, setLabel] = useState("Admin-Tablet");
  const [days, setDays] = useState(30);
  const [role, setRole] = useState<AdminRole>("viewer");
  const [linkRole, setLinkRole] = useState<AdminRole | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [linkKind, setLinkKind] = useState<"device" | "release" | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [rowBusy, setRowBusy] = useState<string | null>(null);

  async function load() {
    try {
      setRows((await adminListDeviceTokens()) as Row[]);
    } catch {
      setError("Gerätelinks konnten nicht geladen werden.");
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    void load();
  }, []);

  async function create() {
    if (
      days === 0 &&
      !window.confirm(
        "Dieser Gerätelink wäre unbegrenzt gültig. Sicherer sind 30 oder 90 Tage. Trotzdem unbegrenzt erstellen?",
      )
    ) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const r = await adminCreateDeviceToken({
        data: { label: label.trim() || "Gerät", days, role },
      });
      const origin = typeof window !== "undefined" ? window.location.origin : "";
      setLink(`${origin}/admin?dt=${r.token}`);
      setLinkKind("device");
      setLinkRole(r.role);
      setCopied(false);
      await load();
    } catch {
      setError("Link konnte nicht erstellt werden.");
    } finally {
      setBusy(false);
    }
  }

  async function rotateRelease() {
    setBusy(true);
    setError(null);
    try {
      const r = await adminRotateReleaseLink();
      const origin = typeof window !== "undefined" ? window.location.origin : "";
      setLink(`${origin}/admin?dt=${r.token}`);
      setLinkKind("release");
      setLinkRole(r.role);
      setCopied(false);
      await load();
    } catch {
      setError("Release-Link konnte nicht rotiert werden.");
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      /* ignore */
    }
  }

  async function revoke(row: Row) {
    if (
      !window.confirm(
        `Gerätelink „${row.label}“ wirklich widerrufen? Er kann danach nicht mehr zum Login genutzt werden.`,
      )
    ) {
      return;
    }
    setRowBusy(row.id);
    setError(null);
    try {
      await adminRevokeDeviceToken({ data: { id: row.id } });
      await load();
    } catch {
      setError("Gerätelink konnte nicht widerrufen werden.");
    } finally {
      setRowBusy(null);
    }
  }

  async function remove(row: Row) {
    if (
      !window.confirm(
        `Gerätelink „${row.label}“ endgültig löschen? Diese Aktion kann nicht rückgängig gemacht werden.`,
      )
    ) {
      return;
    }
    setRowBusy(row.id);
    setError(null);
    try {
      await adminDeleteDeviceToken({ data: { id: row.id } });
      await load();
    } catch {
      setError("Gerätelink konnte nicht gelöscht werden.");
    } finally {
      setRowBusy(null);
    }
  }

  return (
    <section className="space-y-4 border border-border p-5">
      <div className="flex items-center gap-2">
        <Smartphone className="text-muted-foreground" size={20} />
        <h3 className="text-lg font-medium">Gerätelinks (Dauer-Login)</h3>
      </div>
      <p className="text-sm text-muted-foreground">
        Persönliche Gerätelinks und ein gesonderter <strong>Release-Link</strong>. Neue persönliche
        Links sind standardmäßig 30 Tage gültig. Nach jedem erfolgreichen Production-Deploy wird der
        Release-Link neu erzeugt, der vorherige gelöscht. Öffnen von{" "}
        <code className="text-xs">/admin?dt=…</code> meldet dich direkt an.
      </p>

      <div className="flex flex-wrap items-end gap-3">
        <label className="text-xs text-muted-foreground">
          Bezeichnung
          <input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            className="mt-1 block w-52 border border-border bg-background px-3 py-2 text-sm text-foreground"
          />
        </label>
        <label className="text-xs text-muted-foreground">
          Rolle
          <select
            aria-label="Rolle des Gerätelinks"
            value={role}
            onChange={(event) => setRole(event.target.value as AdminRole)}
            className="mt-1 block border border-border bg-background px-3 py-2 text-sm text-foreground"
          >
            {Object.entries(ADMIN_ROLE_LABEL).map(([value, labelText]) => (
              <option key={value} value={value}>
                {labelText}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs text-muted-foreground">
          Gültigkeit
          <select
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            className="mt-1 block border border-border bg-background px-3 py-2 text-sm text-foreground"
          >
            <option value={30}>30 Tage · empfohlen</option>
            <option value={90}>90 Tage</option>
            <option value={365}>1 Jahr</option>
            <option value={0}>Unbegrenzt · nicht empfohlen</option>
          </select>
        </label>
        <button
          onClick={create}
          disabled={busy}
          className="border border-primary/40 px-4 py-2 text-sm text-primary disabled:opacity-50"
        >
          {busy ? "Erstelle…" : "Link erstellen"}
        </button>
        <button
          onClick={rotateRelease}
          disabled={busy}
          className="inline-flex items-center gap-1.5 border border-border px-4 py-2 text-sm disabled:opacity-50"
        >
          <RefreshCw size={14} />
          Release-Link jetzt rotieren
        </button>
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      {link && (
        <div className="space-y-2 border border-primary/40 p-3">
          <p className="text-xs text-muted-foreground">
            {linkKind === "release"
              ? "Einmalig sichtbar. Der vorherige Release-Link ist jetzt ungültig. Rolle: Technik."
              : `Einmalig sichtbar. Rolle: ${linkRole ? ADMIN_ROLE_LABEL[linkRole] : "unbekannt"}. Speichere den Link nur auf einem vertrauenswürdigen Gerät.`}
          </p>
          <code className="block break-all text-xs text-foreground">{link}</code>
          <button
            onClick={copy}
            className="inline-flex items-center gap-2 border border-border px-3 py-1.5 text-xs"
          >
            {copied ? <Check size={14} /> : <Copy size={14} />}
            {copied ? "Kopiert" : "Link kopieren"}
          </button>
        </div>
      )}

      {loading ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Lade…
        </p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">Noch keine Gerätelinks erstellt.</p>
      ) : (
        <ul className="space-y-2">
          {rows.map((r) => (
            <li
              key={r.id}
              className="flex flex-wrap items-center justify-between gap-2 border border-border p-3 text-sm"
            >
              <div>
                <p className="font-medium">
                  {r.label} {r.revoked && <span className="text-destructive">· widerrufen</span>}
                </p>
                <p className="text-xs text-muted-foreground">
                  erstellt {fmt(r.created_at)} · zuletzt genutzt {fmt(r.last_used_at)} · gültig bis{" "}
                  {r.expires_at ? fmt(r.expires_at) : "unbegrenzt"}
                </p>
              </div>
              <div className="flex gap-2">
                {!r.revoked && (
                  <button
                    onClick={() => void revoke(r)}
                    disabled={rowBusy === r.id}
                    className="inline-flex items-center gap-1 border border-border px-2 py-1 text-xs disabled:opacity-50"
                  >
                    <Ban size={13} /> Widerrufen
                  </button>
                )}
                <button
                  onClick={() => void remove(r)}
                  disabled={rowBusy === r.id}
                  className="inline-flex items-center gap-1 border border-destructive/40 px-2 py-1 text-xs text-destructive disabled:opacity-50"
                >
                  <Trash2 size={13} /> Löschen
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
