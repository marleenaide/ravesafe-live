import { useEffect, useState } from "react";
import { adminGetActiveSessions } from "@/lib/adminContent.functions";
import { AdminHubRelabel } from "@/components/admin/AdminHubRelabel";
import { AdminGuideStrip } from "@/components/admin/AdminGuideStrip";

export function AdminLiveBadge({ onShowSessions }: { onShowSessions?: () => void }) {
  const [live, setLive] = useState<number | null>(null);
  const [users, setUsers] = useState<number>(0);

  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        const res = await adminGetActiveSessions();
        if (!alive || res.authRequired) return;
        setLive(res.liveVisitors.length);
        setUsers(res.authUsers.length);
      } catch {
        /* still */
      }
    }
    void load();
    const id = window.setInterval(() => void load(), 30_000);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, []);

  const online = (live ?? 0) > 0 || users > 0;

  return (
    <div className="flex w-full max-w-xl flex-col items-stretch gap-2 sm:items-end">
      <AdminHubRelabel />
      <AdminGuideStrip />
      <button
        type="button"
        onClick={onShowSessions}
        className="inline-flex min-h-10 items-center justify-center gap-2 border border-border px-3 py-2 text-xs transition-colors hover:border-primary/50"
        title="Gerade online anzeigen"
      >
        <span
          className={`h-2 w-2 rounded-full ${online ? "bg-green-500 animate-pulse" : "bg-muted-foreground/40"}`}
          aria-hidden="true"
        />
        {live === null ? (
          <span className="text-muted-foreground">Live-Status…</span>
        ) : (
          <span className="tabular-nums">
            {live} online · {users} eingeloggt
          </span>
        )}
      </button>
    </div>
  );
}
