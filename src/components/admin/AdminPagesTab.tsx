import { useEffect, useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  Save,
  RefreshCw,
  Power,
  FileText,
  ExternalLink,
  Search,
} from "lucide-react";
import {
  adminListFeatureFlags,
  adminToggleFeatureFlag,
  adminListTexts,
  adminUpsertText,
  adminDeleteText,
} from "@/lib/adminContent.functions";
import { getSeenKeys, refreshI18n } from "@/lib/i18n";
import { refreshFeatureFlags } from "@/lib/featureFlags";

type Flag = {
  key: string;
  page: string;
  label: string;
  description: string | null;
  enabled: boolean;
  updated_at: string;
};
type TextRow = {
  key: string;
  value: string;
  description: string | null;
  category: string | null;
  updated_at: string;
};

function pageHref(page: string) {
  if (!page || page === "index" || page === "home") return "/";
  return `/${page}`;
}

function humanLabel(key: string, description: string | null) {
  if (description && description.trim().length > 2) return description.trim();
  const last = key.split(".").pop() ?? key;
  return last.replace(/[-_]/g, " ");
}

export function AdminPagesTab() {
  const [flags, setFlags] = useState<Flag[]>([]);
  const [texts, setTexts] = useState<TextRow[]>([]);
  const [seen, setSeen] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [openPage, setOpenPage] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [previewTick, setPreviewTick] = useState(0);

  async function load() {
    setLoading(true);
    try {
      const [f, t] = await Promise.all([adminListFeatureFlags(), adminListTexts()]);
      setFlags(f as Flag[]);
      setTexts(t as TextRow[]);
      setSeen(getSeenKeys());
      setErr(null);
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Fehler");
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    void load();
  }, []);

  async function toggle(flag: Flag) {
    const next = !flag.enabled;
    if (
      flag.enabled &&
      !confirm(
        `„${flag.label}“ für alle Besucher sperren? Die Seite ist dann nicht mehr erreichbar.`,
      )
    ) {
      return;
    }
    try {
      await adminToggleFeatureFlag({ data: { key: flag.key, enabled: next } });
      setFlags((arr) => arr.map((f) => (f.key === flag.key ? { ...f, enabled: next } : f)));
      void refreshFeatureFlags();
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : "Fehler");
    }
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return flags;
    return flags.filter((f) =>
      `${f.label} ${f.page} ${f.description ?? ""}`.toLowerCase().includes(q),
    );
  }, [flags, query]);

  const openFlag = flags.find((f) => f.page === openPage) ?? null;

  return (
    <div className="space-y-3">
      <div className="border border-border bg-muted/10 p-3 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-sm font-semibold leading-tight">Seiten</p>
            <p className="text-xs text-muted-foreground">
              An/Aus für Besucher, Kurztexte bearbeiten, Vorschau daneben.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary/15 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-secondary">
            <span className="h-1.5 w-1.5 rounded-full bg-secondary" /> Live
          </span>
        </div>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Seite suchen … Mix, About, Notfall"
            className="w-full border border-border bg-background py-2 pl-9 pr-3 text-sm outline-none focus:border-primary"
          />
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Neu laden
        </button>
      </div>

      {err && (
        <div className="border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          {err}
        </div>
      )}

      {loading ? (
        <div className="border border-border p-8 text-center text-sm text-muted-foreground">
          Lade…
        </div>
      ) : filtered.length === 0 ? (
        <div className="border border-border p-8 text-center text-sm text-muted-foreground">
          Keine Seite gefunden.
        </div>
      ) : (
        <div className={`grid gap-3 ${openFlag ? "lg:grid-cols-2" : ""}`}>
          <ul className="space-y-2">
            {filtered.map((flag) => (
              <PageCard
                key={flag.key}
                flag={flag}
                isOpen={openPage === flag.page}
                onToggleOpen={() => setOpenPage(openPage === flag.page ? null : flag.page)}
                onToggle={() => void toggle(flag)}
                texts={texts}
                seen={seen}
                reloadTexts={async () => {
                  const t = await adminListTexts();
                  setTexts(t as TextRow[]);
                  await refreshI18n();
                  setPreviewTick((n) => n + 1);
                }}
              />
            ))}
          </ul>
          {openFlag && (
            <div className="border border-border bg-background min-h-[24rem] overflow-hidden">
              <div className="flex items-center justify-between border-b border-border px-3 py-2 text-[11px] text-muted-foreground">
                <span className="font-mono">
                  {pageHref(openFlag.page) === "/"
                    ? "ravesafe.app"
                    : `ravesafe.app${pageHref(openFlag.page)}`}
                </span>
                <span>{openFlag.enabled ? "sichtbar" : "gesperrt"}</span>
              </div>
              <iframe
                key={`${openFlag.page}-${previewTick}`}
                title={`Vorschau ${openFlag.label}`}
                src={pageHref(openFlag.page)}
                className="h-[32rem] w-full bg-background"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function PageCard({
  flag,
  isOpen,
  onToggleOpen,
  onToggle,
  texts,
  seen,
  reloadTexts,
}: {
  flag: Flag;
  isOpen: boolean;
  onToggleOpen: () => void;
  onToggle: () => void;
  texts: TextRow[];
  seen: Record<string, string>;
  reloadTexts: () => Promise<void>;
}) {
  const prefix = `${flag.page}.`;
  const merged = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        value: string;
        description: string | null;
        category: string | null;
        fallback: string;
        isOverride: boolean;
      }
    >();
    for (const [k, fb] of Object.entries(seen)) {
      if (!k.startsWith(prefix)) continue;
      map.set(k, {
        key: k,
        value: "",
        description: null,
        category: flag.page,
        fallback: fb,
        isOverride: false,
      });
    }
    for (const r of texts) {
      const matches = r.key.startsWith(prefix) || r.category === flag.page;
      if (!matches) continue;
      const fb = seen[r.key] ?? "";
      map.set(r.key, {
        key: r.key,
        value: r.value,
        description: r.description,
        category: r.category,
        fallback: fb,
        isOverride: r.value.length > 0,
      });
    }
    return [...map.values()].sort((a, b) => a.key.localeCompare(b.key));
  }, [texts, seen, prefix, flag.page]);

  return (
    <li className={`border border-border p-3 ${flag.enabled ? "" : "opacity-70"}`}>
      <div className="flex items-center gap-3 flex-wrap">
        <button
          type="button"
          onClick={onToggleOpen}
          className="flex items-center gap-2 flex-1 min-w-0 text-left"
        >
          {isOpen ? (
            <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
          ) : (
            <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-semibold">{flag.label}</span>
              <span
                className={`text-[10px] uppercase tracking-wider px-2 py-0.5 ${
                  flag.enabled
                    ? "bg-secondary/20 text-secondary"
                    : "bg-destructive/20 text-destructive"
                }`}
              >
                {flag.enabled ? "sichtbar" : "gesperrt"}
              </span>
              <span className="inline-flex items-center gap-1 text-[10px] text-muted-foreground">
                <FileText className="h-3 w-3" /> {merged.length}
              </span>
            </div>
            {flag.description && (
              <p className="text-xs text-muted-foreground mt-0.5">{flag.description}</p>
            )}
          </div>
        </button>
        <a
          href={pageHref(flag.page)}
          target="_blank"
          rel="noreferrer"
          className="shrink-0 inline-flex items-center gap-1.5 border border-border px-3 py-1.5 text-xs"
        >
          <ExternalLink className="h-3.5 w-3.5" /> Öffnen
        </a>
        <button
          type="button"
          onClick={onToggle}
          className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium ${
            flag.enabled ? "bg-destructive/15 text-destructive" : "bg-secondary/15 text-secondary"
          }`}
        >
          <Power className="h-3.5 w-3.5" />
          {flag.enabled ? "Sperren" : "Freischalten"}
        </button>
      </div>

      {isOpen && (
        <div className="mt-3 pt-3 border-t border-border/40 space-y-2">
          {merged.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              Keine Kurztexte für diese Seite. Lange Texte liegen unter Info-Texte.
            </p>
          ) : (
            <ul className="space-y-2">
              {merged.map((row) => (
                <TextRowEditor key={row.key} row={row} page={flag.page} reload={reloadTexts} />
              ))}
            </ul>
          )}
        </div>
      )}
    </li>
  );
}

function TextRowEditor({
  row,
  page,
  reload,
}: {
  row: {
    key: string;
    value: string;
    description: string | null;
    category: string | null;
    fallback: string;
    isOverride: boolean;
  };
  page: string;
  reload: () => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(row.value || row.fallback);
  const [busy, setBusy] = useState(false);
  const title = humanLabel(row.key, row.description);

  async function save() {
    setBusy(true);
    try {
      await adminUpsertText({
        data: {
          key: row.key,
          value: draft,
          description: row.description,
          category: row.category ?? page,
        },
      });
      setEditing(false);
      await reload();
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : "Speichern fehlgeschlagen");
    } finally {
      setBusy(false);
    }
  }

  async function reset() {
    if (!confirm(`„${title}“ zurücksetzen? Es gilt wieder der Standardtext.`)) return;
    try {
      await adminDeleteText({ data: { key: row.key } });
      await reload();
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : "Fehler");
    }
  }

  return (
    <li className="bg-muted/20 p-2.5">
      <div className="flex items-start justify-between gap-2 flex-wrap">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-medium">{title}</span>
            {row.isOverride && (
              <span className="text-[10px] uppercase tracking-wider bg-secondary/20 text-secondary px-2 py-0.5">
                geändert
              </span>
            )}
          </div>
          {!editing && (
            <p className="mt-1 text-xs text-foreground/90 line-clamp-3">
              {row.value || row.fallback}
            </p>
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {!editing && (
            <button
              type="button"
              onClick={() => {
                setDraft(row.value || row.fallback);
                setEditing(true);
              }}
              className="border border-border px-3 py-1 text-xs"
            >
              Bearbeiten
            </button>
          )}
          {row.isOverride && !editing && (
            <button
              type="button"
              onClick={() => void reset()}
              className="px-2 py-1 text-[11px] text-muted-foreground hover:text-destructive"
            >
              Zurücksetzen
            </button>
          )}
        </div>
      </div>
      {editing && (
        <div className="mt-2 space-y-2">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={Math.min(8, Math.max(2, draft.split("\n").length))}
            className="w-full border border-border bg-background px-3 py-2 text-sm resize-y outline-none focus:border-primary"
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void save()}
              disabled={busy}
              className="inline-flex items-center gap-1.5 bg-primary px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.1em] text-primary-foreground disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" /> Veröffentlichen
            </button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="border border-border px-3 py-1.5 text-xs"
            >
              Abbrechen
            </button>
          </div>
        </div>
      )}
    </li>
  );
}
