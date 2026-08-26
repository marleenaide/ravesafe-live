import { useState } from "react";
import {
  Activity,
  Brain,
  ChevronDown,
  Clock,
  Droplets,
  Flame,
  HeartPulse,
  Sparkles,
  Wind,
} from "lucide-react";
import {
  AXIS_LEVEL_LABEL,
  AXIS_META,
  mixRiskProfile,
  type AxisLevel,
  type AxisResult,
  type RiskAxis,
} from "@/lib/mixRisk";
import { DetailGate } from "@/components/DetailGate";
import { MixRiskReport } from "@/components/MixRiskReport";

const AXIS_ICON: Record<RiskAxis, typeof Wind> = {
  respiratory: Wind,
  cardio: HeartPulse,
  thermo: Flame,
  serotonin: Sparkles,
  consciousness: Brain,
  organ: Droplets,
};

const LEVEL_STYLE: Record<AxisLevel, { text: string; bar: string; ring: string }> = {
  0: { text: "text-muted-foreground", bar: "bg-muted-foreground/30", ring: "ring-border" },
  1: { text: "text-risk-safe", bar: "bg-risk-safe", ring: "ring-risk-safe/30" },
  2: { text: "text-risk-caution", bar: "bg-risk-caution", ring: "ring-risk-caution/40" },
  3: { text: "text-risk-unsafe", bar: "bg-risk-unsafe", ring: "ring-risk-unsafe/40" },
  4: { text: "text-risk-danger", bar: "bg-risk-danger", ring: "ring-risk-danger/50" },
};

function AxisRow({ result }: { result: AxisResult }) {
  const [open, setOpen] = useState(false);
  const meta = AXIS_META[result.axis];
  const style = LEVEL_STYLE[result.level];
  const Icon = AXIS_ICON[result.axis];

  return (
    <li className={`rounded-xl border border-border/60 bg-background/40 ring-1 ${style.ring}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full min-w-0 items-center gap-3 p-3 text-left"
      >
        <Icon className={`h-4 w-4 shrink-0 ${style.text}`} aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-sm font-semibold">{meta.label}</span>
            <span className={`text-xs font-semibold uppercase tracking-wide ${style.text}`}>
              {AXIS_LEVEL_LABEL[result.level]}
            </span>
          </div>
          {/* 4-Segment-Balken statt Prozentzahl: bewusst grob, weil die Datenlage grob ist. */}
          <div
            className="mt-1.5 flex gap-1"
            role="img"
            aria-label={`${meta.label}: ${AXIS_LEVEL_LABEL[result.level]} (${result.level} von 4)`}
          >
            {[1, 2, 3, 4].map((seg) => (
              <span
                key={seg}
                className={`h-1.5 flex-1 rounded-full ${
                  seg <= result.level ? style.bar : "bg-muted/40"
                }`}
              />
            ))}
          </div>
          {result.drivers.length > 0 && (
            <p className="mt-1.5 text-[11px] text-muted-foreground break-words">
              Treiber: {result.drivers.join(", ")}
            </p>
          )}
        </div>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-muted-foreground transition ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div className="space-y-3 border-t border-border/60 px-3 py-3 text-xs leading-relaxed">
          <p className="text-muted-foreground">{meta.description}</p>
          {result.interaction && (
            <p className={`font-medium ${style.text}`}>{result.interaction}</p>
          )}
          <div>
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground">
              Warnzeichen
            </div>
            <ul className="mt-1 space-y-0.5">
              {meta.signs.map((s) => (
                <li key={s} className="flex gap-1.5 text-foreground/90">
                  <span aria-hidden="true">·</span>
                  <span>{s}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground">
              Was hilft
            </div>
            <p className="mt-1 text-foreground/90">{meta.action}</p>
          </div>
          <DetailGate min="expert">
            <div>
              <div className="text-[10px] uppercase tracking-widest text-muted-foreground">
                Pharmakologie
              </div>
              <p className="mt-1 text-muted-foreground">{meta.expert}</p>
            </div>
          </DetailGate>
        </div>
      )}
    </li>
  );
}

/**
 * Zeigt für die ausgewählten Substanzen die wichtigsten Risiko-Parameter
 * (Atmung, Herz, Hitze, Serotonin, Bewusstsein, Organe) als Ampel-Balken.
 */
export function MixRiskParameters({ selected }: { selected: string[] }) {
  const profile = mixRiskProfile(selected);
  if (selected.length < 2) return null;

  const sorted = [...profile.axes].sort((a, b) => b.score - a.score);
  const highest = sorted[0];

  return (
    <section className="border border-border/60 bg-card/50 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <Activity className="h-4 w-4 text-secondary" aria-hidden="true" />
          Risiko-Parameter dieser Kombination
        </h2>
        {highest && highest.level >= 2 && (
          <span className={`text-xs font-semibold ${LEVEL_STYLE[highest.level].text}`}>
            Kritischster Parameter: {AXIS_META[highest.axis].label}
          </span>
        )}
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        Nicht jede Kombi ist auf dieselbe Weise riskant. Diese Einschätzung zeigt, welche
        Körpersysteme durch deine Auswahl belastet werden — Einzelrisiken plus die Verstärkung, die
        durch das Mischen entsteht. Tippe einen Parameter an für Warnzeichen und Gegenmaßnahmen.
      </p>

      <ul className="mt-4 grid gap-2 md:grid-cols-2">
        {sorted.map((r) => (
          <AxisRow key={r.axis} result={r} />
        ))}
      </ul>

      {profile.durationSpread && (
        <div className="mt-4 flex items-start gap-2 rounded-xl bg-muted/30 p-3 text-xs leading-relaxed">
          <Clock className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <p className="text-muted-foreground">
            <span className="font-semibold text-foreground">Wirkdauer-Überlagerung:</span>{" "}
            {profile.durationSpread.shortest.name} klingt deutlich früher ab als{" "}
            {profile.durationSpread.longest.name} (bis ca.{" "}
            {Math.round(profile.durationSpread.longest.hours)} h). Genau da passiert das Nachlegen —
            die kurze Substanz fühlt sich „weg" an, während die lange noch voll im System ist.
          </p>
        </div>
      )}

      <MixRiskReport selected={selected} />

      <p className="mt-3 text-[11px] text-muted-foreground">
        Orientierungswerte aus TripSit, PsychonautWiki, EMCDDA und Fachliteratur — keine
        individuelle medizinische Bewertung. Dosis, Vorerkrankungen, Medikamente und Setting
        verschieben jedes dieser Risiken.
      </p>
    </section>
  );
}
