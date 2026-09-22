import { useEffect, useMemo, useState } from "react";
import { Save, Trash2, Plus, Search } from "lucide-react";
import {
  adminListInteractionOverrides,
  adminUpsertInteractionOverride,
  adminDeleteInteractionOverride,
} from "@/lib/adminContent.functions";
import { SUBSTANCES } from "@/lib/substances";
import { refreshInteractionOverrides } from "@/lib/interactionsRuntime";

type Row = {
  id: string;
  slug_a: string;
  slug_b: string;
  level: string;
  reason: string;
  mechanism: string | null;
  expert: string | null;
  updated_at: string;
};

const LEVELS: { value: string; label: string }[] = [
  { value: "safe", label: "Unbedenklich" },
  { value: "synergy", label: "Verstärkend" },
  { value: "caution", label: "Vorsicht" },
  { value: "unsafe", label: "Riskant" },
  { value: "danger", label: "Gefährlich" },
  { value: "unknown", label: "Unklar" },
];

const LEVEL_STYLE: Record<string, string> = {
  safe: "bg-emerald-500/15 text-emerald-300",
  synergy: "bg-sky-500/15 text-sky-300",
  caution: "bg-amber-500/15 text-amber-300",
  unsafe: "bg-orange-500/15 text-orange-300",
  danger: "bg-destructive/20 text-destructive",
  unknown: "bg-muted/40 text-muted-foreground",
};

const FIELD = "w-full rounded-lg bg-input px-3 py-2 text-sm";
const LABEL = "text-[11px] uppercase tracking-wider text-muted-foreground";

type Draft = {
  slug_a: string;
  slug_b: string;
  level: string;
  reason: string;
  mechanism: string;
  expert: string;
};

const EMPTY: Draft = {
  slug_a: "",
  slug_b: "",
  level: "caution",
  reason: "",
  mechanism: "",
  expert: "",
};

export function AdminMixTab() {
  const [rows, setRows] = useState<Row[]>([]);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [filter, setFilter] = useState("");

  const nameOf = useMemo(() => {
    const m = new Map(SUBSTANCES.map((s) => [s.id, s.name]));
    return (slug: string) => m.get(slug) ?? slug;
  }, []);

  const options = useMemo(
    () => [...SUBSTANCES].sort((a, b) => a.name.localeCompare(b.name, "de")),
    [],
  );

  async function load() {
    try {
      const data = await adminListInteractionOverrides();
      setRows(data as Row[]);
      setErr(null);
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Fehler");
    }
  }
  useEffect(() => {
    void load();
  }, []);

  const filtered = useMemo(() => {
    const f = filter.trim().toLowerCase();
    if (!f) return rows;
    return rows.filter((r) =>
      `${nameOf(r.slug_a)} ${nameOf(r.slug_b)} ${r.slug_a} ${r.slug_b}`.toLowerCase().includes(f),
    );
  }, [rows, filter, nameOf]);

  function startNew() {
    setEditingId(null);
    setDraft(EMPTY);
    setOpen(true);
  }

  function startEdit(r: Row) {
    setEditingId(r.id);
    setDraft({
      slug_a: r.slug_a,
      slug_b: r.slug_b,
      level: r.level,
      reason: r.reason,
      mechanism: r.mechanism ?? "",
      expert: r.expert ?? "",
    });
    setOpen(true);
  }

  async function save() {
    if (!draft.slug_a || !draft.slug_b) {
      alert("Bitte zwei Substanzen wählen.");
      return;
    }
    if (draft.slug_a === draft.slug_b) {
      alert("Bitte zwei verschiedene Substanzen wählen.");
      return;
    }
    if (draft.reason.trim().length < 3) {
      alert("Bitte eine kurze Begründung angeben.");
      return;
    }
    setBusy(true);
    try {
      await adminUpsertInteractionOverride({
        data: {
          slug_a: draft.slug_a,
          slug_b: draft.slug_b,
          level: draft.level as "safe",
          reason: draft.reason.trim(),
          mechanism: draft.mechanism.trim() || null,
          expert: draft.expert.trim() || null,
        },
      });
      setOpen(false);
      setEditingId(null);
      setDraft(EMPTY);
      await load();
      await refreshInteractionOverrides();
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : "Speichern fehlgeschlagen");
    } finally {
      setBusy(false);
    }
  }

  async function remove(r: Row) {
    if (!confirm(`Bewertung für ${nameOf(r.slug_a)} + ${nameOf(r.slug_b)} löschen?`)) return;
    try {
      await adminDeleteInteractionOverride({ data: { id: r.id } });
      await load();
      await refreshInteractionOverrides();
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : "Fehler");
    }
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl glass p-4 flex items-center justify-between gap-3 flex-wrap">
        <p className="text-xs text-muted-foreground max-w-md">
          Eigene Bewertungen für Substanz-Kombinationen. Sie haben Vorrang vor allen automatischen
          Einschätzungen und erscheinen sofort im Mix-Check und in der Risiko-Übersicht.
        </p>
        <button
          onClick={startNew}
          className="inline-flex items-center gap-1.5 rounded-full bg-primary text-primary-foreground px-3 py-1.5 text-xs"
        >
          <Plus className="h-3.5 w-3.5" /> Neue Bewertung
        </button>
      </div>

      {open && (
        <div className="rounded-2xl glass p-4 space-y-3">
          <h3 className="text-sm font-semibold">
            {editingId ? "Bewertung bearbeiten" : "Neue Bewertung"}
          </h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {(["slug_a", "slug_b"] as const).map((key, i) => (
              <label key={key} className="space-y-1 block">
                <span className={LABEL}>{i === 0 ? "Substanz 1" : "Substanz 2"}</span>
                <select
                  className={FIELD}
                  value={draft[key]}
                  onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
                >
                  <option value="">Bitte wählen…</option>
                  {options.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          <label className="space-y-1 block">
            <span className={LABEL}>Risikostufe</span>
            <select
              className={FIELD}
              value={draft.level}
              onChange={(e) => setDraft({ ...draft, level: e.target.value })}
            >
              {LEVELS.map((l) => (
                <option key={l.value} value={l.value}>
                  {l.label}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1 block">
            <span className={LABEL}>Kurzbegründung (wird zuerst angezeigt)</span>
            <textarea
              rows={2}
              className={FIELD}
              value={draft.reason}
              onChange={(e) => setDraft({ ...draft, reason: e.target.value })}
            />
          </label>
          <label className="space-y-1 block">
            <span className={LABEL}>Erklärung der Wirkweise (optional)</span>
            <textarea
              rows={3}
              className={FIELD}
              value={draft.mechanism}
              onChange={(e) => setDraft({ ...draft, mechanism: e.target.value })}
            />
          </label>
          <label className="space-y-1 block">
            <span className={LABEL}>Text für die Experten-Stufe (optional)</span>
            <textarea
              rows={3}
              className={FIELD}
              value={draft.expert}
              onChange={(e) => setDraft({ ...draft, expert: e.target.value })}
            />
          </label>
          <div className="flex gap-2">
            <button
              onClick={() => void save()}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-full bg-primary text-primary-foreground px-3 py-1.5 text-xs disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" /> Speichern
            </button>
            <button
              onClick={() => {
                setOpen(false);
                setEditingId(null);
              }}
              className="rounded-full glass px-3 py-1.5 text-xs"
            >
              Abbrechen
            </button>
          </div>
        </div>
      )}

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
        <input
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Kombination suchen…"
          className="w-full rounded-lg bg-input pl-9 pr-3 py-2 text-sm"
        />
      </div>

      {err && (
        <div className="rounded-2xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          {err}
        </div>
      )}

      {filtered.length === 0 && !err && (
        <p className="text-xs text-muted-foreground px-1">
          Noch keine eigenen Kombi-Bewertungen. Alles läuft über die automatische Einschätzung.
        </p>
      )}

      <ul className="space-y-2">
        {filtered.map((r) => (
          <li key={r.id} className="rounded-2xl glass p-3">
            <div className="flex items-start justify-between gap-2 flex-wrap">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-semibold text-sm">
                    {nameOf(r.slug_a)} + {nameOf(r.slug_b)}
                  </span>
                  <span
                    className={`text-[10px] uppercase tracking-wider rounded-full px-2 py-0.5 ${
                      LEVEL_STYLE[r.level] ?? LEVEL_STYLE["unknown"]
                    }`}
                  >
                    {LEVELS.find((l) => l.value === r.level)?.label ?? r.level}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground mt-1">{r.reason}</p>
              </div>
              <div className="flex gap-1">
                <button
                  onClick={() => startEdit(r)}
                  className="rounded-full px-3 py-1 text-xs glass hover:bg-muted/40"
                >
                  Bearbeiten
                </button>
                <button
                  onClick={() => void remove(r)}
                  className="rounded-full p-1.5 text-muted-foreground hover:text-destructive"
                  aria-label="Bewertung löschen"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
