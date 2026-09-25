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
import { AdminOpenAiKeyCard } from "@/components/admin/AdminOpenAiKeyCard";

type Row = {
  name: string;
  label: string;
  purpose: string;
  required: boolean;
  set: boolean;
  last4: string;
};

export function AdminKeysTab() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    adminGetKeyOverview()
      .then((r) => setRows(r.keys as Row[]))
      .catch(() => setError("Übersicht konnte nicht geladen werden."))
      .finally(() => setLoading(false));
  }, []);

  const missing = rows.filter((r) => r.required && !r.set);

  return (
    <div className="space-y-5">
      <AdminDeviceLinksCard />
      <AdminPasscodeCard />

      <AdminPasskeyCard />
      <AdminRecoveryCard />
      <section className="space-y-3 border border-border p-5">
        <div className="flex items-center gap-2">
          <KeyRound className="text-muted-foreground" size={20} />
          <h3 className="text-lg font-medium">Keys &amp; Zugänge</h3>
        </div>
        <p className="text-sm text-muted-foreground">
          Alle Schlüssel liegen ausschliesslich serverseitig in Environment Variables. Sie werden
          nie im Browser, LocalStorage oder in der Datenbank gespeichert und hier nur als Status
          angezeigt.
        </p>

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
                  Fehlende Pflicht-Keys: {missing.map((m) => m.label).join(", ")}. Ohne sie sind
                  Teile des Admin- oder KI-Bereichs nicht nutzbar.
                </span>
              </p>
            )}
            <ul className="divide-y divide-border border border-border">
              {rows.map((r) => (
                <li key={r.name} className="flex flex-wrap items-center gap-2 p-3 text-sm">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">
                      {r.label}{" "}
                      {r.required && (
                        <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                          Pflicht
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-muted-foreground">{r.purpose}</p>
                    <code className="text-[11px] text-muted-foreground">{r.name}</code>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 border px-2 py-1 text-xs ${
                      r.set
                        ? "border-emerald-500/40 text-emerald-400"
                        : r.required
                          ? "border-destructive/40 text-destructive"
                          : "border-border text-muted-foreground"
                    }`}
                  >
                    {r.set ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : (
                      <AlertTriangle className="h-3.5 w-3.5" />
                    )}
                    {r.set ? `gesetzt · …${r.last4}` : "nicht gesetzt"}
                  </span>
                </li>
              ))}
            </ul>
            <p className="text-xs text-muted-foreground">
              Ändern oder Nachtragen von Werten passiert im Secret-Store des Hostings — aus
              Sicherheitsgründen nicht über diese Oberfläche.
            </p>
          </>
        )}
      </section>

      <AdminGithubTokenCard />

      <AdminGroqKeyCard />
      <AdminOpenAiKeyCard />

      <AdminAiKeyCard />
    </div>
  );
}
