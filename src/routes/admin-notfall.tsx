import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { KeyRound, Mail, ShieldAlert } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { ADMIN_MAGIC_EMAIL } from "@/lib/adminMagic.functions";

export const Route = createFileRoute("/admin-notfall")({
  component: AdminEmergencyPage,
  head: () => ({
    meta: [
      { title: "Notfall-Zugang — Admin" },
      {
        name: "description",
        content: "Geschützter Notfall-Zugang zum RaveSafe Admin-Bereich per Einmal-Link.",
      },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
});

function AdminEmergencyPage() {
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function send() {
    setBusy(true);
    setErr(null);
    try {
      const redirect =
        typeof window !== "undefined" ? `${window.location.origin}/admin` : undefined;
      const { error } = await supabase.auth.signInWithOtp({
        email: ADMIN_MAGIC_EMAIL,
        options: { emailRedirectTo: redirect },
      });
      if (error) throw new Error(error.message);
      setSent(true);
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Senden fehlgeschlagen");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-md space-y-6 px-4 py-16">
      <header className="space-y-2">
        <div className="flex items-center gap-2 text-primary">
          <ShieldAlert className="h-5 w-5" aria-hidden="true" />
          <span className="text-[0.7rem] font-semibold uppercase tracking-[0.2em]">
            Notfall-Zugang
          </span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight">Admin ohne Schlüssel öffnen</h1>
        <p className="text-sm text-muted-foreground">
          Falls der Admin-Schlüssel nicht verfügbar ist: Wir senden einen einmaligen, geschützten
          Anmelde-Link ausschließlich an{" "}
          <strong className="text-foreground">{ADMIN_MAGIC_EMAIL}</strong>. Nur diese Adresse erhält
          Admin-Rechte.
        </p>
      </header>

      <div className="space-y-3 border border-border bg-card p-5">
        {sent && (
          <p className="text-xs text-primary" role="status">
            Link gesendet — bitte Postfach prüfen (auch Spam). Der Link ist nur kurz gültig.
          </p>
        )}
        {err && (
          <p className="text-xs text-destructive" role="alert">
            {err}
          </p>
        )}
        <button
          type="button"
          onClick={() => void send()}
          disabled={busy}
          className="w-full inline-flex items-center justify-center gap-2 border border-primary bg-primary py-3 text-sm font-semibold text-primary-foreground disabled:opacity-50 min-h-11"
        >
          <Mail className="h-4 w-4" aria-hidden="true" /> {busy ? "Sende…" : "Notfall-Link senden"}
        </button>
        <Link
          to="/admin"
          className="w-full inline-flex items-center justify-center gap-2 border border-border py-2.5 text-xs text-muted-foreground hover:text-foreground"
        >
          <KeyRound className="h-3.5 w-3.5" aria-hidden="true" /> Normaler Admin-Login
        </Link>
      </div>

      <p className="text-center text-[0.7rem] text-muted-foreground">
        Jeder Zugriff wird protokolliert · Schlüssel bleiben ausschließlich serverseitig.
      </p>
    </div>
  );
}
