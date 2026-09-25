import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  Download,
  Globe2,
  Info,
  RefreshCw,
  Smartphone,
  TrendingDown,
  TrendingUp,
  Minus,
  Sparkles,
} from "lucide-react";
import {
  adminGetAnalytics,
  type AnalyticsPeriod,
  type AnalyticsResult,
} from "@/lib/adminAnalytics.functions";

const PERIODS: { id: AnalyticsPeriod; label: string; prevLabel: string }[] = [
  { id: "today", label: "Heute", prevLabel: "gestern bis zur selben Uhrzeit" },
  { id: "7d", label: "7 Tage", prevLabel: "die 7 Tage davor" },
  { id: "30d", label: "30 Tage", prevLabel: "die 30 Tage davor" },
  { id: "90d", label: "90 Tage", prevLabel: "die 90 Tage davor" },
  { id: "all", label: "Gesamt", prevLabel: "" },
];

/** Definitionen – im UI als Tooltip und unten als Liste sichtbar. */
const DEF = {
  visitors:
    "Eindeutige Besucher pro Kalendertag (Europe/Berlin), über die Tage des Zeitraums summiert. Die Kennung ist ein täglich wechselnder, anonymer Hash (IP + Browser, nicht gespeichert). Wer an 3 Tagen kommt, zählt 3-mal.",
  visits:
    "Besuch = Folge von Seitenaufrufen derselben Tageskennung ohne Pause von mehr als 30 Minuten.",
  views: "Jeder Aufruf einer Seite (auch Seitenwechsel innerhalb der App).",
  ppv: "Seitenaufrufe geteilt durch Besuche.",
  bounce: "Anteil der Besuche mit genau einem Seitenaufruf.",
  duration:
    "Durchschnittliche Zeit zwischen erstem und letztem Aufruf – nur Besuche mit mindestens 2 Aufrufen (die Verweildauer auf der letzten Seite ist nicht messbar).",
  returning:
    "Seit 25.09.2026 nicht mehr messbar: Die Kennung wechselt täglich, Besuche verschiedener Tage lassen sich bewusst nicht verknüpfen. Der Wert bezieht sich nur auf ältere Daten mit dauerhafter Kennung (Besucher, die an ≥ 2 Tagen im Zeitraum kamen).",
  sources:
    "Herkunft des ersten Aufrufs eines Besuchs: Suche (Google, Bing, DuckDuckGo …), Social (Instagram, Reddit, TikTok …), Verweis (andere Websites), Direkt (kein Referrer, Lesezeichen, App, eigene Domains).",
  excluded:
    "Nicht mitgezählt: Admin-Browser und -Sitzungen, automatisierte Tests, Vorschau-Umgebungen (Lovable, Vercel-Preview, localhost) und erkannte Bots/Crawler. Die Daten bleiben markiert gespeichert.",
  devices:
    "Grobe Geräteklasse aus dem User-Agent (Handy/Tablet/Desktop); erst seit 25.09.2026 erfasst, ältere Besuche = unbekannt.",
  countries: "Land laut Vercel-Geo-Header (keine IP-Speicherung), gezählt als Besucher.",
};

const SOURCE_LABEL: Record<string, string> = {
  search: "Suche (organisch)",
  social: "Social Media",
  referral: "Verweise",
  direct: "Direkt",
};
const DEVICE_LABEL: Record<string, string> = {
  mobile: "Handy",
  tablet: "Tablet",
  desktop: "Desktop",
  unbekannt: "Unbekannt (vor 25.09.)",
};

const COUNTRY_NAMES: Record<string, string> = {
  DE: "Deutschland",
  AT: "Österreich",
  CH: "Schweiz",
  NL: "Niederlande",
  FR: "Frankreich",
  IT: "Italien",
  ES: "Spanien",
  GB: "Vereinigtes Königreich",
  US: "USA",
  PL: "Polen",
  CZ: "Tschechien",
  BE: "Belgien",
  DK: "Dänemark",
  SE: "Schweden",
  "??": "Unbekannt",
};

const nf = (n: number, d = 0) =>
  n.toLocaleString("de-DE", { maximumFractionDigits: d, minimumFractionDigits: d });
const pct = (n: number) => `${nf(n * 100, 1)} %`;
const dur = (s: number) =>
  s >= 60 ? `${Math.floor(s / 60)} min ${Math.round(s % 60)} s` : `${Math.round(s)} s`;
const dayLabel = (d: string) =>
  new Date(d + "T12:00:00Z").toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit" });

function derived(r: AnalyticsResult) {
  const t = r.totals;
  return {
    visitors: t.visitors,
    visits: t.visits,
    views: t.views,
    ppv: t.visits ? t.views / t.visits : 0,
    bounce: t.visits ? t.bounces / t.visits : 0,
    duration: t.avg_visit_seconds,
  };
}

function Tip({ text }: { text: string }) {
  return (
    <span
      className="inline-flex align-middle text-muted-foreground cursor-help"
      title={text}
      aria-label={text}
    >
      <Info className="h-3.5 w-3.5" />
    </span>
  );
}

function Delta({
  cur,
  prev,
  invert = false,
}: {
  cur: number;
  prev: number | null;
  invert?: boolean;
}) {
  if (prev === null) return null;
  if (prev === 0 && cur === 0) return <span className="text-xs text-muted-foreground">±0</span>;
  if (prev === 0) return <span className="text-xs text-muted-foreground">neu</span>;
  const ch = (cur - prev) / prev;
  const good = invert ? ch < 0 : ch > 0;
  const Icon = Math.abs(ch) < 0.005 ? Minus : ch > 0 ? TrendingUp : TrendingDown;
  return (
    <span
      className={`inline-flex items-center gap-0.5 text-xs ${Math.abs(ch) < 0.005 ? "text-muted-foreground" : good ? "text-emerald-400" : "text-rose-400"}`}
      title={`Vorperiode: ${nf(prev, prev % 1 ? 2 : 0)}`}
    >
      <Icon className="h-3 w-3" />
      {ch > 0 ? "+" : ""}
      {nf(ch * 100, 1)} %
    </span>
  );
}

function Kpi({
  label,
  value,
  tip,
  cur,
  prev,
  invert,
}: {
  label: string;
  value: string;
  tip: string;
  cur: number;
  prev: number | null;
  invert?: boolean;
}) {
  return (
    <div className="border border-border/60 bg-card/50 p-3 space-y-1">
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
        {label} <Tip text={tip} />
      </div>
      <div className="text-2xl font-semibold tabular-nums">{value}</div>
      <Delta cur={cur} prev={prev} invert={invert} />
    </div>
  );
}

function Table({
  title,
  tip,
  cols,
  rows,
  empty = "Keine Daten im Zeitraum.",
}: {
  title: string;
  tip?: string;
  cols: string[];
  rows: (string | number)[][];
  empty?: string;
}) {
  return (
    <section className="border border-border/60 bg-card/50 p-3">
      <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
        {title} {tip && <Tip text={tip} />}
      </h3>
      {rows.length === 0 ? (
        <p className="text-xs text-muted-foreground">{empty}</p>
      ) : (
        <table className="w-full text-xs">
          <thead>
            <tr className="text-muted-foreground">
              {cols.map((c, i) => (
                <th key={c} className={`pb-1 font-medium ${i === 0 ? "text-left" : "text-right"}`}>
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="border-t border-border/30">
                {r.map((c, j) => (
                  <td
                    key={j}
                    className={`py-1 ${j === 0 ? "text-left break-all pr-2" : "text-right tabular-nums"}`}
                  >
                    {typeof c === "number" ? nf(c) : c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

function Trend({ daily }: { daily: AnalyticsResult["daily"] }) {
  const [metric, setMetric] = useState<"visitors" | "visits" | "views">("visitors");
  const data = daily.length > 120 ? daily.slice(-120) : daily;
  const max = Math.max(1, ...data.map((d) => d[metric]));
  const W = 720;
  const H = 160;
  const bw = W / Math.max(1, data.length);
  return (
    <section className="border border-border/60 bg-card/50 p-3">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">
          Tagesverlauf{" "}
          {daily.length > 120 && (
            <span className="font-normal text-muted-foreground">(letzte 120 Tage)</span>
          )}
        </h3>
        <div className="flex gap-1 text-xs">
          {(["visitors", "visits", "views"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMetric(m)}
              className={`rounded-full px-2.5 py-1 ${metric === m ? "bg-primary text-primary-foreground" : "bg-muted/40"}`}
            >
              {m === "visitors" ? "Besucher" : m === "visits" ? "Besuche" : "Seitenaufrufe"}
            </button>
          ))}
        </div>
      </div>
      <svg
        viewBox={`0 0 ${W} ${H + 18}`}
        className="w-full h-auto"
        role="img"
        aria-label="Tagesverlauf"
      >
        {data.map((d, i) => {
          const h = (d[metric] / max) * H;
          return (
            <g key={d.day}>
              <rect
                x={i * bw + bw * 0.12}
                y={H - h}
                width={Math.max(1, bw * 0.76)}
                height={h}
                className="fill-primary/80"
              >
                <title>{`${dayLabel(d.day)}: ${nf(d.visitors)} Besucher · ${nf(d.visits)} Besuche · ${nf(d.views)} Aufrufe`}</title>
              </rect>
              {(data.length <= 14 || i % Math.ceil(data.length / 10) === 0) && (
                <text
                  x={i * bw + bw / 2}
                  y={H + 13}
                  textAnchor="middle"
                  className="fill-muted-foreground text-[9px]"
                >
                  {dayLabel(d.day)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <p className="mt-1 text-[11px] text-muted-foreground">Maximum: {nf(max)} pro Tag</p>
    </section>
  );
}

type Res = Awaited<ReturnType<typeof adminGetAnalytics>>;

function toCsv(res: Extract<Res, { authRequired: false }>): string {
  const c = res.current;
  const p = res.previous;
  const dc = derived(c);
  const dp = p ? derived(p) : null;
  const rows: (string | number)[][] = [
    ["Abschnitt", "Schlüssel", "Kennzahl", "Wert", "Vorperiode"],
    ["Meta", "Zeitraum", "von", c.from, p?.from ?? ""],
    ["Meta", "Zeitraum", "bis", c.to, p?.to ?? ""],
    ["Meta", "Filter", "interne/Bot-Zugriffe mitgezählt", res.includeInternal ? "ja" : "nein", ""],
  ];
  const kpis: [string, keyof ReturnType<typeof derived>][] = [
    ["Besucher (Tages-eindeutig)", "visitors"],
    ["Besuche", "visits"],
    ["Seitenaufrufe", "views"],
    ["Seiten pro Besuch", "ppv"],
    ["Absprungrate", "bounce"],
    ["Ø Besuchsdauer (s)", "duration"],
  ];
  for (const [label, k] of kpis)
    rows.push(["Kennzahlen", k, label, round(dc[k]), dp ? round(dp[k]) : ""]);
  rows.push([
    "Kennzahlen",
    "returning_legacy",
    "Wiederkehrend (nur Altdaten)",
    c.totals.returning_legacy,
    p?.totals.returning_legacy ?? "",
  ]);
  rows.push([
    "Ausgeschlossen",
    "internal",
    "Interne Aufrufe",
    c.excluded.internal,
    p?.excluded.internal ?? "",
  ]);
  rows.push(["Ausgeschlossen", "bot", "Bot-Aufrufe", c.excluded.bot, p?.excluded.bot ?? ""]);
  for (const s of ["search", "social", "referral", "direct"] as const)
    rows.push(["Quellen", s, "Besuche", c.sources[s] ?? 0, p ? (p.sources[s] ?? 0) : ""]);
  for (const r of c.referrers) rows.push(["Top-Verweise", r.host, r.source, r.visits, ""]);
  for (const r of c.pages)
    rows.push(["Top-Seiten", r.path, "Aufrufe / Besucher", r.views, r.visitors]);
  for (const r of c.substance_pages)
    rows.push(["Substanzseiten", r.path, "Aufrufe / Besucher", r.views, r.visitors]);
  for (const r of c.mix_pages)
    rows.push(["Mix-Seiten", r.path, "Aufrufe / Besucher", r.views, r.visitors]);
  for (const r of c.countries) rows.push(["Länder", r.country, "Besucher", r.visitors, ""]);
  for (const [k, v] of Object.entries(c.devices)) rows.push(["Geräte", k, "Besuche", v, ""]);
  for (const [k, v] of Object.entries(c.features))
    if (typeof v === "number")
      rows.push([
        "Funktionen",
        k,
        "Anzahl",
        v,
        p ? ((p.features as unknown as Record<string, number>)[k] ?? "") : "",
      ]);
  for (const d of c.daily)
    rows.push([
      "Tagesverlauf",
      d.day,
      "Besucher / Besuche / Aufrufe",
      `${d.visitors} / ${d.visits} / ${d.views}`,
      "",
    ]);
  return rows
    .map((r) =>
      r
        .map((v) => (/[;"\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v)))
        .join(";"),
    )
    .join("\n");
}
function round(n: number) {
  return Math.round(n * 1000) / 1000;
}

export function AdminStatsTab() {
  const [period, setPeriod] = useState<AnalyticsPeriod>("30d");
  const [includeInternal, setIncludeInternal] = useState(false);
  const [res, setRes] = useState<Res | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setErr(null);
    try {
      setRes(await adminGetAnalytics({ data: { period, includeInternal } }));
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Statistik konnte nicht geladen werden.");
    } finally {
      setLoading(false);
    }
  }, [period, includeInternal]);

  useEffect(() => {
    void load();
  }, [load]);

  const ok = res && !res.authRequired ? res : null;
  const cur = ok ? derived(ok.current) : null;
  const prev = ok?.previous ? derived(ok.previous) : null;
  const periodMeta = PERIODS.find((p) => p.id === period)!;

  const sources = useMemo(() => {
    if (!ok) return [];
    const total = Object.values(ok.current.sources).reduce((a, b) => a + (b ?? 0), 0) || 1;
    return (["search", "social", "referral", "direct"] as const).map((k) => ({
      k,
      n: ok.current.sources[k] ?? 0,
      prev: ok.previous ? (ok.previous.sources[k] ?? 0) : null,
      share: (ok.current.sources[k] ?? 0) / total,
    }));
  }, [ok]);

  const downloadCsv = () => {
    if (!ok) return;
    const blob = new Blob(["\ufeff" + toCsv(ok)], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `ravesafe-statistik-${period}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <BarChart3 className="h-5 w-5" /> Statistik
          </h2>
          <p className="text-xs text-muted-foreground">
            Cookielos und datensparsam. Nur echte Besucher – ohne Admin, Tests, Previews und Bots
            {!includeInternal ? "" : " (Filter aus: alles mitgezählt)"}.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div
            className="flex rounded-full bg-muted/40 p-0.5 text-xs"
            role="group"
            aria-label="Zeitraum"
          >
            {PERIODS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPeriod(p.id)}
                aria-pressed={period === p.id}
                className={`rounded-full px-3 py-1.5 ${period === p.id ? "bg-primary text-primary-foreground" : ""}`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <label
            className="flex items-center gap-1.5 text-xs text-muted-foreground"
            title={DEF.excluded}
          >
            <input
              type="checkbox"
              checked={includeInternal}
              onChange={(e) => setIncludeInternal(e.target.checked)}
            />
            Interne/Bots mitzählen
          </label>
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-1 rounded-full bg-muted/40 px-3 py-1.5 text-xs"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> Aktualisieren
          </button>
          <button
            type="button"
            onClick={downloadCsv}
            disabled={!ok}
            className="inline-flex items-center gap-1 rounded-full bg-secondary px-3 py-1.5 text-xs text-secondary-foreground disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" /> CSV-Export
          </button>
        </div>
      </header>

      {err && <p className="text-sm text-destructive">{err}</p>}
      {res?.authRequired && (
        <p className="text-sm text-destructive">Bitte erneut als Admin anmelden.</p>
      )}
      {loading && !ok && <p className="text-sm text-muted-foreground">Lade Statistik …</p>}

      {ok && cur && (
        <>
          <p className="text-xs text-muted-foreground">
            Zeitraum: {new Date(ok.current.from).toLocaleString("de-DE")} –{" "}
            {new Date(ok.current.to).toLocaleString("de-DE")}
            {ok.previous && <> · Vergleich mit {periodMeta.prevLabel}</>}
          </p>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            <Kpi
              label="Besucher"
              value={nf(cur.visitors)}
              tip={DEF.visitors}
              cur={cur.visitors}
              prev={prev?.visitors ?? null}
            />
            <Kpi
              label="Besuche"
              value={nf(cur.visits)}
              tip={DEF.visits}
              cur={cur.visits}
              prev={prev?.visits ?? null}
            />
            <Kpi
              label="Seitenaufrufe"
              value={nf(cur.views)}
              tip={DEF.views}
              cur={cur.views}
              prev={prev?.views ?? null}
            />
            <Kpi
              label="Seiten / Besuch"
              value={nf(cur.ppv, 2)}
              tip={DEF.ppv}
              cur={cur.ppv}
              prev={prev?.ppv ?? null}
            />
            <Kpi
              label="Absprungrate"
              value={pct(cur.bounce)}
              tip={DEF.bounce}
              cur={cur.bounce}
              prev={prev?.bounce ?? null}
              invert
            />
            <Kpi
              label="Ø Besuchsdauer"
              value={dur(cur.duration)}
              tip={DEF.duration}
              cur={cur.duration}
              prev={prev?.duration ?? null}
            />
          </div>

          <div className="grid gap-2 text-xs text-muted-foreground sm:grid-cols-2">
            <p className="border border-border/60 bg-card/30 p-2">
              <strong className="text-foreground">Wiederkehrende Besucher:</strong>{" "}
              {ok.current.totals.legacy_visitors > 0
                ? `${nf(ok.current.totals.returning_legacy)} von ${nf(ok.current.totals.legacy_visitors)} (nur Altdaten bis 25.09.2026)`
                : "nicht messbar (datensparsame Tageskennung)"}{" "}
              <Tip text={DEF.returning} />
            </p>
            <p className="border border-border/60 bg-card/30 p-2">
              <strong className="text-foreground">Ausgeschlossen:</strong>{" "}
              {nf(ok.current.excluded.internal)} interne und {nf(ok.current.excluded.bot)}{" "}
              Bot-Aufrufe {includeInternal && "(werden gerade mitgezählt)"}{" "}
              <Tip text={DEF.excluded} />
            </p>
          </div>

          <Trend daily={ok.current.daily} />

          <section className="border border-border/60 bg-card/50 p-3">
            <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
              <Globe2 className="h-4 w-4" /> Traffic-Quellen <Tip text={DEF.sources} />
            </h3>
            <div className="grid gap-2 sm:grid-cols-4">
              {sources.map((s) => (
                <div key={s.k} className="bg-muted/20 p-2">
                  <div className="text-xs text-muted-foreground">{SOURCE_LABEL[s.k]}</div>
                  <div className="text-lg font-semibold tabular-nums">
                    {nf(s.n)}{" "}
                    <span className="text-xs font-normal text-muted-foreground">
                      ({pct(s.share)})
                    </span>
                  </div>
                  <Delta cur={s.n} prev={s.prev} />
                </div>
              ))}
            </div>
          </section>

          <div className="grid gap-3 lg:grid-cols-2">
            <Table
              title="Top-Verweise (Suche, Social, Websites)"
              cols={["Domain", "Art", "Besuche"]}
              rows={ok.current.referrers.map((r) => [
                r.host,
                SOURCE_LABEL[r.source] ?? r.source,
                r.visits,
              ])}
            />
            <Table
              title="Top-Seiten"
              cols={["Seite", "Aufrufe", "Besucher"]}
              rows={ok.current.pages.slice(0, 20).map((r) => [r.path, r.views, r.visitors])}
            />
            <Table
              title="Top-Substanzseiten"
              cols={["Seite", "Aufrufe", "Besucher"]}
              rows={ok.current.substance_pages.map((r) => [
                r.path.replace("/substances/", ""),
                r.views,
                r.visitors,
              ])}
              empty="Noch keine Aufrufe der neuen Substanzseiten im Zeitraum."
            />
            <Table
              title="Top-Mix-Seiten"
              cols={["Kombination", "Aufrufe", "Besucher"]}
              rows={ok.current.mix_pages.map((r) => [
                r.path.replace("/mix/", ""),
                r.views,
                r.visitors,
              ])}
              empty="Noch keine Aufrufe der neuen Mix-Seiten im Zeitraum."
            />
            <Table
              title="Einstiegsseiten"
              cols={["Seite", "Besuche"]}
              rows={ok.current.entry_pages.map((r) => [r.path, r.visits])}
            />
            <Table
              title="Länder"
              tip={DEF.countries}
              cols={["Land", "Besucher"]}
              rows={ok.current.countries.map((r) => [
                `${COUNTRY_NAMES[r.country] ?? r.country} (${r.country})`,
                r.visitors,
              ])}
            />
            <Table
              title="Geräte"
              tip={DEF.devices}
              cols={["Gerät", "Besuche"]}
              rows={Object.entries(ok.current.devices)
                .sort((a, b) => b[1] - a[1])
                .map(([k, v]) => [DEVICE_LABEL[k] ?? k, v])}
            />
            <section className="border border-border/60 bg-card/50 p-3">
              <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
                <Sparkles className="h-4 w-4" /> Funktionsnutzung
                <Tip text="Ereignisse aus der App (ohne interne/Bot-Zugriffe). Chat-, Mix-Check- und Sprach-Ereignisse werden erst seit 25.09.2026 erfasst; davor nur Seitenaufrufe." />
              </h3>
              <table className="w-full text-xs">
                <tbody>
                  {(
                    [
                      ["Marleen-Chat: Nachrichten", "marleen_chat"],
                      ["Marleen-Chat: Besucher mit Nachricht", "marleen_chat_visitors"],
                      ["Chat-Seite aufgerufen", "chat_page_views"],
                      ["Mix-Checks durchgeführt", "mix_check"],
                      ["Mix-Seiten aufgerufen", "mix_page_views"],
                      ["Akut-Hilfe aufgerufen", "akut_page_views"],
                      ["Akut-Coach-Anfragen", "akut_coach"],
                      ["Sprachmodus gestartet", "voice_start"],
                      ["App installiert (PWA)", "pwa_installed"],
                      ["App-Starts (installiert)", "pwa_standalone_open"],
                    ] as const
                  ).map(([label, k]) => (
                    <tr key={k} className="border-t border-border/30">
                      <td className="py-1">{label}</td>
                      <td className="py-1 text-right tabular-nums">{nf(ok.current.features[k])}</td>
                      <td className="py-1 pl-2 text-right">
                        <Delta
                          cur={ok.current.features[k]}
                          prev={ok.previous ? ok.previous.features[k] : null}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </div>

          <details className="border border-border/60 bg-card/30 p-3 text-xs">
            <summary className="cursor-pointer font-semibold">
              <Smartphone className="mr-1 inline h-3.5 w-3.5" /> Definitionen & Messmethode
            </summary>
            <dl className="mt-2 space-y-1.5 text-muted-foreground">
              {(
                [
                  ["Besucher", DEF.visitors],
                  ["Besuche", DEF.visits],
                  ["Seitenaufrufe", DEF.views],
                  ["Seiten pro Besuch", DEF.ppv],
                  ["Absprungrate", DEF.bounce],
                  ["Ø Besuchsdauer", DEF.duration],
                  ["Wiederkehrende", DEF.returning],
                  ["Quellen", DEF.sources],
                  ["Ausgeschlossen", DEF.excluded],
                  ["Geräte", DEF.devices],
                  ["Länder", DEF.countries],
                ] as const
              ).map(([k, v]) => (
                <div key={k}>
                  <dt className="inline font-medium text-foreground">{k}: </dt>
                  <dd className="inline">{v}</dd>
                </div>
              ))}
              <div>
                Aufrufe ohne JavaScript (z. B. einfache Crawler) werden nicht erfasst. Crawler, die
                JavaScript ausführen, werden ab 25.09.2026 am User-Agent erkannt; ältere Daten
                können vereinzelt Bots enthalten. Zeiten und Tage: Europe/Berlin.
              </div>
            </dl>
          </details>
        </>
      )}
    </div>
  );
}
