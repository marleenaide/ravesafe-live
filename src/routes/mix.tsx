import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronRight,
  X,
  Sparkles,
  AlertTriangle,
  Phone,
  Syringe,
  ShieldCheck,
  Siren,
  Info,
} from "lucide-react";
import {
  SUBSTANCES,
  overallRisk,
  CATEGORY_LABEL,
  CATEGORY_TO_SUPER,
  SUPER_CATEGORY_LABEL,
  SUPER_CATEGORY_ORDER,
  type Substance,
  type SubstanceCategory,
  type SuperCategory,
} from "@/lib/substances";
import {
  evaluateMix,
  evaluatePair,
  RISK_GRADE_META,
  FLAG_META,
  EVIDENCE_META,
  BASIS_LABEL,
  type RiskGrade,
} from "@/lib/mixEngine";
import { loadRecents, pushRecent, clearRecents } from "@/lib/mixRecents";
import { searchSubstances } from "@/lib/substanceSearch";
import { HARM_REDUCTION } from "@/lib/substances";
import { useRegisterAiContext } from "@/lib/aiContext";
import { DetailGate } from "@/components/DetailGate";
import { DetailLevelSwitch } from "@/components/DetailLevelSwitch";
import { findBaseSubstance, indexedMixPairs } from "@/lib/seoIndex";

export const Route = createFileRoute("/mix")({
  component: MixPage,
  head: () => ({
    meta: [
      { title: "Mischkonsum-Check — RaveSafe" },
      {
        name: "description",
        content:
          "Prüfe Kombinationen aus 2+ Substanzen mit einer Ampel-Bewertung und detaillierten Hinweisen zu Wechselwirkungen.",
      },
      { property: "og:title", content: "Mischkonsum-Check — RaveSafe" },
      {
        property: "og:description",
        content: "Ampel-Risikobewertung für Substanzkombinationen mit Quellen und Erklärungen.",
      },
      { property: "og:url", content: "https://ravesafe.app/mix" },
    ],
    links: [{ rel: "canonical", href: "https://ravesafe.app/mix" }],
  }),
});

/** Häufigste Party-Substanzen als Schnellauswahl (ein Tipp statt Suchen). */
const QUICK_IDS = [
  "mdma",
  "alcohol",
  "cocaine",
  "ketamine",
  "amphetamine",
  "cannabis",
  "lsd",
  "psilocybin",
  "ghb",
  "2cb",
  "nitrous",
  "poppers",
];
/** Medikamente mit gefährlichen Wechselwirkungen. */
const MED_IDS = ["ssri", "lithium", "maoi", "pde5"];

const KNOWN_IDS = new Set(SUBSTANCES.map((s) => s.id));

function MixPage() {
  const [selected, setSelected] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const [recents, setRecents] = useState<string[]>([]);
  // Auswahl in der URL (?s=mdma,alcohol): teilbar, und „Zurück“ verliert nichts.
  const urlLoaded = useRef(false);
  useEffect(() => {
    try {
      const fromUrl = (new URLSearchParams(window.location.search).get("s") ?? "")
        .split(",")
        .map((x) => x.trim())
        .filter((x) => KNOWN_IDS.has(x));
      if (fromUrl.length) setSelected([...new Set(fromUrl)].slice(0, 6));
    } catch {
      /* ignore */
    }
    urlLoaded.current = true;
  }, []);
  useEffect(() => {
    if (!urlLoaded.current) return;
    try {
      const url = new URL(window.location.href);
      if (selected.length) url.searchParams.set("s", selected.join(","));
      else url.searchParams.delete("s");
      window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    } catch {
      /* ignore */
    }
  }, [selected]);
  useEffect(() => {
    setRecents(loadRecents());
    // Autofokus nur auf Desktop — auf Mobile würde sonst sofort die Tastatur aufgehen.
    const desktop =
      typeof window !== "undefined" &&
      window.matchMedia("(min-width: 768px) and (pointer: fine)").matches;
    if (desktop) searchRef.current?.focus({ preventScroll: true });
  }, []);

  const pick = (id: string) => {
    const reachesTwo = selected.length === 1 && !selected.includes(id);
    setSelected((prev) => (prev.includes(id) ? prev : [...prev, id]));
    setRecents(pushRecent(id));
    setQuery("");
    // Auf dem Handy liegt das Ergebnis oberhalb der Liste — beim ersten Ergebnis hinscrollen.
    if (reachesTwo) {
      setTimeout(
        () => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
        50,
      );
    }
  };

  const filtered = useMemo(
    () =>
      searchSubstances(
        SUBSTANCES.filter((s) => !selected.includes(s.id)),
        query,
      ),
    [query, selected],
  );

  const mix = useMemo(() => evaluateMix(selected), [selected]);
  const pairs = mix.pairs;
  const grade: RiskGrade = selected.length >= 2 ? mix.grade : "low";

  // Statistik: ein Mix-Check pro neuer Kombination (nur Risikostufe, keine Substanznamen).
  const trackedMixes = useRef(new Set<string>());
  useEffect(() => {
    if (selected.length < 2) return;
    const key = [...selected].sort().join("+");
    if (trackedMixes.current.has(key)) return;
    const t = setTimeout(() => {
      trackedMixes.current.add(key);
      void import("@/lib/analytics").then((m) => m.trackEvent("mix_check", grade));
    }, 1200);
    return () => clearTimeout(t);
  }, [selected, grade]);
  const gradeMeta = RISK_GRADE_META[grade];
  const overall = overallRisk(selected);

  // KI-Kontext: gewählte Substanzen + höchstes Risiko-Level
  useRegisterAiContext({
    route: "/mix",
    mixSelected:
      selected.length > 0
        ? selected
            .map((id) => SUBSTANCES.find((x) => x.id === id))
            .filter((s): s is Substance => !!s)
            .map((s) => ({ id: s.id, name: s.name }))
        : undefined,
    mixRisk: selected.length >= 2 ? { level: overall.level } : undefined,
  });

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 space-y-6">
      <header className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Mischkonsum-Check</h1>
          <p className="text-muted-foreground mt-1">
            Wähle 2 oder mehr Substanzen — wir zeigen das paarweise Risiko, basierend auf TripSit,
            EMCDDA und Fachliteratur.
          </p>
        </div>
        <DetailLevelSwitch size="sm" />
      </header>

      <DetailGate min="extended">
        <aside className="border border-border/60 bg-card/50 p-5">
          <div className="flex items-start gap-3">
            <Info className="h-5 w-5 text-secondary shrink-0 mt-0.5" />
            <div className="text-sm leading-relaxed space-y-2">
              <h2 className="font-semibold text-foreground">
                Warum ist Mischkonsum besonders riskant?
              </h2>
              <p className="text-muted-foreground">
                Substanzen interagieren oft <strong>nicht additiv</strong>: zwei Dämpfer drücken die
                Atmung stärker als die Summe ihrer Einzelwirkungen, Stimulanzien addieren Hitze und
                Herzlast, und Serotonerge können sich zum Serotonin-Syndrom hochschaukeln.
              </p>
              <DetailGate min="expert">
                <p className="text-muted-foreground">
                  Pharmakologisch entstehen Risiken aus geteilten Rezeptor-Targets (GABA<sub>A</sub>
                  , µ-Opioid, 5-HT<sub>2A</sub>), CYP-Hemmung (Grapefruit, Ritonavir → MDMA),
                  pharmakokinetischen Verschiebungen und konkurrierenden Effekten an
                  Thermoregulation und QT-Intervall.
                </p>
              </DetailGate>
            </div>
          </div>
        </aside>
      </DetailGate>

      {/* Selected */}
      <div ref={resultRef} className="scroll-mt-24 border border-border/60 bg-card/50 p-5">
        <div className="flex flex-wrap items-center gap-2 min-h-[2.5rem]">
          {selected.length === 0 && (
            <span className="text-sm text-muted-foreground">
              Tippe unten auf zwei oder mehr Substanzen.
            </span>
          )}
          {selected.map((id) => {
            const s = SUBSTANCES.find((x) => x.id === id);
            if (!s) return null;
            return (
              <button
                key={id}
                onClick={() => setSelected(selected.filter((x) => x !== id))}
                aria-label={`${s.name} entfernen`}
                className="flex min-h-9 items-center gap-1.5 rounded-full bg-aurora animate-aurora px-3.5 py-1.5 text-sm text-primary-foreground"
              >
                {s.name}
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            );
          })}
          {selected.length > 0 && (
            <button
              type="button"
              onClick={() => setSelected([])}
              className="min-h-9 px-2 text-xs text-muted-foreground underline hover:text-foreground"
            >
              Alle entfernen
            </button>
          )}
        </div>
        {selected.length === 1 && (
          <p className="mt-2 text-sm text-muted-foreground" role="status">
            Wähle noch eine zweite Substanz — dann siehst du die Einstufung.
          </p>
        )}

        {selected.length < 2 && (
          <div className="mt-4 space-y-3">
            <QuickChips
              title="Häufig"
              ids={QUICK_IDS.filter((id) => !selected.includes(id))}
              onPick={pick}
            />
            <QuickChips
              title="Medikamente"
              ids={MED_IDS.filter((id) => !selected.includes(id))}
              onPick={pick}
            />
          </div>
        )}

        {selected.length >= 2 &&
          (() => {
            const selectedSubs = selected
              .map((id) => SUBSTANCES.find((x) => x.id === id))
              .filter((s): s is Substance => !!s);
            const hasOpioid = selectedSubs.some((s) => s.category === "opioid");
            const isCritical = grade === "critical" || grade === "high";
            const isDeadly = grade === "critical";
            const ringColor =
              grade === "critical"
                ? "ring-risk-danger"
                : grade === "high"
                  ? "ring-risk-unsafe"
                  : grade === "moderate"
                    ? "ring-risk-caution"
                    : grade === "low"
                      ? "ring-risk-safe"
                      : "ring-muted-foreground";
            const dotColor =
              grade === "critical"
                ? "bg-risk-danger"
                : grade === "high"
                  ? "bg-risk-unsafe"
                  : grade === "moderate"
                    ? "bg-risk-caution"
                    : grade === "low"
                      ? "bg-risk-safe"
                      : "bg-muted-foreground";
            const RiskIcon = isDeadly ? Siren : isCritical ? AlertTriangle : ShieldCheck;
            return (
              <div className={`mt-5 rounded-2xl border p-5 ${gradeMeta.bg}`}>
                {/* Großer visueller Ampel-Kreis */}
                <div className="flex items-center gap-4">
                  <div
                    className={`relative grid h-20 w-20 shrink-0 place-items-center rounded-full ring-4 ${ringColor}/40 ${
                      isDeadly ? "animate-pulse" : ""
                    }`}
                    aria-hidden="true"
                  >
                    <span className={`absolute inset-2 rounded-full ${dotColor}/30 blur-sm`} />
                    <span
                      className={`relative grid h-12 w-12 place-items-center rounded-full ${dotColor}/90 shadow-lg`}
                    >
                      <RiskIcon className="h-6 w-6 text-background" />
                    </span>
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] uppercase tracking-widest text-muted-foreground">
                      Höchste Einstufung
                    </div>
                    <div
                      className={`text-2xl md:text-3xl font-bold leading-tight ${gradeMeta.color}`}
                    >
                      {gradeMeta.label}
                    </div>
                    <p className="mt-1 text-sm text-foreground/90">{mix.reason}</p>
                  </div>
                </div>

                {/* Interaktions-Flags — mehrere Risikofaktoren sichtbar machen */}
                {mix.flags.length > 0 && (
                  <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Betroffene Systeme">
                    {mix.flags.map((f) => (
                      <li
                        key={f}
                        title={FLAG_META[f].hint}
                        className="inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-background/60 px-2.5 py-1 text-[11px] font-medium"
                      >
                        <span aria-hidden="true">{FLAG_META[f].icon}</span>
                        {FLAG_META[f].label}
                      </li>
                    ))}
                  </ul>
                )}

                <DetailGate min="extended">
                  <p className="mt-3 text-[11px] text-muted-foreground">
                    {EVIDENCE_META[mix.evidence].label} · {EVIDENCE_META[mix.evidence].description}
                    {mix.driver ? ` · Grundlage: ${BASIS_LABEL[mix.driver.basis]}` : ""}
                  </p>
                </DetailGate>

                {grade === "unknown" && (
                  <p className="mt-3 text-xs text-muted-foreground leading-relaxed">
                    {RISK_GRADE_META.unknown.description}
                  </p>
                )}
                {grade === "low" && (
                  <p className="mt-3 text-xs text-muted-foreground leading-relaxed">
                    {RISK_GRADE_META.low.description}
                  </p>
                )}

                {/* Naloxon/112-Banner bei lebensgefährlicher Opioid-Kombination */}
                {isDeadly && hasOpioid && (
                  <div className="mt-4 rounded-xl bg-destructive/15 ring-1 ring-destructive/40 p-3 flex items-start gap-2">
                    <Syringe className="h-4 w-4 mt-0.5 text-destructive shrink-0" />
                    <div className="text-xs leading-relaxed">
                      <div className="font-semibold text-destructive">
                        Opioid-beteiligte Hochrisiko-Kombi.
                      </div>
                      <p className="mt-0.5 text-foreground/90">
                        Atemstillstand möglich. <strong>Naloxon-Nasenspray</strong> bereithalten,
                        niemals allein konsumieren. Bei flacher/aussetzender Atmung sofort{" "}
                        <a href="tel:112" className="underline font-semibold text-destructive">
                          112
                        </a>{" "}
                        rufen — Sanitäter:innen die Kombi offen mitteilen.{" "}
                        <Link to="/notfall" className="underline font-medium">
                          Erste Hilfe ansehen
                        </Link>
                        .
                      </p>
                    </div>
                  </div>
                )}
                {isDeadly && !hasOpioid && (
                  <div className="mt-4 rounded-xl bg-destructive/15 ring-1 ring-destructive/40 p-3 flex items-start gap-2">
                    <Phone className="h-4 w-4 mt-0.5 text-destructive shrink-0" />
                    <div className="text-xs leading-relaxed">
                      <div className="font-semibold text-destructive">
                        Lebensgefährliche Kombination.
                      </div>
                      <p className="mt-0.5 text-foreground/90">
                        Bei Bewusstlosigkeit, Krampf, blauen Lippen, Brustschmerz oder schwerer
                        Verwirrung sofort{" "}
                        <a href="tel:112" className="underline font-semibold text-destructive">
                          112
                        </a>
                        . Erkläre dem Rettungsdienst die Kombi — Schweigepflicht gilt, keine
                        automatische Polizei.{" "}
                        <Link to="/notfall" className="underline font-medium">
                          Erste Hilfe
                        </Link>
                        .
                      </p>
                    </div>
                  </div>
                )}

                {mix.driver &&
                  (grade === "critical" || grade === "high" || grade === "moderate") && (
                    <WhatNow level={mix.driver.legacyLevel} grade={grade} />
                  )}

                <button
                  type="button"
                  onClick={() => {
                    const names = selectedSubs.map((s) => s.name).join(" + ");
                    const prompt = `Im Mischkonsum-Check habe ich gerade ${names} ausgewählt (Einstufung: ${gradeMeta.label}). Erklär mir kurz, worauf ich hier konkret achten muss — keine Dosis-Empfehlung, sondern Mechanismus, Warnzeichen und Safer-Use-Punkte.`;
                    window.dispatchEvent(
                      new CustomEvent("ravesave:open-marlene", { detail: { prompt } }),
                    );
                  }}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-secondary/95 px-3.5 py-1.5 text-xs font-semibold text-secondary-foreground hover:brightness-110 shine"
                >
                  <Sparkles className="h-3.5 w-3.5" /> Marleen dazu fragen
                </button>
              </div>
            );
          })()}
      </div>

      {/* Pair breakdown */}
      {pairs.length > 0 && (
        <div className="border border-border/60 bg-card/50 p-5">
          <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
            <h2 className="font-semibold">Alle Paare</h2>
          </div>
          <ul className="space-y-2">
            {pairs.map((p) => {
              const { a, b } = p;
              const sa = SUBSTANCES.find((s) => s.id === a)!;
              const sb = SUBSTANCES.find((s) => s.id === b)!;
              const meta = RISK_GRADE_META[p.grade];
              return (
                <li key={a + b} className={`rounded-xl border p-3 ${meta.bg}`}>
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="font-medium">
                      <Link to="/substances" search={{ s: a }} className="hover:underline">
                        {sa.name}
                      </Link>
                      <span className="text-muted-foreground"> + </span>
                      <Link to="/substances" search={{ s: b }} className="hover:underline">
                        {sb.name}
                      </Link>
                    </div>
                    <span className={`text-xs font-semibold ${meta.color}`}>{meta.short}</span>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">{p.reason}</p>
                  {p.flags.length > 0 && (
                    <ul className="mt-2 flex flex-wrap gap-1.5">
                      {p.flags.map((f) => (
                        <li
                          key={f}
                          title={FLAG_META[f].hint}
                          className="inline-flex items-center gap-1 rounded-full border border-border/50 bg-background/50 px-2 py-0.5 text-[10px]"
                        >
                          <span aria-hidden="true">{FLAG_META[f].icon}</span>
                          {FLAG_META[f].label}
                        </li>
                      ))}
                    </ul>
                  )}
                  <DetailGate min="extended">
                    {p.mechanism && (
                      <p className="mt-1.5 text-xs text-muted-foreground/80 leading-relaxed border-l-2 border-border pl-2">
                        <span className="font-semibold text-foreground/70">Mechanismus:</span>{" "}
                        {p.mechanism}
                      </p>
                    )}
                  </DetailGate>
                  <DetailGate min="expert">
                    {p.expert && p.expert !== p.mechanism && (
                      <p className="mt-1.5 text-xs text-muted-foreground/80 leading-relaxed border-l-2 border-secondary/60 pl-2">
                        <span className="font-semibold text-secondary">Fachebene:</span> {p.expert}
                      </p>
                    )}
                    <p className="mt-1.5 text-[11px] text-muted-foreground">
                      {EVIDENCE_META[p.evidence].label} · Grundlage: {BASIS_LABEL[p.basis]}
                    </p>
                  </DetailGate>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* Picker — grouped by super category */}
      <div className="border border-border/60 bg-card/50 p-5">
        <input
          ref={searchRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          type="search"
          enterKeyHint="search"
          onKeyDown={(e) => {
            if (e.key === "Enter" && filtered.length > 0) {
              e.preventDefault();
              pick(filtered[0].id);
            }
          }}
          placeholder="Substanz suchen … (auch „Teile“, „Pep“, „Keta“)"
          aria-label="Substanz suchen"
          className="w-full min-h-11 rounded-lg bg-input px-3 py-2 text-base mb-4"
        />
        {recents.filter((id) => !selected.includes(id)).length > 0 && (
          <div className="mb-4">
            <div className="flex items-center justify-between gap-2 mb-2">
              <h2 className="text-[11px] uppercase tracking-widest text-muted-foreground">
                Zuletzt verwendet
              </h2>
              <button
                type="button"
                onClick={() => setRecents(clearRecents())}
                className="text-[11px] text-muted-foreground underline hover:text-foreground"
              >
                Liste leeren
              </button>
            </div>
            <ul className="flex flex-wrap gap-1.5">
              {recents
                .filter((id) => !selected.includes(id))
                .map((id) => {
                  const s = SUBSTANCES.find((x) => x.id === id);
                  if (!s) return null;
                  return (
                    <li key={id}>
                      <button
                        type="button"
                        onClick={() => pick(id)}
                        className="min-h-9 rounded-full border border-border/60 bg-background/60 px-3 py-1.5 text-xs hover:bg-muted/40"
                      >
                        {s.name}
                      </button>
                    </li>
                  );
                })}
            </ul>
          </div>
        )}
        <GroupedPicker items={filtered} onPick={pick} searching={query.trim().length > 0} />
      </div>

      {/* Legend */}
      <div className="border border-border/60 bg-card/50 p-5">
        <h2 className="font-semibold mb-3">Legende</h2>
        <ul className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm">
          {(["critical", "high", "moderate", "low", "unknown"] as RiskGrade[]).map((k) => (
            <li key={k} className={`rounded-lg border px-3 py-2 ${RISK_GRADE_META[k].bg}`}>
              <div className="flex items-center gap-2">
                <span className={`font-semibold ${RISK_GRADE_META[k].color}`}>
                  {RISK_GRADE_META[k].label}
                </span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground leading-snug">
                {RISK_GRADE_META[k].description}
              </p>
            </li>
          ))}
        </ul>
      </div>

      <MixPairIndex />
    </div>
  );
}

/** Crawlbare Liste aller Kombinationsseiten (/mix/a-b). */
function MixPairIndex() {
  const pairs = indexedMixPairs();
  return (
    <details className="border border-border/60 bg-card/50 p-5">
      <summary className="cursor-pointer font-semibold">
        Alle {pairs.length} Kombinationen im Detail
      </summary>
      <ul className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs">
        {pairs.map((p) => (
          <li key={p.slug}>
            <Link
              to="/mix/$pair"
              params={{ pair: p.slug }}
              className="text-muted-foreground hover:text-foreground hover:underline"
            >
              {findBaseSubstance(p.a)?.name} + {findBaseSubstance(p.b)?.name}
            </Link>
          </li>
        ))}
      </ul>
    </details>
  );
}

function GroupedPicker({
  items,
  onPick,
  searching,
}: {
  items: Substance[];
  onPick: (id: string) => void;
  searching: boolean;
}) {
  const [openSuper, setOpenSuper] = useState<Record<string, boolean>>({});
  const [openCat, setOpenCat] = useState<Record<string, boolean>>({});

  const tree = useMemo(() => {
    const t: Partial<Record<SuperCategory, Partial<Record<SubstanceCategory, Substance[]>>>> = {};
    for (const s of items) {
      const sup = CATEGORY_TO_SUPER[s.category];
      const supBucket = (t[sup] ??= {});
      (supBucket[s.category] ??= []).push(s);
    }
    return t;
  }, [items]);

  return (
    <div className="space-y-1.5 max-h-[480px] overflow-auto pr-1">
      {SUPER_CATEGORY_ORDER.map((sup) => {
        const cats = tree[sup];
        if (!cats) return null;
        const count = Object.values(cats).reduce((n, arr) => n + (arr?.length ?? 0), 0);
        const isOpen = searching || !!openSuper[sup];
        return (
          <div key={sup} className="rounded-xl border border-border/40 overflow-hidden">
            <button
              onClick={() => setOpenSuper((p) => ({ ...p, [sup]: !p[sup] }))}
              aria-expanded={isOpen}
              className="w-full flex items-center justify-between gap-2 px-3 py-2 hover:bg-muted/30 transition"
            >
              <div className="flex items-center gap-2">
                <ChevronRight
                  className={`h-4 w-4 transition-transform ${isOpen ? "rotate-90" : ""}`}
                />
                <span className="text-sm font-semibold">{SUPER_CATEGORY_LABEL[sup]}</span>
              </div>
              <span className="text-[10px] tabular-nums text-muted-foreground rounded-full bg-muted/50 px-2 py-0.5">
                {count}
              </span>
            </button>
            {isOpen && (
              <div className="px-2 pb-2 space-y-1.5">
                {(Object.entries(cats) as [SubstanceCategory, Substance[]][]).map(([cat, list]) => {
                  const catOpen = searching || !!openCat[cat];
                  return (
                    <div key={cat} className="rounded-lg bg-background/30">
                      <button
                        onClick={() => setOpenCat((p) => ({ ...p, [cat]: !p[cat] }))}
                        aria-expanded={catOpen}
                        className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 hover:bg-muted/30 transition"
                      >
                        <div className="flex items-center gap-1.5">
                          <ChevronRight
                            className={`h-3.5 w-3.5 transition-transform ${catOpen ? "rotate-90" : ""}`}
                          />
                          <span className="text-xs font-medium">{CATEGORY_LABEL[cat]}</span>
                        </div>
                        <span className="text-[10px] tabular-nums text-muted-foreground">
                          {list.length}
                        </span>
                      </button>
                      {catOpen && (
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-1.5 p-2 pt-1">
                          {list.map((s) => (
                            <button
                              key={s.id}
                              onClick={() => onPick(s.id)}
                              className="min-h-10 text-left rounded-lg bg-background/60 border border-border/40 px-2.5 py-2 hover:bg-muted/40 transition"
                            >
                              <div className="text-xs font-medium truncate">{s.name}</div>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
      {items.length === 0 && (
        <div className="text-sm text-muted-foreground text-center py-6 space-y-1">
          <p>Nichts gefunden.</p>
          <p className="text-xs">
            Szene-Namen wie „Teile“, „Pep“ oder „Keta“ gehen auch — oder{" "}
            <Link to="/chat" className="underline">
              frag Marleen
            </Link>
            .
          </p>
        </div>
      )}
    </div>
  );
}

function QuickChips({
  title,
  ids,
  onPick,
}: {
  title: string;
  ids: string[];
  onPick: (id: string) => void;
}) {
  const items = ids
    .map((id) => SUBSTANCES.find((s) => s.id === id))
    .filter((s): s is Substance => !!s);
  if (items.length === 0) return null;
  return (
    <div>
      <h2 className="mb-1.5 text-[11px] uppercase tracking-widest text-muted-foreground">
        {title}
      </h2>
      <ul className="flex flex-wrap gap-1.5">
        {items.map((s) => (
          <li key={s.id}>
            <button
              type="button"
              onClick={() => onPick(s.id)}
              className="min-h-10 rounded-full border border-border/70 bg-background/70 px-3.5 text-sm hover:border-primary/60 hover:bg-muted/40"
            >
              {s.name.replace(/\s*\(.*\)$/, "")}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Konkrete nächste Schritte zur Einstufung (Warnzeichen → 112, Safer Use). */
function WhatNow({ level, grade }: { level: keyof typeof HARM_REDUCTION; grade: RiskGrade }) {
  const hr = HARM_REDUCTION[level];
  if (!hr) return null;
  const signs = grade === "moderate" ? hr.warningSigns.slice(0, 3) : hr.abort.slice(0, 3);
  const tips = (grade === "critical" ? hr.actions : hr.waiting).slice(0, 3);
  return (
    <details className="mt-4 rounded-xl border border-border/60 bg-background/50 p-3 text-sm" open>
      <summary className="cursor-pointer font-semibold">Was heißt das jetzt für mich?</summary>
      <p className="mt-2 text-muted-foreground">{hr.intent}</p>
      {signs.length > 0 && (
        <>
          <h3 className="mt-3 text-xs font-semibold uppercase tracking-wider text-destructive">
            {grade === "moderate" ? "Warnzeichen" : "Sofort 112, wenn …"}
          </h3>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            {signs.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </>
      )}
      {tips.length > 0 && (
        <>
          <h3 className="mt-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {grade === "critical" ? "Was du tun kannst" : "Safer Use"}
          </h3>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            {tips.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </>
      )}
    </details>
  );
}
