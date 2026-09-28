import { useEffect, useMemo, useState } from "react";
import { Save, Trash2, Search, Plus, RefreshCw } from "lucide-react";
import { adminListTexts, adminUpsertText, adminDeleteText } from "@/lib/adminContent.functions";
import { getSeenKeys, refreshI18n } from "@/lib/i18n";

type Row = {
  key: string;
  value: string;
  description: string | null;
  category: string | null;
  updated_at: string;
};

export function AdminTextsTab() {
  const [rows, setRows] = useState<Row[]>([]);
  const [seen, setSeen] = useState<Record<string, string>>({});
  const [filter, setFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState<{ value: string; description: string; category: string }>({
    value: "",
    description: "",
    category: "",
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const data = await adminListTexts();
      setRows(data as Row[]);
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

  const merged = useMemo(() => {
    const map = new Map<string, Row & { fallback: string; isOverride: boolean }>();
    for (const [k, fb] of Object.entries(seen)) {
      map.set(k, {
        key: k,
        value: "",
        description: null,
        category: null,
        updated_at: "",
        fallback: fb,
        isOverride: false,
      });
    }
    for (const r of rows) {
      const fb = seen[r.key] ?? "";
      map.set(r.key, { ...r, fallback: fb, isOverride: r.value.length > 0 });
    }
    const arr = [...map.values()];
    if (filter) {
      const f = filter.toLowerCase();
      return arr.filter(
        (r) =>
          r.key.toLowerCase().includes(f) ||
          r.value.toLowerCase().includes(f) ||
          r.fallback.toLowerCase().includes(f),
      );
    }
    return arr;
  }, [rows, seen, filter]);

  function startEdit(row: {
    key: string;
    value: string;
    description: string | null;
    category: string | null;
    fallback: string;
  }) {
    setEditing(row.key);
    setDraft({
      value: row.value || row.fallback,
      description: row.description ?? "",
      category: row.category ?? "",
    });
  }

  async function save(key: string) {
    setBusy(true);
    try {
      await adminUpsertText({
        data: {
          key,
          value: draft.value,
          description: draft.description || null,
          category: draft.category || null,
        },
      });
      setEditing(null);
      await load();
      await refreshI18n();
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : "Speichern fehlgeschlagen");
    } finally {
      setBusy(false);
    }
  }

  async function remove(key: string) {
    if (!confirm(`Eigene Version für diesen Text entfernen? Es gilt wieder der Standard.`)) return;
    try {
      await adminDeleteText({ data: { key } });
      await load();
      await refreshI18n();
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : "Löschen fehlgeschlagen");
    }
  }

  const [newKey, setNewKey] = useState("");
  async function addNew() {
    if (!newKey.match(/^[a-zA-Z0-9._-]+$/)) {
      alert("Schlüssel: nur Buchstaben, Ziffern, Punkt, Unterstrich, Bindestrich.");
      return;
    }
    try {
      await adminUpsertText({ data: { key: newKey, value: "" } });
      setNewKey("");
      await load();
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : "Fehler");
    }
  }

  return (
    <div className="space-y-4">
      <div className="border border-border bg-muted/10 p-4 space-y-3">
        <p className="text-sm font-semibold">Kurze Texte</p>
        <p className="text-xs text-muted-foreground">
          Hier nur Buttons und kurze Labels. Lange Absätze stehen unter <strong>Lange Texte</strong>
          . Ein leeres Feld = Standard aus der App.
        </p>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <input
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Suche nach Text …"
              className="w-full rounded-lg bg-input pl-9 pr-3 py-2 text-sm"
            />
          </div>
          <button
            onClick={() => load()}
            className="inline-flex items-center gap-1.5 rounded-full glass px-3 py-1.5 text-xs"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Neu laden
          </button>
        </div>
        <button
          type="button"
          onClick={() => setShowAdvanced((v) => !v)}
          className="text-xs text-muted-foreground underline"
        >
          {showAdvanced ? "Technik ausblenden" : "Technik: neuen Schlüssel anlegen"}
        </button>
        {showAdvanced && (
          <div className="flex items-center gap-2">
            <input
              value={newKey}
              onChange={(e) => setNewKey(e.target.value)}
              placeholder="neuer.key.name"
              className="flex-1 rounded-lg bg-input px-3 py-2 text-xs font-mono"
            />
            <button
              onClick={addNew}
              disabled={!newKey}
              className="inline-flex items-center gap-1.5 rounded-full bg-primary text-primary-foreground px-3 py-1.5 text-xs disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" /> Anlegen
            </button>
          </div>
        )}
      </div>

      {err && (
        <div className="rounded-2xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          {err}
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl glass p-8 text-center text-sm text-muted-foreground">Lade…</div>
      ) : merged.length === 0 ? (
        <div className="rounded-2xl glass p-8 text-center text-sm text-muted-foreground">
          Noch keine kurzen Texte gesehen. Einmal durch die App klicken, dann erscheinen sie hier.
        </div>
      ) : (
        <ul className="space-y-2">
          {merged.map((r) => {
            const longish = (r.fallback || r.value).length > 180;
            return (
              <li key={r.key} className="rounded-2xl glass p-3">
                <div className="flex items-start justify-between gap-2 flex-wrap">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs">{r.key}</span>
                      {r.isOverride && (
                        <span className="text-[10px] uppercase tracking-wider rounded-full bg-secondary/20 text-secondary px-2 py-0.5">
                          geändert
                        </span>
                      )}
                      {longish && (
                        <span className="text-[10px] uppercase tracking-wider rounded-full bg-amber-500/15 text-amber-300 px-2 py-0.5">
                          eher Lange Texte
                        </span>
                      )}
                    </div>
                    {r.fallback && (
                      <p className="mt-1 text-[11px] text-muted-foreground line-clamp-2">
                        <span className="opacity-70">Standard:</span> {r.fallback}
                      </p>
                    )}
                    {r.value && (
                      <p className="mt-1 text-xs text-foreground line-clamp-3">{r.value}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {editing !== r.key && (
                      <button
                        onClick={() => startEdit(r)}
                        className="rounded-full px-3 py-1 text-xs glass hover:bg-muted/40"
                      >
                        Bearbeiten
                      </button>
                    )}
                    {r.isOverride && (
                      <button
                        onClick={() => remove(r.key)}
                        className="rounded-full p-1.5 text-muted-foreground hover:text-destructive"
                        aria-label="Eigene Version entfernen"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                {editing === r.key && (
                  <div className="mt-3 space-y-2">
                    <textarea
                      value={draft.value}
                      onChange={(e) => setDraft({ ...draft, value: e.target.value })}
                      rows={Math.min(8, Math.max(2, draft.value.split("\n").length))}
                      className="w-full rounded-lg bg-input px-3 py-2 text-sm resize-y"
                    />
                    <div className="flex gap-2">
                      <button
                        onClick={() => save(r.key)}
                        disabled={busy}
                        className="inline-flex items-center gap-1.5 rounded-full bg-primary text-primary-foreground px-3 py-1.5 text-xs disabled:opacity-50"
                      >
                        <Save className="h-3.5 w-3.5" /> Speichern
                      </button>
                      <button
                        onClick={() => setEditing(null)}
                        className="rounded-full glass px-3 py-1.5 text-xs"
                      >
                        Abbrechen
                      </button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
