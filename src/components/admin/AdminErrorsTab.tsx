import { useEffect, useState } from "react";
import { AlertOctagon, RefreshCw, Check, Trash2, Tag } from "lucide-react";
import {
  adminListErrors,
  adminResolveError,
  adminClearResolvedErrors,
} from "@/lib/adminErrors.functions";

type Data = Awaited<ReturnType<typeof adminListErrors>>;

function relTime(iso: string): string {
  const diff = Math.max(0, Date.now() - new Date(iso).getTime());
  const m = Math.round(diff / 60000);
  if (m < 1) return "gerade eben";
  if (m < 60) return `vor ${m}min`;
  const h = Math.round(m / 60);
  if (h < 24) return `vor ${h}h`;
  return `vor ${Math.round(h / 24)}d`;
}

export function AdminErrorsTab() {
  const [data, setData] = useState<Data | null>(null);
  const [loading, setLoading] = useState(true);
  const [includeResolved, setIncludeResolved] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  async function load(resolved = includeResolved) {
    setLoading(true);
    setErr(null);
    try {
      const res = await adminListErrors({ data: { includeResolved: resolved } });
      setData(res);
      if (res.authRequired) setErr("Admin-Sitzung abgelaufen. Bitte neu einloggen.");
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Fehler beim Laden");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load(includeResolved);
    const id = window.setInterval(() => void load(includeResolved), 60_000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [includeResolved]);

  const groups = data?.groups ?? [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <p className="flex-1 text-xs text-muted-foreground">
          Laufzeitfehler und fehlgeschlagene Requests werden automatisch gesammelt — gruppiert nach
          Fehlerursache und markiert mit dem Release, in dem sie aufgetreten sind.
        </p>
        <label className="inline-flex items-center gap-1.5 text-xs">
          <input
            type="checkbox"
            checked={includeResolved}
            onChange={(e) => setIncludeResolved(e.target.checked)}
          />
          erledigte zeigen
        </label>
        <button
          onClick={() => void load()}
          className="inline-flex items-center gap-1.5 rounded-full glass px-3 py-1.5 text-xs"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> Aktualisieren
        </button>
        <button
          onClick={async () => {
            await adminClearResolvedErrors();
            void load();
          }}
          className="inline-flex items-center gap-1.5 rounded-full glass px-3 py-1.5 text-xs text-muted-foreground"
        >
          <Trash2 className="h-3.5 w-3.5" /> Erledigte löschen
        </button>
      </div>

      {err && (
        <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
          {err}
        </div>
      )}

      {data && data.releases.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
          <Tag className="h-3.5 w-3.5" /> Releases mit Meldungen:
          {data.releases.slice(0, 8).map((r) => (
            <span key={r} className="rounded-full bg-muted/40 px-2 py-0.5 font-mono">
              {r}
            </span>
          ))}
        </div>
      )}

      {!loading && groups.length === 0 && !err && (
        <div className="rounded-2xl glass p-6 text-sm text-muted-foreground">
          Keine offenen Fehler. 🎉
        </div>
      )}

      <div className="space-y-2">
        {groups.map((g) => (
          <div key={g.fingerprint} className="rounded-2xl glass p-4">
            <div className="flex items-start gap-3">
              <AlertOctagon
                className={`mt-0.5 h-4 w-4 shrink-0 ${g.level === "warning" ? "text-amber-400" : "text-destructive"}`}
              />
              <div className="min-w-0 flex-1">
                <button
                  onClick={() => setOpen(open === g.fingerprint ? null : g.fingerprint)}
                  className="block w-full text-left text-sm font-medium break-words"
                >
                  {g.message}
                </button>
                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                  <span className="rounded-full bg-muted/40 px-2 py-0.5">{g.kind}</span>
                  <span className="rounded-full bg-muted/40 px-2 py-0.5">{g.source}</span>
                  {g.statusCode && (
                    <span className="rounded-full bg-muted/40 px-2 py-0.5">
                      HTTP {g.statusCode}
                    </span>
                  )}
                  <span>{g.count}×</span>
                  <span>zuletzt {relTime(g.lastSeen)}</span>
                  {g.releases.map((r) => (
                    <span key={r} className="rounded-full bg-primary/15 px-2 py-0.5 font-mono">
                      {r}
                    </span>
                  ))}
                  {g.paths.map((p) => (
                    <span key={p} className="rounded-full bg-muted/30 px-2 py-0.5">
                      {p}
                    </span>
                  ))}
                </div>
                {open === g.fingerprint && g.stack && (
                  <pre className="mt-2 max-h-56 overflow-auto rounded-lg bg-muted/30 p-2 text-[10px] whitespace-pre-wrap">
                    {g.stack}
                  </pre>
                )}
              </div>
              {!g.resolved && (
                <button
                  onClick={async () => {
                    await adminResolveError({ data: { fingerprint: g.fingerprint } });
                    void load();
                  }}
                  title="Als erledigt markieren"
                  className="inline-flex items-center gap-1 rounded-full bg-muted/40 px-2.5 py-1 text-[11px] hover:bg-muted/60"
                >
                  <Check className="h-3.5 w-3.5" /> erledigt
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
