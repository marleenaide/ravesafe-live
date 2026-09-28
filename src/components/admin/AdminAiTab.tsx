import { useEffect, useState } from "react";
import { Save, RefreshCw, Bot, Power, Smartphone, AlertTriangle } from "lucide-react";
import {
  adminGetAiSettings,
  adminUpdateAiSettings,
  adminTestAiSettings,
  adminResetAiSettings,
} from "@/lib/adminAi.functions";
import {
  DEFAULT_AI_SETTINGS,
  FREE_GROQ_MODELS,
  GEMINI_FREE_CHAT_MODELS,
  type AiSettings,
} from "@/lib/aiSettings";

type PresetId = "mobile" | "balanced" | "deep";

const MOBILE_RULES = `Antworte mobil-freundlich: maximal 120 Wörter, kurze Absätze, höchstens 4 Stichpunkte, keine Tabellen.
Beginne mit der wichtigsten Handlung in einem Satz, dann Details.
Bei Mischkonsum immer auf /mix verweisen, bei Notfällen zuerst auf 112 und /notfall.
Nutze das trainierte RaveSafe-Wissen bevorzugt; wenn etwas unklar ist, sag das offen statt zu raten.`;

const AI_PRESETS: {
  id: PresetId;
  label: string;
  hint: string;
  values: Pick<AiSettings, "model" | "temperature" | "answer_style" | "max_messages"> & {
    extra_rules: string;
  };
}[] = [
  {
    id: "mobile",
    label: "Kurz am Handy",
    hint: "Wenig Text, klare nächste Handlung",
    values: {
      model: "openai/gpt-oss-20b",
      temperature: 0.35,
      answer_style: "einfach",
      max_messages: 24,
      extra_rules: MOBILE_RULES,
    },
  },
  {
    id: "balanced",
    label: "Normal",
    hint: "Standard für die meisten Besucher",
    values: {
      model: "openai/gpt-oss-120b",
      temperature: 0.5,
      answer_style: "normal",
      max_messages: 40,
      extra_rules: "",
    },
  },
  {
    id: "deep",
    label: "Ausführlich",
    hint: "Länger, für Fachfragen",
    values: {
      model: "openai/gpt-oss-120b",
      temperature: 0.6,
      answer_style: "experte",
      max_messages: 60,
      extra_rules: "",
    },
  },
];

export function AdminAiTab() {
  const [s, setS] = useState<AiSettings>(DEFAULT_AI_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [providers, setProviders] = useState({ groq: false, gateway: false, openai: false });
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    try {
      const res = await adminGetAiSettings();
      if (!res) {
        setErr("Admin-Sitzung abgelaufen — bitte neu anmelden.");
      } else {
        setS(res.settings);
        setProviders(res.providers);
        setUpdatedAt(res.updated_at);
        setErr(null);
      }
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Fehler");
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    void load();
  }, []);

  async function save() {
    setBusy(true);
    setMsg(null);
    setErr(null);
    try {
      const res = await adminUpdateAiSettings({ data: s });
      setS(res.settings);
      setUpdatedAt(res.updated_at);
      setProviders(res.providers);
      setMsg("Live für Besucher — wirkt in etwa 20 Sekunden.");
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Speichern fehlgeschlagen");
    } finally {
      setBusy(false);
    }
  }

  async function test() {
    setBusy(true);
    setMsg(null);
    setErr(null);
    try {
      const res = await adminTestAiSettings({
        data: { provider: s.provider, model: s.model, fallback_model: s.fallback_model },
      });
      setMsg(`Test ok (${res.via}): ${res.sample}`);
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Test fehlgeschlagen");
    } finally {
      setBusy(false);
    }
  }

  async function reset() {
    if (!confirm("Marleen auf den Standard zurücksetzen?")) return;
    setBusy(true);
    setMsg(null);
    setErr(null);
    try {
      const res = await adminResetAiSettings();
      setS(res.settings);
      setUpdatedAt(res.updated_at);
      setMsg("Standard wieder aktiv.");
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Zurücksetzen fehlgeschlagen");
    } finally {
      setBusy(false);
    }
  }

  const set = <K extends keyof AiSettings>(k: K, v: AiSettings[K]) =>
    setS((prev) => ({ ...prev, [k]: v }));

  const activePreset = AI_PRESETS.find(
    (p) =>
      p.values.model === s.model &&
      Math.abs(p.values.temperature - s.temperature) < 0.001 &&
      p.values.answer_style === s.answer_style,
  )?.id;

  function applyPreset(id: PresetId) {
    const p = AI_PRESETS.find((x) => x.id === id);
    if (!p) return;
    setS((prev) => ({
      ...prev,
      model: p.values.model,
      temperature: p.values.temperature,
      answer_style: p.values.answer_style,
      max_messages: p.values.max_messages,
      extra_rules: p.values.extra_rules || prev.extra_rules,
    }));
    setMsg(`Profil „${p.label}“ übernommen — noch nicht live. Unten veröffentlichen.`);
  }

  if (loading) {
    return <p className="text-sm text-muted-foreground">Lade Marleen…</p>;
  }

  return (
    <div className="space-y-3">
      <div className="border border-border bg-muted/10 p-3 space-y-2">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <Bot className="h-4 w-4" /> Marleen für Besucher
        </h2>
        <p className="text-xs text-muted-foreground">
          Ändert den öffentlichen Chat — nicht die interne Diagnose. Speichern gilt live.
        </p>
        <div className="flex items-start gap-2 border border-amber-500/30 bg-amber-500/10 p-2 text-[11px] text-amber-400">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>Aus-Schalter und eigene Regeln betreffen alle Nutzerinnen auf /chat.</span>
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        Groq {providers.groq ? "ok" : "kein Key"} · Gemini {providers.gateway ? "ok" : "kein Key"}
        {updatedAt ? ` · zuletzt ${new Date(updatedAt).toLocaleString("de-DE")}` : ""}
      </p>

      {err && (
        <p className="border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
          {err}
        </p>
      )}
      {msg && <p className="border border-primary/30 bg-primary/10 p-3 text-xs">{msg}</p>}

      <section className="border border-border p-3 space-y-3">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <Smartphone className="h-4 w-4" /> Schnell wählen
        </h3>
        <div className="grid gap-2 sm:grid-cols-3">
          {AI_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => applyPreset(p.id)}
              className={`border px-3 py-2 text-left text-xs ${
                activePreset === p.id ? "border-primary bg-primary/10" : "border-border"
              }`}
            >
              <span className="block text-sm font-medium">{p.label}</span>
              <span className="block text-muted-foreground">{p.hint}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="border border-border p-3 space-y-3">
        <label className="flex items-center justify-between gap-3">
          <span className="text-sm font-medium inline-flex items-center gap-2">
            <Power className="h-4 w-4" /> Marleen ist an
          </span>
          <input
            type="checkbox"
            className="h-5 w-9"
            checked={s.enabled}
            onChange={(e) => set("enabled", e.target.checked)}
          />
        </label>
        <p className="text-xs text-muted-foreground">Aus = Chat zeigt nur den Hinweis unten.</p>
        <div>
          <label className="text-xs font-medium">Hinweis wenn aus</label>
          <textarea
            rows={2}
            value={s.disabled_message}
            onChange={(e) => set("disabled_message", e.target.value)}
            className="mt-1 w-full border border-border bg-background px-3 py-2 text-sm"
          />
        </div>
      </section>

      <section className="border border-border p-3 space-y-3">
        <h3 className="text-sm font-semibold">Modell</h3>
        <select
          value={s.model}
          onChange={(e) => set("model", e.target.value)}
          className="w-full border border-border bg-background px-3 py-2 text-sm"
        >
          <optgroup label="Kostenfrei (Groq)">
            {FREE_GROQ_MODELS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </optgroup>
        </select>
        <p className="text-xs text-muted-foreground">
          {FREE_GROQ_MODELS.find((m) => m.id === s.model)?.hint ?? "Eigenes Modell."}
        </p>
        <div>
          <label className="text-xs font-medium">Reserve, falls das erste Modell ausfällt</label>
          <select
            value={s.fallback_model}
            onChange={(e) => set("fallback_model", e.target.value)}
            className="mt-1 w-full border border-border bg-background px-3 py-2 text-sm"
          >
            {!GEMINI_FREE_CHAT_MODELS.includes(s.fallback_model) && (
              <option value={s.fallback_model}>Automatisch</option>
            )}
            {GEMINI_FREE_CHAT_MODELS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="text-xs font-medium">Reihenfolge</label>
          <select
            value={s.provider}
            onChange={(e) => set("provider", e.target.value as AiSettings["provider"])}
            className="mt-1 w-full border border-border bg-background px-3 py-2 text-sm"
          >
            <option value="auto">Automatisch</option>
            <option value="groq">Groq zuerst</option>
            <option value="gateway">Gemini zuerst</option>
          </select>
        </div>
      </section>

      <section className="border border-border p-3 space-y-3">
        <h3 className="text-sm font-semibold">Ton und Grenzen</h3>
        <div>
          <label className="text-xs font-medium">Antworttiefe</label>
          <select
            value={s.answer_style}
            onChange={(e) => set("answer_style", e.target.value as AiSettings["answer_style"])}
            className="mt-1 w-full border border-border bg-background px-3 py-2 text-sm"
          >
            <option value="einfach">Kurz</option>
            <option value="normal">Normal</option>
            <option value="experte">Ausführlich</option>
          </select>
        </div>
        <div>
          <label className="text-xs font-medium">
            Kreativität ({s.temperature.toFixed(2)}) — niedrig = nüchterner
          </label>
          <input
            type="range"
            min={0}
            max={1.2}
            step={0.05}
            value={s.temperature}
            onChange={(e) => set("temperature", Number(e.target.value))}
            className="mt-1 w-full"
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-medium">Nachrichten pro Chat</label>
            <input
              type="number"
              min={2}
              max={200}
              value={s.max_messages}
              onChange={(e) => set("max_messages", Number(e.target.value))}
              className="mt-1 w-full border border-border bg-background px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-medium">Anfragen pro Minute</label>
            <input
              type="number"
              min={1}
              max={120}
              value={s.rate_limit_per_min}
              onChange={(e) => set("rate_limit_per_min", Number(e.target.value))}
              className="mt-1 w-full border border-border bg-background px-3 py-2 text-sm"
            />
          </div>
        </div>
        <div>
          <label className="text-xs font-medium">Eigene Regeln</label>
          <textarea
            rows={4}
            placeholder="z. B. Immer auf den Mix-Check verlinken."
            value={s.extra_rules}
            onChange={(e) => set("extra_rules", e.target.value)}
            className="mt-1 w-full border border-border bg-background px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="text-xs font-medium">Gesperrte Themen (eine Zeile pro Thema)</label>
          <textarea
            rows={3}
            placeholder={"Beschaffung / Bezugsquellen\nSynthese-Anleitungen\nRechtsberatung"}
            value={s.blocked_topics}
            onChange={(e) => set("blocked_topics", e.target.value)}
            className="mt-1 w-full border border-border bg-background px-3 py-2 text-sm"
          />
        </div>
      </section>

      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => void save()}
          disabled={busy}
          className="inline-flex items-center gap-2 bg-primary px-4 py-2 text-xs font-semibold uppercase tracking-[0.1em] text-primary-foreground disabled:opacity-50"
        >
          <Save className="h-3.5 w-3.5" /> Veröffentlichen
        </button>
        <button
          onClick={() => void test()}
          disabled={busy}
          className="inline-flex items-center gap-2 border border-border px-4 py-2 text-xs disabled:opacity-50"
        >
          <Bot className="h-3.5 w-3.5" /> Testen
        </button>
        <button
          onClick={() => void load()}
          className="inline-flex items-center gap-2 px-3 py-2 text-xs text-muted-foreground"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Neu laden
        </button>
        <button
          onClick={() => void reset()}
          disabled={busy}
          className="inline-flex items-center gap-2 px-3 py-2 text-xs text-muted-foreground disabled:opacity-50"
        >
          Zurücksetzen
        </button>
      </div>
    </div>
  );
}
