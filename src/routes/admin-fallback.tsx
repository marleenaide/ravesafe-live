import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { LifeBuoy, ShieldAlert } from "lucide-react";
import { adminEmergencyLogin, adminEmergencyStatus } from "@/lib/adminEmergency.functions";
import { logAdminAudit } from "@/lib/adminAudit";

/**
 * Notfallzugang zum Admin-Bereich ("Fallbeil").
 * Funktioniert unabhängig von Supabase — siehe src/lib/adminEmergency.functions.ts.
 */
export const Route = createFileRoute("/admin-fallback")({
  component: AdminFallbackPage,
  head: () => ({
    meta: [
      { title: "Admin-Notfallzugang — Rave Safe, have Fun" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
});

function AdminFallbackPage() {
  const router = useRouter();
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    adminEmergencyStatus()
      .then((r) => setEnabled(r.enabled))
      .catch(() => setEnabled(false));
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || code.trim().length < 6) return;
    setBusy(true);
    setErr(null);
    try {
      await adminEmergencyLogin({ data: { code: code.trim() } });
      logAdminAudit("login_success", "Notfallzugang");
      await router.navigate({ to: "/admin" });
    } catch (e2) {
      logAdminAudit("login_failure", "Notfallzugang");
      setErr(e2 instanceof Error ? e2.message : "Notfallcode ungültig.");
      setCode("");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-[80dvh] max-w-sm flex-col justify-center gap-6 px-6 py-12">
      <div className="flex flex-col items-center gap-2 text-center">
        <span className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-destructive/40">
          <LifeBuoy className="h-5 w-5 text-destructive" />
        </span>
        <h1 className="text-lg font-semibold tracking-tight">Notfallzugang</h1>
        <p className="text-xs text-muted-foreground">
          Nur nutzen, wenn der reguläre Admin-Login oder das Backend nicht erreichbar ist.
        </p>
      </div>

      {enabled === false ? (
        <div className="space-y-3 rounded-lg border border-border/70 p-4 text-sm text-muted-foreground">
          <p>
            Der Notfallzugang ist derzeit <strong>deaktiviert</strong>. Er wird aktiv, sobald
            serverseitig ein Notfallcode-Hash hinterlegt ist.
          </p>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-3">
          <label htmlFor="emergency-code" className="block text-sm">
            Notfallcode
          </label>
          <input
            id="emergency-code"
            type="password"
            inputMode="text"
            autoComplete="one-time-code"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            disabled={busy || enabled === null}
            className="w-full rounded-md border border-border bg-background px-3 py-3 text-base tracking-widest outline-none focus:border-primary"
            placeholder="••••••••"
          />
          {err && <p className="text-sm text-destructive">{err}</p>}
          <button
            type="submit"
            disabled={busy || code.trim().length < 6}
            className="min-h-11 w-full rounded-md border border-destructive/50 px-4 text-sm font-medium text-destructive disabled:opacity-40"
          >
            {busy ? "Prüfe…" : "Notfallzugang öffnen"}
          </button>
        </form>
      )}

      <div className="flex items-start gap-2 rounded-lg border border-border/60 p-3 text-xs text-muted-foreground">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <p>
          Jeder Versuch wird technisch protokolliert (ohne Personenbezug). Code regelmäßig wechseln
          und offline sicher verwahren.
        </p>
      </div>

      <Link to="/admin" className="text-center text-xs text-muted-foreground underline">
        Zurück zum regulären Admin-Login
      </Link>
    </div>
  );
}
