import { useState } from "react";
import { Bot, ExternalLink, ShieldCheck, Play, AlertTriangle } from "lucide-react";

const AGENT_URL = "https://ravesafe-autofix-agent.floot.app";

export function AdminAutoFixAgentTab() {
  const [loaded, setLoaded] = useState(false);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl glass p-4 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="rounded-xl bg-primary/15 p-2 text-primary"><Bot className="h-5 w-5" /></div>
            <div>
              <h2 className="text-base font-semibold">AutoFix Agent</h2>
              <p className="text-xs text-muted-foreground">Selbstständiger Prüf-, Risiko-, Fix-, Retest- und Audit-Workflow für RaveSafe.</p>
            </div>
          </div>
          <a href={AGENT_URL} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center gap-2 rounded-xl glass px-3 text-xs">
            <ExternalLink className="h-4 w-4" /> Agent separat öffnen
          </a>
        </div>
        <div className="grid gap-2 sm:grid-cols-4 text-[11px]">
          <div className="rounded-xl bg-background/50 p-3"><Play className="mb-1 h-4 w-4 text-primary" />Checks laden</div>
          <div className="rounded-xl bg-background/50 p-3"><ShieldCheck className="mb-1 h-4 w-4 text-primary" />Risiko bewerten</div>
          <div className="rounded-xl bg-background/50 p-3"><Bot className="mb-1 h-4 w-4 text-primary" />Fix + Retest</div>
          <div className="rounded-xl bg-background/50 p-3"><AlertTriangle className="mb-1 h-4 w-4 text-amber-500" />Production nur nach Freigabe</div>
        </div>
      </div>
      <div className="overflow-hidden rounded-2xl border border-border bg-background shadow-sm">
        {!loaded && <div className="flex min-h-[180px] items-center justify-center text-sm text-muted-foreground">AutoFix Agent wird geladen…</div>}
        <iframe title="RaveSafe AutoFix Agent" src={AGENT_URL} onLoad={() => setLoaded(true)} className="h-[760px] w-full border-0" loading="eager" referrerPolicy="strict-origin-when-cross-origin" />
      </div>
    </div>
  );
}
