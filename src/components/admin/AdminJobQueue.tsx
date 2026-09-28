import { useEffect, useState } from "react";
import { copilotHistory, type LogRow } from "@/lib/adminCopilot.functions";

function statusOf(row: LogRow): "live" | "zurück" {
  return row.reverted ? "zurück" : "live";
}

export function AdminJobQueue() {
  const [rows, setRows] = useState<LogRow[]>([]);

  useEffect(() => {
    void copilotHistory({ data: { limit: 5 } })
      .then((list) => setRows(list ?? []))
      .catch(() => setRows([]));
  }, []);

  if (rows.length === 0) return null;

  return (
    <div className="border border-border p-3 space-y-2 text-xs">
      <p className="font-semibold text-foreground">Letzte Aufträge</p>
      <p className="text-muted-foreground">
        Ein Auftrag nach dem anderen. Freigabe in Interne KI. Preview: ravesafe-live.vercel.app —
        nie direkt Production testen.
      </p>
      <ul className="space-y-1.5">
        {rows.map((row) => (
          <li key={row.id} className="flex flex-wrap items-center gap-2">
            <span
              className={`px-1.5 py-0.5 text-[10px] uppercase ${
                statusOf(row) === "live"
                  ? "bg-secondary/20 text-secondary"
                  : "bg-muted/40 text-muted-foreground"
              }`}
            >
              {statusOf(row)}
            </span>
            <span className="min-w-0 truncate">{row.summary || row.target}</span>
            {row.risk ? <span className="text-muted-foreground">{row.risk}</span> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
