import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Search,
  ShieldAlert,
  Clock,
  OctagonAlert,
  Activity,
  ListChecks,
  ExternalLink,
  Pill,
  ChevronRight,
} from "lucide-react";
import {
  SUBSTANCES,
  CATEGORY_LABEL,
  CATEGORY_TO_SUPER,
  SUPER_CATEGORY_LABEL,
  SUPER_CATEGORY_ORDER,
  RISK_META,
  HARM_REDUCTION,
  assessPair,
  explainRisk,
  type RiskLevel,
  type SubstanceCategory,
  type SuperCategory,
  type Substance,
} from "@/lib/substances";
import { loadProfile, getDetailLevel, type DetailLevel } from "@/lib/profile";

export const Route = createFileRoute("/risks")({
  component: RisksPage,
  head: () => ({
    meta: [
      { title: "Risiko-Übersicht — RaveSafe" },
      {
        name: "description",
        content:
          "Alle Mischkonsum-Risiken pro Substanz auf einen Blick — gefiltert nach Kategorie und Risikostufe.",
      },
      { property: "og:title", content: "Risiko-Übersicht — RaveSafe" },
      {
        property: "og:description",
        content: "Wechselwirkungen pro Substanz, sortiert nach Risikostufe.",
      },
      { property: "og:url", content: "https://ravesafe.app/risks" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "canonical", href: "https://ravesafe.app/risks" }],
  }),
});

// Sortierung von höchstem zu niedrigstem Risiko
const RISK_ORDER: RiskLevel[] = ["danger", "unsafe", "caution", "unknown", "synergy", "safe"];

function RisksPage() {
  const [selectedId, setSelectedId] = useState<string>(SUBSTANCES[0]?.id ?? "");
  const [query, setQuery] = useState("");
  const [catFilter, setCatFilter] = useState<SubstanceCategory | "all">("all");
  const [riskFilter, setRiskFilter] = useState<RiskLevel | "all">("all");
  const [mobileSuper, setMobileSuper] = useState<SuperCategory | "all">("all");
  const [openSuper, setOpenSuper] = useState<Record<string, boolean>>({});
  const [openCat, setOpenCat] = useState<Record<string, boolean>>({});
  const [profileDetail, setProfileDetail] = useState<DetailLevel>("lay");
  const [detail, setDetail] = useState<DetailLevel>("lay");
  const resultsRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const d = getDetailLevel(loadProfile());
    setProfileDetail(d);
    setDetail(d);
  }, []);

  const selected = SUBSTANCES.find((s) => s.id === selectedId);

  const substanceList = useMemo(() => {
    const q = query.toLowerCase().trim();
    return SUBSTANCES.filter(
      (s) =>
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.aliases.some((a) => a.toLowerCase().includes(q)),
    );
  }, [query]);

  const substanceTree = useMemo(() => {
    const tree: Partial<Record<SuperCategory, Partial<Record<SubstanceCategory, Substance[]>>>> =
      {};
    for (const substance of substanceList) {
      const superCategory = CATEGORY_TO_SUPER[substance.category];
      const superBucket = (tree[superCategory] ??= {});
      (superBucket[substance.category] ??= []).push(substance);
    }
    return tree;
  }, [substanceList]);

  const searching = query.trim().length > 0;

  const mobileSubstances = useMemo(
    () =>
      substanceList.filter(
        (substance) =>
          mobileSuper === "all" || CATEGORY_TO_SUPER[substance.category] === mobileSuper,
      ),
    [mobileSuper, substanceList],
  );

  function selectSubstance(id: string, moveToResults = false) {
    setSelectedId(id);
    if (moveToResults) {
      window.requestAnimationFrame(() =>
        resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
      );
    }
  }

  // Alle Paarungen für die gewählte Substanz
  const pairings = useMemo(() => {
    if (!selected) return [];
    return SUBSTANCES.filter((s) => s.id !== selected.id)
      .map((other) => ({
        other,
        risk: assessPair(selected.id, other.id),
      }))
      .sort((a, b) => {
        const ra = RISK_ORDER.indexOf(a.risk.level);
        const rb = RISK_ORDER.indexOf(b.risk.level);
        if (ra !== rb) return ra - rb;
        return a.other.name.localeCompare(b.other.name);
      });
  }, [selected]);

  // Gruppiert nach Risiko-Level (für die "Hotspots"-Ansicht)
  const grouped = useMemo(() => {
    const g: Record<RiskLevel, typeof pairings> = {
      danger: [],
      unsafe: [],
      caution: [],
      unknown: [],
      synergy: [],
      safe: [],
    };
    for (const p of pairings) {
      if (catFilter !== "all" && p.other.category !== catFilter) continue;
      if (riskFilter !== "all" && p.risk.level !== riskFilter) continue;
      g[p.risk.level].push(p);
    }
    return g;
  }, [pairings, catFilter, riskFilter]);

  const cats = Array.from(new Set(SUBSTANCES.map((s) => s.category)));

  // Counts pro Risiko-Level für die Zusammenfassung
  const counts = useMemo(() => {
    const c: Record<RiskLevel, number> = {
      danger: 0,
      unsafe: 0,
      caution: 0,
      unknown: 0,
      synergy: 0,
      safe: 0,
    };
    for (const p of pairings) c[p.risk.level]++;
    return c;
  }, [pairings]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 space-y-6">
      <header className="flex flex-col items-start gap-3 sm:flex-row sm:flex-wrap sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <ShieldAlert className="h-7 w-7 text-aurora" />
            Risiko-Übersicht
          </h1>
          <p className="text-muted-foreground mt-1">
            Wähle eine Substanz — du siehst alle relevanten Mischkonsum-Risiken auf einen Blick,
            sortiert nach Schweregrad.
          </p>
        </div>
        <DetailToggle value={detail} onChange={setDetail} profileDetail={profileDetail} />
      </header>

      <div className="grid min-w-0 gap-6 xl:grid-cols-[320px_1fr]">
        {/* Substanz-Picker */}
        <aside className="min-w-0 rounded-2xl glass p-4 sm:p-5 border border-border/40 space-y-3 xl:sticky xl:top-20 xl:self-start xl:max-h-[calc(100vh-6rem)] xl:overflow-auto">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Substanz suchen..."
              aria-label="Substanz suchen"
              className="min-h-11 w-full rounded-lg bg-input pl-9 pr-3 py-2 text-base sm:text-sm"
            />
          </div>
          <div className="min-w-0 xl:hidden">
            <div className="edge-fade-x -mx-1 w-auto overflow-x-auto px-1 pb-2 scrollbar-hide">
              <div
                className="flex w-max gap-2"
                role="tablist"
                aria-label="Substanzkategorie wählen"
              >
                <FilterChip active={mobileSuper === "all"} onClick={() => setMobileSuper("all")}>
                  Alle
                </FilterChip>
                {SUPER_CATEGORY_ORDER.map((superCategory) => (
                  <FilterChip
                    key={superCategory}
                    active={mobileSuper === superCategory}
                    onClick={() => setMobileSuper(superCategory)}
                  >
                    {SUPER_CATEGORY_LABEL[superCategory]}
                  </FilterChip>
                ))}
              </div>
            </div>
            <div className="grid max-h-64 grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3 lg:grid-cols-4">
              {mobileSubstances.map((substance) => {
                const active = substance.id === selectedId;
                return (
                  <button
                    key={substance.id}
                    type="button"
                    onClick={() => selectSubstance(substance.id, true)}
                    className={`min-h-12 min-w-0 rounded-lg border px-3 py-2 text-left transition ${
                      active
                        ? "border-primary/60 bg-primary/20 text-foreground glow"
                        : "border-border/50 bg-background/35 text-muted-foreground hover:bg-muted/40 hover:text-foreground"
                    }`}
                  >
                    <span className="block truncate text-sm font-semibold">{substance.name}</span>
                    <span className="block truncate text-[10px] text-muted-foreground">
                      {CATEGORY_LABEL[substance.category]}
                    </span>
                  </button>
                );
              })}
            </div>
            {mobileSubstances.length === 0 && (
              <div className="px-3 py-5 text-center text-sm text-muted-foreground">
                Keine Treffer für „{query}“ in dieser Kategorie.
              </div>
            )}
          </div>
          <div className="hidden space-y-1.5 xl:block">
            {SUPER_CATEGORY_ORDER.map((superCategory) => {
              const categories = substanceTree[superCategory];
              if (!categories) return null;
              const count = Object.values(categories).reduce(
                (total, list) => total + (list?.length ?? 0),
                0,
              );
              const superOpen = searching || !!openSuper[superCategory];
              return (
                <div
                  key={superCategory}
                  className="overflow-hidden rounded-lg border border-border/50 bg-background/25"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setOpenSuper((current) => ({
                        ...current,
                        [superCategory]: !current[superCategory],
                      }))
                    }
                    aria-expanded={superOpen}
                    className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-muted/30"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <ChevronRight
                        className={`h-3.5 w-3.5 shrink-0 transition-transform ${superOpen ? "rotate-90" : ""}`}
                      />
                      <span className="truncate text-xs font-semibold">
                        {SUPER_CATEGORY_LABEL[superCategory]}
                      </span>
                    </span>
                    <span className="text-[10px] tabular-nums text-muted-foreground">{count}</span>
                  </button>
                  {superOpen && (
                    <div className="space-y-1 px-1.5 pb-1.5">
                      {(Object.entries(categories) as [SubstanceCategory, Substance[]][]).map(
                        ([category, substances]) => {
                          const categoryOpen = searching || !!openCat[category];
                          return (
                            <div
                              key={category}
                              className="overflow-hidden rounded-md bg-background/40"
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  setOpenCat((current) => ({
                                    ...current,
                                    [category]: !current[category],
                                  }))
                                }
                                aria-expanded={categoryOpen}
                                className="flex w-full items-center justify-between gap-2 px-2.5 py-1.5 text-left hover:bg-muted/30"
                              >
                                <span className="flex min-w-0 items-center gap-1.5">
                                  <ChevronRight
                                    className={`h-3 w-3 shrink-0 transition-transform ${categoryOpen ? "rotate-90" : ""}`}
                                  />
                                  <span className="truncate text-[11px] font-medium">
                                    {CATEGORY_LABEL[category]}
                                  </span>
                                </span>
                                <span className="text-[10px] tabular-nums text-muted-foreground">
                                  {substances.length}
                                </span>
                              </button>
                              {categoryOpen && (
                                <ul className="space-y-1 px-1.5 pb-1.5">
                                  {substances.map((substance) => {
                                    const active = substance.id === selectedId;
                                    return (
                                      <li key={substance.id}>
                                        <button
                                          type="button"
                                          onClick={() => selectSubstance(substance.id)}
                                          className={`w-full rounded-md px-2.5 py-1.5 text-left text-xs transition ${
                                            active
                                              ? "bg-aurora text-primary-foreground glow"
                                              : "text-muted-foreground hover:bg-muted/40 hover:text-foreground"
                                          }`}
                                        >
                                          <span className="block truncate font-medium">
                                            {substance.name}
                                          </span>
                                        </button>
                                      </li>
                                    );
                                  })}
                                </ul>
                              )}
                            </div>
                          );
                        },
                      )}
                    </div>
                  )}
                </div>
              );
            })}
            {substanceList.length === 0 && (
              <div className="px-3 py-4 text-center text-sm text-muted-foreground">
                Keine Treffer für „{query}“.
              </div>
            )}
          </div>
        </aside>

        {/* Detail-Bereich */}
        <section ref={resultsRef} className="scroll-mt-20 space-y-5 min-w-0">
          {selected && (
            <>
              <div className="rounded-2xl glass p-5">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div>
                    <div className="text-xs uppercase tracking-wider text-muted-foreground">
                      {CATEGORY_LABEL[selected.category]}
                    </div>
                    <h2 className="text-2xl font-bold mt-0.5">{selected.name}</h2>
                    <p className="text-sm text-muted-foreground mt-1">
                      {selected.shortDescription}
                    </p>
                  </div>
                  <Link
                    to="/mix"
                    className="text-xs rounded-full glass px-3 py-1.5 hover:bg-muted/40 transition"
                  >
                    → Mehrfach-Mix
                  </Link>
                </div>

                {/* Risiko-Counts */}
                <div className="edge-fade-x -mx-1 mt-4 w-[calc(100%+0.5rem)] max-w-[calc(100%+0.5rem)] overflow-x-auto px-1 pb-1 scrollbar-hide">
                  <div className="grid min-w-[570px] grid-cols-6 gap-2">
                    {RISK_ORDER.map((lvl) => (
                      <button
                        key={lvl}
                        onClick={() => setRiskFilter(riskFilter === lvl ? "all" : lvl)}
                        className={`rounded-lg border px-2 py-2 text-left transition ${RISK_META[lvl].bg} ${
                          riskFilter === lvl ? "ring-2 ring-foreground/30" : ""
                        }`}
                      >
                        <div className={`text-lg font-bold ${RISK_META[lvl].color}`}>
                          {counts[lvl]}
                        </div>
                        <div
                          className={`text-[10px] uppercase tracking-wider ${RISK_META[lvl].color}`}
                        >
                          {RISK_META[lvl].short}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Kategorie-Filter */}
                <div className="edge-fade-x -mx-1 mt-4 w-[calc(100%+0.5rem)] max-w-[calc(100%+0.5rem)] overflow-x-auto px-1 pb-1 scrollbar-hide">
                  <div className="flex w-max gap-1.5">
                    <FilterChip active={catFilter === "all"} onClick={() => setCatFilter("all")}>
                      Alle Kategorien
                    </FilterChip>
                    {cats.map((c) => (
                      <FilterChip key={c} active={catFilter === c} onClick={() => setCatFilter(c)}>
                        {CATEGORY_LABEL[c]}
                      </FilterChip>
                    ))}
                  </div>
                </div>
              </div>

              {/* Warnungen der Substanz selbst */}
              {selected.warnings.length > 0 && (
                <div className="rounded-2xl glass p-5">
                  <h3 className="font-semibold flex items-center gap-2 mb-2">
                    <AlertTriangle className="h-4 w-4 text-aurora" />
                    Allgemeine Warnhinweise zu {selected.name}
                  </h3>
                  <ul className="text-sm text-muted-foreground list-disc pl-5 space-y-1">
                    {selected.warnings.map((w, i) => (
                      <li key={i}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Risiko-Gruppen */}
              {RISK_ORDER.map((lvl) => {
                const items = grouped[lvl];
                if (items.length === 0) return null;
                return (
                  <div key={lvl} className={`rounded-2xl border p-5 ${RISK_META[lvl].bg}`}>
                    <h3 className={`font-bold text-lg mb-3 ${RISK_META[lvl].color}`}>
                      {RISK_META[lvl].label}
                      <span className="ml-2 text-xs font-normal opacity-70">{items.length}</span>
                    </h3>
                    <HarmReductionPanel level={lvl} substanceId={selected.id} />
                    <ul className="mt-4 columns-1 gap-2 xl:columns-2">
                      {items.map(({ other, risk }) => (
                        <PairingCard
                          key={other.id}
                          self={selected}
                          other={other}
                          risk={risk}
                          detail={detail}
                          onSelectOther={() => selectSubstance(other.id, true)}
                        />
                      ))}
                    </ul>
                  </div>
                );
              })}

              {Object.values(grouped).every((g) => g.length === 0) && (
                <div className="rounded-2xl glass p-8 text-center text-sm text-muted-foreground">
                  Keine Paarungen mit diesen Filtern.
                </div>
              )}

              <p className="text-xs text-muted-foreground">
                Quellen: TripSit-Combo-Matrix, EMCDDA, PsychonautWiki, peer-reviewed Pharmakologie.
                Keine medizinische Beratung — im Zweifel Giftnotruf oder 112.
              </p>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`min-h-10 shrink-0 rounded-full px-3 py-1 text-xs transition ${
        active ? "bg-foreground text-background" : "glass hover:bg-muted/40 text-muted-foreground"
      }`}
    >
      {children}
    </button>
  );
}

const DETAIL_LABEL: Record<DetailLevel, string> = {
  lay: "Einfach",
  intermediate: "Mechanismus",
  expert: "Fachebene",
};

function DetailToggle({
  value,
  onChange,
  profileDetail,
}: {
  value: DetailLevel;
  onChange: (v: DetailLevel) => void;
  profileDetail: DetailLevel;
}) {
  const levels: DetailLevel[] = ["lay", "intermediate", "expert"];
  return (
    <div className="flex items-center gap-0.5 rounded-full glass p-0.5 text-xs">
      {levels.map((l) => (
        <button
          key={l}
          onClick={() => onChange(l)}
          title={l === profileDetail ? "Aus deinem Profil" : undefined}
          className={`px-2.5 py-1 rounded-full transition ${
            value === l
              ? "bg-aurora animate-aurora text-primary-foreground"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {DETAIL_LABEL[l]}
        </button>
      ))}
    </div>
  );
}

function RiskExplain({
  risk,
  detail,
}: {
  risk: import("@/lib/substances").RiskInfo;
  detail: DetailLevel;
}) {
  const ex = explainRisk(risk, detail);
  return (
    <>
      <p className="mt-1 text-xs text-muted-foreground leading-relaxed">{ex.headline}</p>
      {ex.detail && (
        <p className="mt-1.5 text-[11px] text-muted-foreground/80 leading-relaxed border-l-2 border-border pl-2">
          <span className="font-semibold text-foreground/70">Mechanismus:</span> {ex.detail}
        </p>
      )}
      {ex.expert && ex.expert !== ex.detail && (
        <p className="mt-1.5 text-[11px] text-muted-foreground/80 leading-relaxed border-l-2 border-secondary/60 pl-2">
          <span className="font-semibold text-secondary">Fachebene:</span> {ex.expert}
        </p>
      )}
    </>
  );
}

const SECTION_META = [
  { key: "waiting" as const, label: "Wartezeiten & Re-Dosing", Icon: Clock },
  { key: "abort" as const, label: "Abbruchkriterien", Icon: OctagonAlert },
  { key: "warningSigns" as const, label: "Warnzeichen", Icon: Activity },
  { key: "actions" as const, label: "Sofort umsetzbar", Icon: ListChecks },
];

function HarmReductionPanel({ level, substanceId }: { level: RiskLevel; substanceId: string }) {
  const data = HARM_REDUCTION[level];
  const storageKey = `trace.hr.${substanceId}.${level}`;
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [open, setOpen] = useState(level === "danger" || level === "unsafe");

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      setChecked(raw ? JSON.parse(raw) : {});
    } catch {
      setChecked({});
    }
  }, [storageKey]);

  const toggle = (id: string) => {
    setChecked((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  const totalItems = SECTION_META.reduce((n, s) => n + data[s.key].length, 0);
  const doneItems = Object.values(checked).filter(Boolean).length;

  return (
    <div className="rounded-xl border border-border/60 bg-background/50 backdrop-blur-sm">
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between gap-2 px-3 py-2.5 text-left"
      >
        <div className="flex items-center gap-2 min-w-0">
          <ShieldAlert className="h-4 w-4 shrink-0 text-foreground/70" />
          <div className="min-w-0">
            <div className="text-sm font-semibold truncate">Harm-Reduction-Checkliste</div>
            <div className="text-[11px] text-muted-foreground truncate">{data.intent}</div>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[10px] tabular-nums rounded-full bg-muted/60 px-2 py-0.5 text-muted-foreground">
            {doneItems}/{totalItems}
          </span>
          <span className="text-xs text-muted-foreground">{open ? "−" : "+"}</span>
        </div>
      </button>
      {open && (
        <div className="grid gap-3 px-3 pb-3 xl:grid-cols-2">
          {SECTION_META.map(({ key, label, Icon }) => (
            <div key={key} className="rounded-lg bg-background/60 p-3 border border-border/40">
              <div className="flex items-center gap-1.5 mb-2 text-xs font-semibold uppercase tracking-wider text-foreground/80">
                <Icon className="h-3.5 w-3.5" />
                {label}
              </div>
              <ul className="space-y-1.5">
                {data[key].map((item, i) => {
                  const id = `${key}-${i}`;
                  const isChecked = !!checked[id];
                  return (
                    <li key={id}>
                      <label className="flex items-start gap-2 cursor-pointer group">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggle(id)}
                          className="mt-0.5 h-3.5 w-3.5 rounded accent-foreground shrink-0"
                        />
                        <span
                          className={`text-[12px] leading-snug ${
                            isChecked
                              ? "text-muted-foreground line-through"
                              : "text-foreground/85 group-hover:text-foreground"
                          }`}
                        >
                          {item}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function PairingCard({
  self,
  other,
  risk,
  detail,
  onSelectOther,
}: {
  self: import("@/lib/substances").Substance;
  other: import("@/lib/substances").Substance;
  risk: import("@/lib/substances").RiskInfo;
  detail: DetailLevel;
  onSelectOther: () => void;
}) {
  const [open, setOpen] = useState(false);
  const ex = explainRisk(risk, "expert"); // full info for detail view
  const meta = RISK_META[risk.level];

  return (
    <li className="mb-2 inline-block w-full break-inside-avoid rounded-xl bg-background/40 backdrop-blur-sm border border-border/50 overflow-hidden align-top">
      <div className="p-3">
        <div className="flex items-center justify-between gap-2">
          <button onClick={onSelectOther} className="font-medium text-sm hover:underline text-left">
            + {other.name}
          </button>
          <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
            {CATEGORY_LABEL[other.category]}
          </span>
        </div>
        <RiskExplain risk={risk} detail={detail} />
        <button
          onClick={() => setOpen((o) => !o)}
          className="mt-2 text-[11px] text-muted-foreground hover:text-foreground transition inline-flex items-center gap-1"
          aria-expanded={open}
        >
          {open ? "− Details ausblenden" : "+ Details zur Kombination"}
        </button>
      </div>

      {open && (
        <div className={`px-3 pb-3 pt-2 border-t border-border/40 space-y-2.5 ${meta.bg}`}>
          <div>
            <div className={`text-[10px] uppercase tracking-wider font-semibold ${meta.color}`}>
              Einstufung: {meta.label}
            </div>
            <p className="mt-1 text-[12px] leading-relaxed text-foreground/90">{ex.headline}</p>
          </div>

          {ex.detail && (
            <div className="rounded-lg bg-background/50 p-2.5 border border-border/40">
              <div className="text-[10px] uppercase tracking-wider font-semibold text-foreground/70 mb-1">
                Mechanismus
              </div>
              <p className="text-[12px] leading-relaxed text-muted-foreground">{ex.detail}</p>
            </div>
          )}

          {ex.expert && ex.expert !== ex.detail && (
            <div className="rounded-lg bg-background/50 p-2.5 border-l-2 border-secondary/60">
              <div className="text-[10px] uppercase tracking-wider font-semibold text-secondary mb-1">
                Fachebene
              </div>
              <p className="text-[12px] leading-relaxed text-muted-foreground">{ex.expert}</p>
            </div>
          )}

          <div className="grid gap-2 sm:grid-cols-2">
            {[self, other].map((s) => (
              <SubstanceBrief key={s.id} s={s} />
            ))}
          </div>

          {(self.warnings.length > 0 || other.warnings.length > 0) && (
            <div className="grid gap-2 sm:grid-cols-2">
              {[self, other].map((s) =>
                s.warnings.length > 0 ? (
                  <div
                    key={s.id}
                    className="rounded-lg bg-background/50 p-2.5 border border-border/40"
                  >
                    <div className="text-[10px] uppercase tracking-wider font-semibold text-foreground/70 mb-1 flex items-center gap-1">
                      <AlertTriangle className="h-3 w-3 text-aurora" />
                      Warnungen — {s.name}
                    </div>
                    <ul className="text-[11px] text-muted-foreground list-disc pl-4 space-y-0.5">
                      {s.warnings.slice(0, 4).map((w, i) => (
                        <li key={i}>{w}</li>
                      ))}
                    </ul>
                  </div>
                ) : null,
              )}
            </div>
          )}

          <div className="flex flex-wrap gap-1.5 text-[11px] text-muted-foreground">
            <span className="rounded-full glass px-2 py-0.5">
              {CATEGORY_LABEL[self.category]} × {CATEGORY_LABEL[other.category]}
            </span>
            {self.onset && (
              <span className="rounded-full glass px-2 py-0.5">
                {self.name}: {self.onset}
              </span>
            )}
            {other.onset && (
              <span className="rounded-full glass px-2 py-0.5">
                {other.name}: {other.onset}
              </span>
            )}
          </div>
        </div>
      )}
    </li>
  );
}

function SubstanceBrief({ s }: { s: import("@/lib/substances").Substance }) {
  const primary = s.doses[0];
  const evidence = s.evidence.slice(0, 2);
  return (
    <div className="rounded-lg bg-background/50 p-2.5 border border-border/40 space-y-2">
      <div className="text-[10px] uppercase tracking-wider font-semibold text-foreground/70 flex items-center gap-1">
        <Pill className="h-3 w-3 text-secondary" />
        Dosis & Evidenz — {s.name}
      </div>

      {primary ? (
        <div className="space-y-1">
          <div className="text-[10px] text-muted-foreground uppercase tracking-wider">
            {primary.route}
          </div>
          <div className="flex flex-wrap gap-1 text-[10px]">
            {(
              [
                ["Schwelle", primary.threshold],
                ["Leicht", primary.light],
                ["Üblich", primary.common],
                ["Stark", primary.strong],
                ["Heavy", primary.heavy],
              ] as const
            )
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <span
                  key={k}
                  className={`rounded-md px-1.5 py-0.5 font-mono ${
                    k === "Üblich"
                      ? "bg-secondary/20 text-secondary"
                      : "bg-muted/60 text-foreground/80"
                  }`}
                >
                  <span className="opacity-60 mr-1">{k}</span>
                  {v}
                </span>
              ))}
          </div>
          {primary.notes && (
            <p className="text-[10px] text-muted-foreground/80 leading-snug">{primary.notes}</p>
          )}
          {s.doses.length > 1 && (
            <p className="text-[10px] text-muted-foreground/60">
              + {s.doses.length - 1} weitere Applikationsform(en) im Wiki.
            </p>
          )}
        </div>
      ) : (
        <p className="text-[10px] text-muted-foreground italic">Keine Dosis-Daten hinterlegt.</p>
      )}

      {evidence.length > 0 ? (
        <div>
          <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">
            Evidenz
          </div>
          <ul className="space-y-0.5">
            {evidence.map((e, i) => (
              <li key={i}>
                <a
                  href={e.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[11px] text-secondary hover:underline inline-flex items-center gap-1"
                >
                  {e.label} <ExternalLink className="h-2.5 w-2.5" />
                </a>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
