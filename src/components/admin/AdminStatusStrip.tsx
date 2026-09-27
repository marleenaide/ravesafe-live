import { useEffect, useState } from "react";
import {
  copilotHistory,
  copilotRevert,
  copilotSelfCheck,
  type CheckResult,
  type LogRow,
} from "@/lib/adminCopilot.functions";

function ago(iso: string) {
  const ms = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(ms) || ms < 0) return "gerade";
  const m = Math.round(ms / 60_000);
  if (m < 1) return "gerade";
  if (m < 60) return `vor ${m} Min`;
  const h = Math.round(m / 60);
  if (h < 48) return `vor ${h} Std`;
  return `vor ${Math.round(h / 24)} Tagen`;
}

export function AdminStatusStrip() {
  const [checks, setChecks] = useState<CheckResult[] | null>(null);
  const [last, setLast] = useState<LogRow | null>(null);

  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        const [c, h] = await Promise.all([
          copilotSelfCheck(),
          copilotHistory({ data: { limit: 1, status: "active" } }),
        ]);
        if (!alive) return;
        setChecks(c);
        setLast(h?.[0] ?? null);
      } catch {
        if (alive) setChecks([]);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const fails = checks?.filter((c) => c.status === "fail").length ?? 0;
  const warns = checks?.filter((c) => c.status === "warn").length ?? 0;

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
      <span>
        Checks:{" "}
        {checks == null ? "…" : fails ? `${fails} Fehler` : warns ? `${warns} Hinweise` : "ok"}
      </span>
      <span>Letzte Änderung: {last ? ago(last.created_at) : "keine"}</span>
      <a
        className="underline-offset-2 hover:underline"
        href="https://github.com/marleenaide/ravesafe-live/actions"
        target="_blank"
        rel="noreferrer"
      >
        CI
      </a>
      <a
        className="underline-offset-2 hover:underline"
        href="https://vercel.com/rave-safe-ai/ravesafe-live"
        target="_blank"
        rel="noreferrer"
      >
        Vercel
      </a>
    </div>
  );
}

export function AdminRecentChanges() {
  const [rows, setRows] = useState<LogRow[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function load() {
    const h = await copilotHistory({ data: { limit: 5 } });
    setRows(h ?? []);
  }

  useEffect(() => {
    void load().catch(() => setRows([]));
  }, []);

  async function revert(id: string) {
    if (!window.confirm("Diese Änderung zurücksetzen?")) return;
    setBusy(id);
    setErr(null);
    try {
      await copilotRevert({ data: { id } });
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Zurücksetzen fehlgeschlagen");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="space-y-2 border border-border p-3">
      <h3 className="text-sm font-semibold">Zuletzt geändert</h3>
      {err ? <p className="text-xs text-destructive">{err}</p> : null}
      {rows == null ? (
        <p className="text-xs text-muted-foreground">Lade Verlauf…</p>
      ) : rows.length === 0 ? (
        <p className="text-xs text-muted-foreground">Noch keine Admin-Änderungen.</p>
      ) : (
        <ul className="space-y-2">
          {rows.map((row) => (
            <li key={row.id} className="flex items-start justify-between gap-2 text-xs">
              <span className="min-w-0">
                <span className="block truncate font-medium">{row.target}</span>
                <span className="block text-muted-foreground">
                  {row.summary || row.tool} · {ago(row.created_at)}
                  {row.reverted ? " · zurückgesetzt" : ""}
                </span>
              </span>
              {!row.reverted ? (
                <button
                  type="button"
                  disabled={busy === row.id}
                  onClick={() => void revert(row.id)}
                  className="shrink-0 border border-border px-2 py-1 disabled:opacity-50"
                >
                  Zurück
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
