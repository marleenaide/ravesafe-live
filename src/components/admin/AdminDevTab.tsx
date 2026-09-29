import { useEffect, useState } from "react";
import {
  Github,
  Download,
  Smartphone,
  Copy,
  Check,
  Code2,
  Upload,
  FileJson,
  Loader2,
} from "lucide-react";
import {
  adminGetStats,
  adminExportSnapshot,
  adminPrepareSnapshot,
  adminImportSnapshot,
} from "@/lib/adminContent.functions";
import { toast } from "sonner";

const GITHUB_REPO =
  (import.meta.env.VITE_GITHUB_REPO as string | undefined)?.trim() || "marleenaide/ravesafe-live";
const GITHUB_URL = `https://github.com/${GITHUB_REPO}`;
type SnapshotPlan = {
  id: string;
  mode: "merge" | "replace";
  expiresInSeconds: number;
  diff: Array<{
    table: string;
    added: number;
    updated: number;
    removed: number;
    totalChanges: number;
    truncated: boolean;
    changes: Array<{
      key: string;
      before: Record<string, unknown> | null;
      after: Record<string, unknown> | null;
    }>;
  }>;
};

const SUPABASE_PROJECT_ID =
  (import.meta.env.VITE_SUPABASE_PROJECT_ID as string | undefined)?.trim() || "(nicht gesetzt)";

export function AdminDevTab() {
  const [installs, setInstalls] = useState<{
    installed: number;
    promptShown: number;
    standaloneOpens: number;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState<string | null>(null);
  const [snapBusy, setSnapBusy] = useState<"export" | "import" | null>(null);
  const [importMode, setImportMode] = useState<"merge" | "replace">("merge");
  const [importPlan, setImportPlan] = useState<SnapshotPlan | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const res = await adminGetStats({ data: { days: 90 } });
        const find = (k: string) => res.topEvents?.find((e) => e.key === k)?.count ?? 0;
        setInstalls({
          installed: find("pwa_installed"),
          promptShown: find("pwa_install_prompt_shown"),
          standaloneOpens: find("pwa_standalone_open"),
        });
      } catch {
        setInstalls({ installed: 0, promptShown: 0, standaloneOpens: 0 });
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  function copy(text: string, key: string) {
    void navigator.clipboard.writeText(text);
    setCopied(key);
    setTimeout(() => setCopied(null), 1500);
  }

  async function handleExportSnapshot() {
    setSnapBusy("export");
    try {
      const res = await adminExportSnapshot();
      if (!res.ok) {
        toast.error("Nicht angemeldet — bitte Admin-Schlüssel erneut eingeben.");
        return;
      }
      const blob = new Blob([JSON.stringify(res, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `ravesafe-content-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      const totals = Object.values(res.tables).reduce((s, r) => s + r.length, 0);
      toast.success(`Snapshot heruntergeladen (${totals} Einträge).`);
    } catch (e) {
      toast.error(`Export fehlgeschlagen: ${(e as Error).message}`);
    } finally {
      setSnapBusy(null);
    }
  }

  async function handleImportSnapshot(file: File) {
    setSnapBusy("import");
    setImportPlan(null);
    try {
      if (file.size > 5_000_000) throw new Error("Datei ist größer als 5 MB.");
      const text = await file.text();
      const parsed = JSON.parse(text);
      const plan = await adminPrepareSnapshot({
        data: {
          ...parsed,
          mode: importMode,
        },
      });
      setImportPlan(plan as SnapshotPlan);
      toast.success("Dry Run fertig. Bitte Änderungen prüfen und erst danach freigeben.");
    } catch (e) {
      toast.error(`Import-Vorschau fehlgeschlagen: ${(e as Error).message}`);
    } finally {
      setSnapBusy(null);
    }
  }

  async function applyImportPlan() {
    if (!importPlan) return;
    if (
      !window.confirm(
        "Die angezeigten Änderungen jetzt atomar anwenden? Bei einem Fehler wird alles zurückgerollt.",
      )
    ) {
      return;
    }
    setSnapBusy("import");
    try {
      const res = await adminImportSnapshot({
        data: { id: importPlan.id, confirmation: "IMPORT" },
      });
      const total = Object.values(res.counts).reduce((sum, count) => sum + count, 0);
      setImportPlan(null);
      toast.success(`Snapshot atomar angewendet und geprüft (${total} Einträge).`);
    } catch (e) {
      toast.error(`Import nicht angewendet: ${(e as Error).message}`);
    } finally {
      setSnapBusy(null);
    }
  }

  return (
    <div className="space-y-5">
      {/* Quellcode auf GitHub */}
      <section className="rounded-2xl glass p-5 space-y-3 border border-primary/30">
        <div className="flex items-center gap-2">
          <Github className="h-5 w-5 text-primary" />
          <h2 className="text-lg font-semibold">Quellcode (GitHub)</h2>
        </div>
        <p className="text-sm text-muted-foreground">
          Der vollständige TypeScript-Quellcode liegt im GitHub-Repository. Jeder Push auf{" "}
          <code className="rounded bg-background/60 px-1 py-0.5 font-mono text-[11px]">main</code>{" "}
          wird automatisch über Vercel deployt.
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="flex flex-col gap-1 rounded-xl bg-aurora animate-aurora p-4 text-primary-foreground glow"
          >
            <span className="flex items-center gap-2 text-sm font-semibold">
              <Github className="h-4 w-4" />
              Repository öffnen
            </span>
            <span className="text-[11px] opacity-90">{GITHUB_REPO}</span>
          </a>
          <a
            href={`${GITHUB_URL}/archive/refs/heads/main.zip`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex flex-col gap-1 rounded-xl glass p-4 border border-foreground/10"
          >
            <span className="flex items-center gap-2 text-sm font-semibold">
              <Download className="h-4 w-4" />
              Code als ZIP herunterladen
            </span>
            <span className="text-[11px] text-muted-foreground">
              Aktueller Stand von <code>main</code> (bei privatem Repo GitHub-Login nötig).
            </span>
          </a>
        </div>
        <p className="text-[11px] text-muted-foreground">
          Hinweis: Aus Sicherheitsgründen kann die laufende Web-App den Quellcode nicht selbst
          ausliefern — sie kennt nur ihren kompilierten Build.
        </p>
      </section>

      {/* Inhalts-Snapshot (Backup / Restore) */}
      <section className="rounded-2xl glass p-5 space-y-3 border border-primary/20">
        <div className="flex items-center gap-2">
          <FileJson className="h-5 w-5 text-primary" />
          <h2 className="text-lg font-semibold">Inhalts-Snapshot (Backup)</h2>
        </div>
        <p className="text-sm text-muted-foreground">
          Lädt alle Admin-Inhalte (Feature-Flags, UI-Texte, Info-Texte, Substanz-Overrides,
          Beiträge) als eine JSON-Datei runter — perfekt als Backup oder zum manuellen Hinzufügen
          ins Git-Repo. Wiederherstellung per Upload.
        </p>

        <div className="grid gap-2 sm:grid-cols-2">
          <button
            onClick={() => void handleExportSnapshot()}
            disabled={snapBusy !== null}
            className="flex flex-col items-start gap-1 rounded-xl bg-aurora animate-aurora p-4 text-primary-foreground glow disabled:opacity-50"
          >
            <span className="flex items-center gap-2 text-sm font-semibold">
              {snapBusy === "export" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              Snapshot herunterladen
            </span>
            <span className="text-[11px] opacity-90 text-left">
              Datei: <code>ravesafe-content-YYYY-MM-DD.json</code>
            </span>
          </button>

          <label
            className={`flex flex-col items-start gap-1 rounded-xl glass p-4 border border-foreground/10 cursor-pointer ${snapBusy ? "opacity-50 pointer-events-none" : ""}`}
          >
            <span className="flex items-center gap-2 text-sm font-semibold">
              {snapBusy === "import" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Upload className="h-4 w-4" />
              )}
              Snapshot einspielen
            </span>
            <span className="text-[11px] text-muted-foreground text-left">
              JSON-Datei auswählen — vorhandene Einträge werden{" "}
              {importMode === "replace" ? "ersetzt" : "aktualisiert"}.
            </span>
            <input
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) void handleImportSnapshot(f);
              }}
            />
          </label>
        </div>

        {importPlan && (
          <div className="rounded-xl border border-primary/30 bg-background/40 p-4 space-y-3">
            <div>
              <p className="text-sm font-semibold">Dry Run · {importPlan.mode}</p>
              <p className="text-xs text-muted-foreground">
                Backup erstellt. Der Plan ist 15 Minuten gültig. Noch wurde kein Inhalt verändert.
              </p>
            </div>
            <div className="space-y-2">
              {importPlan.diff.map((item) => (
                <details key={item.table} className="rounded-lg border border-border/60 p-2">
                  <summary className="cursor-pointer text-xs font-medium">
                    {item.table}: {item.added} neu · {item.updated} geändert · {item.removed}{" "}
                    entfernt
                  </summary>
                  <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap text-[10px] text-muted-foreground">
                    {JSON.stringify(item.changes, null, 2)}
                  </pre>
                  {item.truncated && (
                    <p className="mt-1 text-[10px] text-muted-foreground">
                      Vorschau auf 200 Änderungen begrenzt; Gesamtzahl: {item.totalChanges}.
                    </p>
                  )}
                </details>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={snapBusy !== null}
                onClick={() => void applyImportPlan()}
                className="rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-50"
              >
                Geprüften Import freigeben
              </button>
              <button
                type="button"
                disabled={snapBusy !== null}
                onClick={() => setImportPlan(null)}
                className="rounded-lg border border-border px-3 py-2 text-xs"
              >
                Verwerfen
              </button>
            </div>
          </div>
        )}

        <div className="flex items-center gap-3 text-xs">
          <span className="text-muted-foreground">Import-Modus:</span>
          <label className="inline-flex items-center gap-1.5">
            <input
              type="radio"
              checked={importMode === "merge"}
              onChange={() => setImportMode("merge")}
            />
            <span>Merge (sicher)</span>
          </label>
          <label className="inline-flex items-center gap-1.5">
            <input
              type="radio"
              checked={importMode === "replace"}
              onChange={() => setImportMode("replace")}
            />
            <span className="text-destructive">Replace (alles ersetzen)</span>
          </label>
        </div>
      </section>

      {/* PWA-Installationen */}

      <section className="rounded-2xl glass p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Smartphone className="h-5 w-5 text-secondary" />
          <h2 className="text-lg font-semibold">App-Installationen (Home-Bildschirm)</h2>
        </div>
        <p className="text-xs text-muted-foreground">
          Zählt, wie oft die App tatsächlich als PWA installiert oder im Standalone-Modus geöffnet
          wurde (letzte 90 Tage).
        </p>
        {loading ? (
          <p className="text-sm text-muted-foreground">Lade…</p>
        ) : (
          <div className="grid grid-cols-3 gap-2 text-center">
            <Stat label="Installiert" value={installs?.installed ?? 0} highlight />
            <Stat label="Prompt gezeigt" value={installs?.promptShown ?? 0} />
            <Stat label="App-Starts" value={installs?.standaloneOpens ?? 0} />
          </div>
        )}
        <p className="text-[11px] text-muted-foreground">
          Hinweis: iOS Safari liefert kein „appinstalled"-Event. Dort wird jeder erste Start im
          Home-Bildschirm-Modus als „App-Start" gezählt.
        </p>
      </section>

      {/* Code im Browser bearbeiten */}
      <section className="rounded-2xl glass p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Code2 className="h-5 w-5 text-secondary" />
          <h2 className="text-lg font-semibold">Code direkt im Browser bearbeiten</h2>
        </div>
        <p className="text-sm text-muted-foreground">
          Sobald dein Repo bei GitHub liegt, kannst du jede Datei direkt online editieren — kein
          Editor-Setup nötig. Drücke einfach{" "}
          <kbd className="px-1.5 py-0.5 rounded bg-muted text-[11px]">.</kbd> (Punkt-Taste) auf der
          GitHub-Seite deines Repos und du landest in einem vollwertigen VS-Code im Browser.
          Änderungen committen → Vercel baut und deployt automatisch.
        </p>
      </section>

      {/* Projekt-Infos */}
      <section className="rounded-2xl glass p-5 space-y-3">
        <h2 className="text-lg font-semibold">Projekt-Daten</h2>
        <p className="text-xs text-muted-foreground">
          Wichtige IDs für Support, externe Tools oder Webhooks.
        </p>
        <ul className="space-y-1.5 text-xs">
          <CopyRow
            label="Supabase-Projekt"
            value={SUPABASE_PROJECT_ID}
            copied={copied === "pid"}
            onCopy={() => copy(SUPABASE_PROJECT_ID, "pid")}
          />
          <CopyRow
            label="GitHub-Repo"
            value={GITHUB_URL}
            copied={copied === "repo"}
            onCopy={() => copy(GITHUB_URL, "repo")}
          />
          <CopyRow
            label="Live-URL"
            value="https://ravesafe.app"
            copied={copied === "live"}
            onCopy={() => copy("https://ravesafe.app", "live")}
          />
          <CopyRow
            label="Feedback-Mail"
            value="Ravesafe.live@gmail.com"
            copied={copied === "mail"}
            onCopy={() => copy("Ravesafe.live@gmail.com", "mail")}
          />
        </ul>
      </section>
    </div>
  );
}

function Stat({ label, value, highlight }: { label: string; value: number; highlight?: boolean }) {
  return (
    <div
      className={`rounded-xl p-3 ${
        highlight ? "bg-secondary/15 border border-secondary/30" : "bg-muted/30"
      }`}
    >
      <div
        className={`text-2xl font-bold tabular-nums ${
          highlight ? "text-secondary" : "text-foreground"
        }`}
      >
        {value}
      </div>
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground mt-0.5">
        {label}
      </div>
    </div>
  );
}

function CopyRow({
  label,
  value,
  onCopy,
  copied,
}: {
  label: string;
  value: string;
  onCopy: () => void;
  copied: boolean;
}) {
  return (
    <li className="flex items-center justify-between gap-2 rounded-lg bg-muted/20 px-3 py-2">
      <div className="min-w-0 flex-1">
        <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
        <div className="font-mono truncate">{value}</div>
      </div>
      <button
        onClick={onCopy}
        className="shrink-0 rounded-full p-2 hover:bg-muted/40"
        aria-label="Kopieren"
      >
        {copied ? (
          <Check className="h-3.5 w-3.5 text-secondary" />
        ) : (
          <Copy className="h-3.5 w-3.5" />
        )}
      </button>
    </li>
  );
}
