import { useEffect, useMemo, useState } from "react";
import { Save, Trash2, Search, Plus, Eye, EyeOff, X } from "lucide-react";
import {
  adminListSubstanceOverrides,
  adminUpsertSubstanceOverride,
  adminDeleteSubstanceOverride,
} from "@/lib/adminContent.functions";
import { SUBSTANCES, type DoseRange, type Substance } from "@/lib/substances";
import { refreshSubstanceOverrides } from "@/lib/substancesRuntime";

type Row = { slug: string; patch: Record<string, unknown>; updated_at: string };

const CATEGORIES: { value: string; label: string }[] = [
  { value: "psychedelic", label: "Psychedelikum" },
  { value: "stimulant", label: "Stimulanz" },
  { value: "cathinone", label: "Cathinon" },
  { value: "depressant", label: "Dämpfend" },
  { value: "opioid", label: "Opioid" },
  { value: "dissociative", label: "Dissoziativum" },
  { value: "cannabinoid", label: "Cannabinoid" },
  { value: "empathogen", label: "Empathogen" },
  { value: "benzodiazepine", label: "Benzodiazepin" },
  { value: "neuroleptic", label: "Neuroleptikum" },
  { value: "alcohol", label: "Alkohol" },
  { value: "other", label: "Sonstiges" },
];

type Form = {
  name: string;
  aliases: string;
  category: string;
  shortDescription: string;
  mechanism: string;
  onset: string;
  duration: string;
  afterEffects: string;
  warnings: string;
  expertNotes: string;
  doses: DoseRange[];
};

const EMPTY_FORM: Form = {
  name: "",
  aliases: "",
  category: "other",
  shortDescription: "",
  mechanism: "",
  onset: "",
  duration: "",
  afterEffects: "",
  warnings: "",
  expertNotes: "",
  doses: [],
};

function toForm(s: Substance | undefined): Form {
  if (!s) return { ...EMPTY_FORM };
  return {
    name: s.name ?? "",
    aliases: (s.aliases ?? []).join(", "),
    category: s.category ?? "other",
    shortDescription: s.shortDescription ?? "",
    mechanism: s.mechanism ?? "",
    onset: s.onset ?? "",
    duration: s.duration ?? "",
    afterEffects: s.afterEffects ?? "",
    warnings: (s.warnings ?? []).join("\n"),
    expertNotes: s.expert?.notes ?? "",
    doses: (s.doses ?? []).map((d) => ({ ...d })),
  };
}

function slugify(v: string) {
  return v
    .toLowerCase()
    .replace(/[äöüß]/g, (c) => ({ ä: "ae", ö: "oe", ü: "ue", ß: "ss" })[c] ?? c)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

function buildPatch(form: Form, hidden: boolean): Record<string, unknown> {
  const patch: Record<string, unknown> = {
    name: form.name.trim(),
    category: form.category,
  };
  const aliases = form.aliases
    .split(",")
    .map((a) => a.trim())
    .filter(Boolean);
  if (aliases.length) patch["aliases"] = aliases;
  const warnings = form.warnings
    .split("\n")
    .map((w) => w.trim())
    .filter(Boolean);
  if (warnings.length) patch["warnings"] = warnings;
  for (const key of [
    "shortDescription",
    "mechanism",
    "onset",
    "duration",
    "afterEffects",
  ] as const) {
    const val = form[key].trim();
    if (val) patch[key] = val;
  }
  if (form.expertNotes.trim()) patch["expert"] = { notes: form.expertNotes.trim() };
  const doses = form.doses.filter((d) => d.route?.trim());
  if (doses.length) patch["doses"] = doses;
  if (hidden) patch["__hidden"] = true;
  return patch;
}

const FIELD = "w-full rounded-lg bg-input px-3 py-2 text-sm";
const LABEL = "text-[11px] uppercase tracking-wider text-muted-foreground";

export function AdminSubstancesTab() {
  const [rows, setRows] = useState<Row[]>([]);
  const [filter, setFilter] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState<Form>(EMPTY_FORM);
  const [creating, setCreating] = useState(false);
  const [newSlug, setNewSlug] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  async function load() {
    try {
      const data = await adminListSubstanceOverrides();
      setRows(data as Row[]);
      setErr(null);
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Fehler");
    }
  }
  useEffect(() => {
    void load();
  }, []);

  const overrideMap = useMemo(() => {
    const m = new Map<string, Row>();
    for (const r of rows) m.set(r.slug, r);
    return m;
  }, [rows]);

  type Entry = { id: string; name: string; hidden: boolean; substance?: Substance };

  const entries = useMemo<Entry[]>(() => {
    void tick;
    const list: Entry[] = SUBSTANCES.map((s) => ({
      id: s.id,
      name: s.name,
      hidden: false,
      substance: s,
    }));
    const known = new Set(list.map((e) => e.id));
    for (const r of rows) {
      if (known.has(r.slug)) continue;
      list.push({
        id: r.slug,
        name: String(r.patch["name"] ?? r.slug),
        hidden: Boolean(r.patch["__hidden"]),
      });
    }
    return list.sort((a, b) => a.name.localeCompare(b.name, "de"));
  }, [rows, tick]);

  const filtered = useMemo(() => {
    const f = filter.trim().toLowerCase();
    return entries
      .filter((e) =>
        !f ? true : e.name.toLowerCase().includes(f) || e.id.toLowerCase().includes(f),
      )
      .slice(0, 120);
  }, [entries, filter]);

  function startEdit(entry: Entry) {
    setCreating(false);
    setEditing(entry.id);
    const base = entry.substance ?? SUBSTANCES.find((s) => s.id === entry.id);
    const ov = overrideMap.get(entry.id);
    if (!base && ov) {
      setForm({
        ...EMPTY_FORM,
        name: String(ov.patch["name"] ?? entry.id),
        category: String(ov.patch["category"] ?? "other"),
        shortDescription: String(ov.patch["shortDescription"] ?? ""),
        mechanism: String(ov.patch["mechanism"] ?? ""),
        onset: String(ov.patch["onset"] ?? ""),
        duration: String(ov.patch["duration"] ?? ""),
        afterEffects: String(ov.patch["afterEffects"] ?? ""),
        aliases: (ov.patch["aliases"] as string[] | undefined)?.join(", ") ?? "",
        warnings: (ov.patch["warnings"] as string[] | undefined)?.join("\n") ?? "",
        doses: (ov.patch["doses"] as DoseRange[] | undefined) ?? [],
      });
      return;
    }
    setForm(toForm(base));
  }

  async function persist(slug: string, patch: Record<string, unknown>) {
    setBusy(true);
    try {
      await adminUpsertSubstanceOverride({ data: { slug, patch } });
      await load();
      await refreshSubstanceOverrides();
      setTick((t) => t + 1);
      setEditing(null);
      setCreating(false);
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : "Speichern fehlgeschlagen");
    } finally {
      setBusy(false);
    }
  }

  async function save(slug: string, hidden: boolean) {
    if (!form.name.trim()) {
      alert("Bitte einen Namen angeben.");
      return;
    }
    await persist(slug, buildPatch(form, hidden));
  }

  async function toggleHidden(entry: Entry) {
    const ov = overrideMap.get(entry.id);
    const patch = { ...(ov?.patch ?? {}) };
    if (entry.hidden) delete patch["__hidden"];
    else patch["__hidden"] = true;
    if (!patch["name"]) patch["name"] = entry.name;
    await persist(entry.id, patch);
  }

  async function reset(slug: string) {
    if (!confirm(`Eigene Änderungen für "${slug}" verwerfen?`)) return;
    try {
      await adminDeleteSubstanceOverride({ data: { slug } });
      await load();
      await refreshSubstanceOverrides();
      setTick((t) => t + 1);
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : "Fehler");
    }
  }

  function startCreate() {
    setEditing(null);
    setCreating(true);
    setNewSlug("");
    setForm({ ...EMPTY_FORM });
  }

  function updateDose(i: number, key: keyof DoseRange, value: string) {
    setForm((f) => {
      const doses = f.doses.map((d, idx) => (idx === i ? { ...d, [key]: value } : d));
      return { ...f, doses };
    });
  }

  const formFields = (
    <div className="mt-3 space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 block">
          <span className={LABEL}>Name</span>
          <input
            className={FIELD}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        </label>
        <label className="space-y-1 block">
          <span className={LABEL}>Kategorie</span>
          <select
            className={FIELD}
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
          >
            {CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="space-y-1 block">
        <span className={LABEL}>Andere Namen (mit Komma trennen)</span>
        <input
          className={FIELD}
          value={form.aliases}
          onChange={(e) => setForm({ ...form, aliases: e.target.value })}
        />
      </label>
      <label className="space-y-1 block">
        <span className={LABEL}>Kurzbeschreibung</span>
        <textarea
          rows={2}
          className={FIELD}
          value={form.shortDescription}
          onChange={(e) => setForm({ ...form, shortDescription: e.target.value })}
        />
      </label>
      <label className="space-y-1 block">
        <span className={LABEL}>Wirkweise</span>
        <textarea
          rows={2}
          className={FIELD}
          value={form.mechanism}
          onChange={(e) => setForm({ ...form, mechanism: e.target.value })}
        />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 block">
          <span className={LABEL}>Wirkeintritt</span>
          <input
            className={FIELD}
            value={form.onset}
            onChange={(e) => setForm({ ...form, onset: e.target.value })}
          />
        </label>
        <label className="space-y-1 block">
          <span className={LABEL}>Wirkdauer</span>
          <input
            className={FIELD}
            value={form.duration}
            onChange={(e) => setForm({ ...form, duration: e.target.value })}
          />
        </label>
      </div>
      <label className="space-y-1 block">
        <span className={LABEL}>Nachwirkungen</span>
        <input
          className={FIELD}
          value={form.afterEffects}
          onChange={(e) => setForm({ ...form, afterEffects: e.target.value })}
        />
      </label>
      <label className="space-y-1 block">
        <span className={LABEL}>Warnhinweise (ein Hinweis pro Zeile)</span>
        <textarea
          rows={4}
          className={FIELD}
          value={form.warnings}
          onChange={(e) => setForm({ ...form, warnings: e.target.value })}
        />
      </label>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className={LABEL}>Dosierungen</span>
          <button
            type="button"
            onClick={() =>
              setForm({ ...form, doses: [...form.doses, { route: "oral" } as DoseRange] })
            }
            className="inline-flex items-center gap-1 rounded-full glass px-2.5 py-1 text-[11px]"
          >
            <Plus className="h-3 w-3" /> Zeile
          </button>
        </div>
        {form.doses.map((d, i) => (
          <div key={i} className="rounded-xl bg-muted/20 p-2 space-y-2">
            <div className="flex items-center gap-2">
              <input
                className={FIELD}
                placeholder="Einnahmeform (z. B. oral)"
                value={d.route ?? ""}
                onChange={(e) => updateDose(i, "route", e.target.value)}
              />
              <button
                type="button"
                aria-label="Zeile entfernen"
                onClick={() =>
                  setForm({ ...form, doses: form.doses.filter((_, idx) => idx !== i) })
                }
                className="rounded-full p-1.5 text-muted-foreground hover:text-destructive"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(["threshold", "light", "common", "strong"] as const).map((k) => (
                <input
                  key={k}
                  className={FIELD}
                  placeholder={
                    { threshold: "Schwelle", light: "Leicht", common: "Normal", strong: "Stark" }[k]
                  }
                  value={d[k] ?? ""}
                  onChange={(e) => updateDose(i, k, e.target.value)}
                />
              ))}
            </div>
            <input
              className={FIELD}
              placeholder="Hinweis zur Dosierung"
              value={d.notes ?? ""}
              onChange={(e) => updateDose(i, "notes", e.target.value)}
            />
          </div>
        ))}
      </div>

      <label className="space-y-1 block">
        <span className={LABEL}>Fachliche Notiz (Experten-Stufe)</span>
        <textarea
          rows={3}
          className={FIELD}
          value={form.expertNotes}
          onChange={(e) => setForm({ ...form, expertNotes: e.target.value })}
        />
      </label>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="rounded-2xl glass p-4 flex items-center justify-between gap-3 flex-wrap">
        <p className="text-xs text-muted-foreground max-w-md">
          Hier pflegst du alle Angaben selbst: bestehende Substanzen anpassen, eigene Einträge
          anlegen oder Einträge ausblenden. Änderungen wirken sofort in Risiko-Übersicht und
          Mix-Check.
        </p>
        <button
          onClick={startCreate}
          className="inline-flex items-center gap-1.5 rounded-full bg-primary text-primary-foreground px-3 py-1.5 text-xs"
        >
          <Plus className="h-3.5 w-3.5" /> Neue Substanz
        </button>
      </div>

      {creating && (
        <div className="rounded-2xl glass p-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">Neue Substanz anlegen</h3>
            <button
              onClick={() => setCreating(false)}
              className="rounded-full glass px-3 py-1 text-xs"
            >
              Abbrechen
            </button>
          </div>
          <label className="space-y-1 block mt-3">
            <span className={LABEL}>Kurzkennung (automatisch aus dem Namen)</span>
            <input
              className={FIELD}
              value={newSlug || slugify(form.name)}
              onChange={(e) => setNewSlug(slugify(e.target.value))}
              placeholder="z-b-neue-substanz"
            />
          </label>
          {formFields}
          <button
            disabled={busy}
            onClick={() => {
              const slug = (newSlug || slugify(form.name)).trim();
              if (!slug) {
                alert("Bitte einen Namen angeben.");
                return;
              }
              if (SUBSTANCES.some((s) => s.id === slug)) {
                alert("Diese Kurzkennung gibt es schon.");
                return;
              }
              void save(slug, false);
            }}
            className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-primary text-primary-foreground px-3 py-1.5 text-xs disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" /> Anlegen
          </button>
        </div>
      )}

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
        <input
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Substanz suchen…"
          className="w-full rounded-lg bg-input pl-9 pr-3 py-2 text-sm"
        />
      </div>

      {err && (
        <div className="rounded-2xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          {err}
        </div>
      )}

      <ul className="space-y-2">
        {filtered.map((entry) => {
          const ov = overrideMap.get(entry.id);
          return (
            <li key={entry.id} className="rounded-2xl glass p-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-semibold text-sm">{entry.name}</span>
                  <span className="font-mono text-[10px] text-muted-foreground">{entry.id}</span>
                  {ov && !entry.hidden && (
                    <span className="text-[10px] uppercase tracking-wider rounded-full bg-secondary/20 text-secondary px-2 py-0.5">
                      angepasst
                    </span>
                  )}
                  {entry.hidden && (
                    <span className="text-[10px] uppercase tracking-wider rounded-full bg-muted/40 text-muted-foreground px-2 py-0.5">
                      ausgeblendet
                    </span>
                  )}
                </div>
                <div className="flex gap-1 items-center">
                  {editing !== entry.id && (
                    <button
                      onClick={() => startEdit(entry)}
                      className="rounded-full px-3 py-1 text-xs glass hover:bg-muted/40"
                    >
                      Bearbeiten
                    </button>
                  )}
                  <button
                    onClick={() => void toggleHidden(entry)}
                    className="rounded-full p-1.5 text-muted-foreground hover:text-foreground"
                    aria-label={entry.hidden ? "Wieder einblenden" : "Ausblenden"}
                    title={entry.hidden ? "Wieder einblenden" : "Ausblenden"}
                  >
                    {entry.hidden ? (
                      <Eye className="h-3.5 w-3.5" />
                    ) : (
                      <EyeOff className="h-3.5 w-3.5" />
                    )}
                  </button>
                  {ov && (
                    <button
                      onClick={() => void reset(entry.id)}
                      className="rounded-full p-1.5 text-muted-foreground hover:text-destructive"
                      aria-label="Eigene Änderungen verwerfen"
                      title="Eigene Änderungen verwerfen"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
              {editing === entry.id && (
                <>
                  {formFields}
                  <div className="flex gap-2 mt-3">
                    <button
                      onClick={() => void save(entry.id, entry.hidden)}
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
                </>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
