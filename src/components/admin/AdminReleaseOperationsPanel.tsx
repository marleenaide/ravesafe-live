import { useEffect, useState } from "react";
import { Activity, AlertTriangle, GitCommit, RefreshCw, RotateCcw } from "lucide-react";
import {
  adminGetReleaseOperationsSnapshot,
  type AdminReleaseOperationsSnapshot,
} from "@/lib/adminRelease.functions";

const nf = (value: number) => value.toLocaleString("de-DE");

export function AdminReleaseOperationsPanel() {
  const [data, setData] = useState<AdminReleaseOperationsSnapshot | null>(null);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      setData(await adminGetReleaseOperationsSnapshot());
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  return (
    <section className="space-y-3 border border-border p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-primary" />
            <h3 className="text-sm font-semibold">Operations & Release</h3>
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Deployment-Historie, Runtime-Signale und explizite Rollback-Kandidaten. Read-only.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="inline-flex min-h-9 items-center gap-1.5 border border-border px-2.5 text-[11px] disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Aktualisieren
        </button>
      </div>

      {!data ? (
        <p className="text-xs text-muted-foreground">Lade Operations-Daten …</p>
      ) : !data.telemetryConfigured ? (
        <div className="flex items-start gap-2 border border-amber-500/30 bg-amber-500/5 p-3 text-xs">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <div>
            <p className="font-semibold">Vercel-Telemetrie noch nicht serverseitig verbunden</p>
            <p className="mt-1 text-muted-foreground">{data.note}</p>
          </div>
        </div>
      ) : (
        <>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <Metric label="Deployments" value={nf(data.deployments.length)} />
            <Metric label="Rollback-Punkte" value={nf(data.rollbackCandidates.length)} />
            <Metric label="Runtime-Fehler" value={data.runtime ? nf(data.runtime.errors) : "—"} />
            <Metric
              label="AI Tokens · Logfenster"
              value={data.runtime ? nf(data.runtime.totalTokens) : "—"}
            />
          </div>

          {data.runtime ? (
            <>
              <div className="grid gap-2 sm:grid-cols-3">
                <Metric label="AI Antworten" value={nf(data.runtime.aiCompletions)} />
                <Metric label="AI Provider-Fehler" value={nf(data.runtime.aiFailures)} />
                <Metric
                  label="Ø AI-Latenz"
                  value={
                    data.runtime.avgAiLatencyMs == null
                      ? "—"
                      : `${nf(data.runtime.avgAiLatencyMs)} ms`
                  }
                />
              </div>
              <div className="border border-border/70 p-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-[10px] uppercase tracking-[0.08em] text-muted-foreground">
                      Marleen 2.0 · Logfenster
                    </div>
                    <div className="mt-1 text-xs text-muted-foreground">
                      Situationsrouting und Retrieval-Metadaten, ohne Chat-Inhalte.
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 text-[11px]">
                    <span className="border border-border px-2 py-1">
                      Kontexte {nf(data.runtime.marleenContexts)}
                    </span>
                    <span className="border border-red-500/30 px-2 py-1 text-red-300">
                      Akut {nf(data.runtime.marleenEmergencies)}
                    </span>
                    <span className="border border-border px-2 py-1">
                      RAG kuratiert {nf(data.runtime.ragCuratedHits)}
                    </span>
                    <span className="border border-border px-2 py-1">
                      Anekdotisch {nf(data.runtime.ragAnecdotalHits)}
                    </span>
                  </div>
                </div>
                {Object.keys(data.runtime.marleenSituations).length > 0 ? (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {Object.entries(data.runtime.marleenSituations)
                      .sort((a, b) => b[1] - a[1])
                      .map(([name, count]) => (
                        <span
                          key={name}
                          className="border border-border/70 bg-muted/10 px-2 py-1 text-[10px] text-muted-foreground"
                        >
                          {name}: {nf(count)}
                        </span>
                      ))}
                  </div>
                ) : null}
              </div>
            </>
          ) : null}

          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <GitCommit className="h-4 w-4 text-primary" />
              <h4 className="text-xs font-semibold">Production-Historie</h4>
            </div>
            {data.deployments.length === 0 ? (
              <p className="text-xs text-muted-foreground">Keine Deployment-Daten verfügbar.</p>
            ) : (
              <div className="divide-y divide-border border border-border">
                {data.deployments.slice(0, 6).map((item) => (
                  <div key={item.id} className="p-2.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-[11px]">
                        {item.commit ?? "ohne Commit"} · {item.branch ?? "—"}
                      </span>
                      <span className={item.current ? "text-primary" : "text-muted-foreground"}>
                        {item.current ? "aktuell" : item.state}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {item.createdAt
                        ? new Date(item.createdAt).toLocaleString("de-DE", {
                            dateStyle: "short",
                            timeStyle: "short",
                          })
                        : "Zeit unbekannt"}
                      {item.message ? ` · ${item.message}` : ""}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-start gap-2 border border-border bg-muted/10 p-3 text-[11px]">
            <RotateCcw className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
            <p className="text-muted-foreground">
              {data.note} Die Liste dient als nachvollziehbarer Code-Rollback-Punkt; automatisches
              Zurückschalten bleibt absichtlich gesperrt.
            </p>
          </div>
        </>
      )}
    </section>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="border border-border/70 p-2.5">
      <div className="text-[10px] uppercase tracking-[0.08em] text-muted-foreground">{label}</div>
      <div className="mt-1 text-base font-semibold tabular-nums">{value}</div>
    </div>
  );
}
