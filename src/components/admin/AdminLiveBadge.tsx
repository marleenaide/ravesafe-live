import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { adminGetActiveSessions } from "@/lib/adminContent.functions";

/**
 * Kompakter Live-Status im Admin-Header: zeigt, ob gerade Besucher online
 * sind und wie viele Accounts eingeloggt sind. Aktualisiert sich alle 30s.
 */
export function AdminLiveBadge() {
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
    <Link
      to="/admin"
      className="inline-flex items-center gap-2 border border-border px-3 py-2 text-xs transition-colors hover:border-primary/50"
      title="Live-Sessions anzeigen"
      onClick={() => {
        try {
          localStorage.setItem("rs.admin.tab", "sessions");
        } catch {
          /* ignore */
        }
      }}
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
    </Link>
  );
}
