import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, KeyRound, Loader2 } from "lucide-react";
import { adminGetKeyOverview } from "@/lib/adminKeys.functions";
import { AdminAiKeyCard } from "@/components/admin/AdminAiKeyCard";
import { AdminGithubTokenCard } from "@/components/admin/AdminGithubTokenCard";
import { AdminPasskeyCard } from "@/components/admin/AdminPasskeyCard";
import { AdminRecoveryCard } from "@/components/admin/AdminRecoveryCard";
import { AdminPasscodeCard } from "@/components/admin/AdminPasscodeCard";
import { AdminDeviceLinksCard } from "@/components/admin/AdminDeviceLinksCard";
import { AdminGroqKeyCard } from "@/components/admin/AdminGroqKeyCard";
import { AdminStepUpCard } from "@/components/admin/AdminStepUpCard";

type Row = {
  name: string;
  label: string;
  purpose: string;
  required: boolean;
  status?: "required" | "optional" | "not_needed";
  set: boolean;
  last4: string;
  source?: "env" | "admin" | "";
};

export function AdminKeysTab() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showTech, setShowTech] = useState(false);

  useEffect(() => {
    adminGetKeyOverview()
      .then((r) => setRows(r.keys as Row[]))
      .catch(() => setError("Übersicht konnte nicht geladen werden."))
      .finally(() => setLoading(false));
  }, []);

  const missing = rows.filter((r) => r.required && !r.set);

  return (
    <div className="space-y-4">
      <div className="border border-border bg-muted/10 p-3 space-y-1">
        <p className="text-sm font-semibold">Zugang</p>
        <p className="text-xs text-muted-foreground">
          Oben: wer ins Admin darf. Unten: Technik-Schlüssel — nur anfassen, wenn etwas rot ist.
        </p>
      </div>

      <AdminStepUpCard />
      <AdminDeviceLinksCard />
      <AdminPasscodeCard />
      <AdminPasskeyCard />
      <AdminRecoveryCard />

      <section className="border border-border p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <KeyRound className="text-muted-foreground" size={18} />
            <div>
              <h3 className="text-sm font-semibold">Technik-Schlüssel</h3>
              <p className="text-xs text-muted-foreground">
                Liegen nur auf dem Server. Hier siehst du, ob sie gesetzt sind — nicht den Inhalt.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowTech((v) => !v)}
            className="text-xs text-muted-foreground hover:text-foreground"
          >
            {showTech ? "zuklappen" : "Details"}
          </button>
        </div>

        {loading && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Lade Status…
          </p>
        )}
        {error && <p className="text-sm text-destructive">{error}</p>}

        {!loading && !error && (
          <>
            {missing.length > 0 && (
              <p className="flex items-start gap-2 border border-destructive/40 p-3 text-sm text-destructive">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  Pflicht fehlt: {missing.map((m) => m.label).join(", ")}. Chat oder Admin-KI kann
                  dann ausfallen.
                </span>
              </p>
            )}
            {showTech && (
              <ul className="divide-y divide-border border border-border">
                {rows.map((r) => (
                  <li key={r.name} className="flex flex-wrap items-center gap-2 p-3 text-sm">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{r.label}</p>
                      <p className="text-xs text-muted-foreground">{r.purpose}</p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1.5 border px-2 py-1 text-xs ${
                        r.status === "not_needed"
                          ? "border-border text-muted-foreground"
                          : r.set
                            ? "border-emerald-500/40 text-emerald-400"
                            : r.required
                              ? "border-destructive/40 text-destructive"
                              : "border-border text-muted-foreground"
                      }`}
                    >
                      {r.set || r.status === "not_needed" ? (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      ) : (
                        <AlertTriangle className="h-3.5 w-3.5" />
                      )}
                      {r.status === "not_needed"
                        ? "nicht nötig"
                        : r.set
                          ? `ok${r.last4 ? ` · …${r.last4}` : ""}`
                          : r.required
                            ? "fehlt"
                            : "optional"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </section>

      <p className="text-[11px] text-amber-400">
        GitHub-Token ändert Code. Nur setzen, wenn Ops wirklich ins Repo schreiben soll.
      </p>
      <AdminGithubTokenCard />
      <AdminGroqKeyCard />
      <AdminAiKeyCard />
    </div>
  );
}
