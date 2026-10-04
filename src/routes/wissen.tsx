import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertTriangle, BookOpen, CheckCircle2, GitMerge, ShieldAlert } from "lucide-react";
import { getEvidenceQualitySnapshot } from "@/lib/evidenceQuality";
import { EVIDENCE_META, type EvidenceLevel } from "@/lib/mixEngine";
import { useTranslation } from "@/lib/locale";
import { pageMeta } from "@/lib/seo";

const EVIDENCE_ENGLISH: Record<EvidenceLevel, { label: string; description: string }> = {
  high: {
    label: "Evidence: high",
    description: "Multiple high-quality human datasets or reviews.",
  },
  moderate: {
    label: "Evidence: moderate",
    description: "Limited human data with consistent supporting sources.",
  },
  low: {
    label: "Evidence: low",
    description: "Case reports, small studies or indirect evidence.",
  },
  very_low: {
    label: "Evidence: very low",
    description: "Preclinical data or primarily mechanistic inference.",
  },
  unclear: {
    label: "Insufficient evidence",
    description: "No sufficiently reliable evidence is available.",
  },
};

const EVIDENCE_LEVELS: EvidenceLevel[] = ["high", "moderate", "low", "very_low", "unclear"];

export const Route = createFileRoute("/wissen")({
  head: () =>
    pageMeta({
      title: "Methodik & Evidenz | RaveSafe",
      description:
        "Wie RaveSafe Quellen, Evidenzstärken, Mischkonsum-Bewertungen und Aktualität transparent einordnet.",
      path: "/wissen",
    }),
  component: MethodologyPage,
});

function MethodologyPage() {
  const tx = useTranslation();
  const q = getEvidenceQualitySnapshot();

  return (
    <main className="mx-auto max-w-4xl space-y-8 px-4 py-8">
      <header className="space-y-3">
        <p className="tag-label">{tx("Transparenz", "Transparency")}</p>
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
          {tx("Methodik & Evidenz", "Methodology & evidence")}
        </h1>
        <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">
          {tx(
            "RaveSafe trennt dokumentierte Quellen, pharmakologische Ableitungen und unsichere Datenlagen sichtbar voneinander. Diese Seite erklärt, wie die Angaben zustande kommen und wo ihre Grenzen liegen.",
            "RaveSafe keeps documented sources, pharmacological inference and uncertain evidence visibly separate. This page explains how information is assessed and where its limits are.",
          )}
        </p>
      </header>

      <section
        className="grid gap-2 sm:grid-cols-4"
        aria-label={tx("Datenstand", "Dataset status")}
      >
        {[
          [tx("Profile", "Profiles"), String(q.substanceCount)],
          [tx("Einzelquellen", "Individual sources"), String(q.sourceCount)],
          [tx("Mit Quelle", "With source"), `${q.coveragePercent}%`],
          [tx("Datenstand", "Dataset date"), q.dataDate],
        ].map(([label, value]) => (
          <div key={label} className="border border-border bg-card/40 p-3">
            <div className="text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
              {label}
            </div>
            <div className="mt-1 text-lg font-semibold">{value}</div>
          </div>
        ))}
      </section>

      <section className="space-y-3" aria-labelledby="profiles">
        <div className="flex items-center gap-2">
          <BookOpen className="h-5 w-5 text-secondary" />
          <h2 id="profiles" className="text-xl font-bold">
            {tx("Substanzprofile", "Substance profiles")}
          </h2>
        </div>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {tx(
            "Jedes statische Substanzprofil enthält mindestens eine einzeln verlinkte Quelle. Bevorzugt werden Fachliteratur, Reviews, Behörden- bzw. Monitoring-Berichte und etablierte Harm-Reduction-Quellen. Wo Human-Daten fehlen, soll diese Unsicherheit ausdrücklich sichtbar bleiben.",
            "Every static substance profile contains at least one individually linked source. Peer-reviewed literature, reviews, public monitoring reports and established harm-reduction sources are preferred. Where human evidence is missing, that uncertainty should remain explicit.",
          )}
        </p>
        <div className="border-l-2 border-secondary bg-secondary/5 p-3 text-sm">
          <CheckCircle2 className="mr-2 inline h-4 w-4 text-secondary" />
          {tx(
            `Aktuell sind ${q.profilesWithSources} von ${q.substanceCount} Profilen mit Einzelquellen belegt.`,
            `Currently ${q.profilesWithSources} of ${q.substanceCount} profiles include individual sources.`,
          )}
        </div>
      </section>

      <section className="space-y-3" aria-labelledby="mix-method">
        <div className="flex items-center gap-2">
          <GitMerge className="h-5 w-5 text-primary" />
          <h2 id="mix-method" className="text-xl font-bold">
            {tx("Mix-Check: Bewertungs-Hierarchie", "Mix check: assessment hierarchy")}
          </h2>
        </div>
        <ol className="grid gap-2 text-sm sm:grid-cols-2">
          {[
            [
              "1",
              tx("Spezifische Kombination", "Specific combination"),
              tx(
                "Ein expliziter Paar-Eintrag hat Vorrang.",
                "An explicit substance-pair entry takes precedence.",
              ),
            ],
            [
              "2",
              tx("Pharmakologischer Mechanismus", "Pharmacological mechanism"),
              tx(
                "Wenn kein Paar-Eintrag existiert, werden bekannte Wirkachsen gegeneinander geprüft.",
                "If no pair entry exists, known pharmacological mechanisms are compared.",
              ),
            ],
            [
              "3",
              tx("Substanzkategorie", "Substance category"),
              tx(
                "Breite Kategorien dienen nur als gröbere Näherung.",
                "Broad categories are used only as a rougher fallback.",
              ),
            ],
            [
              "4",
              tx("Unbekannt", "Unknown"),
              tx(
                "Fehlt eine belastbare Grundlage, zeigt RaveSafe Datenlage unzureichend statt vermeintlicher Sicherheit.",
                "If a reliable basis is missing, RaveSafe shows insufficient evidence rather than implied safety.",
              ),
            ],
          ].map(([n, title, body]) => (
            <li key={n} className="border border-border p-3">
              <div className="text-xs font-bold text-primary">{n}</div>
              <div className="mt-1 font-semibold">{title}</div>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="space-y-3" aria-labelledby="levels">
        <h2 id="levels" className="text-xl font-bold">
          {tx("Evidenzstufen im Mix-Check", "Evidence levels in the mix check")}
        </h2>
        <div className="grid gap-px bg-border sm:grid-cols-2">
          {EVIDENCE_LEVELS.map((key) => {
            const item = EVIDENCE_META[key];
            return (
              <div key={key} className="bg-background p-3">
                <div className="text-sm font-semibold">
                  {tx(item.label, EVIDENCE_ENGLISH[key].label)}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {tx(item.description, EVIDENCE_ENGLISH[key].description)}
                </p>
              </div>
            );
          })}
        </div>
        <p className="flex gap-2 border border-amber-500/30 bg-amber-500/5 p-3 text-xs leading-relaxed">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          {tx(
            "Wenig Evidenz bedeutet nicht wenig Risiko. Umgekehrt macht eine gute Datenlage eine Kombination nicht sicher. Reinheit, Wirkstoffgehalt, Vorerkrankungen, Medikamente und individuelle Reaktion können das reale Risiko verändern.",
            "Low evidence does not mean low risk. Conversely, strong evidence does not make a combination safe. Purity, potency, health conditions, medication and individual response can change real-world risk.",
          )}
        </p>
      </section>

      <section className="space-y-3" aria-labelledby="freshness">
        <h2 id="freshness" className="text-xl font-bold">
          {tx("Aktualität & Qualitätskontrolle", "Freshness & quality control")}
        </h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {tx(
            "Der statische Datenstand wird versioniert. Ein automatischer CI-Audit prüft Quellenabdeckung, eindeutige Substanz-IDs, HTTPS-Quellen und das Alter des Datensatzes. Ab 90 Tagen wird eine redaktionelle Prüfung angemahnt; über 180 Tage blockiert der Audit einen Release.",
            "The static dataset is versioned. An automated CI audit checks source coverage, unique substance IDs, HTTPS sources and dataset age. At 90 days it requests editorial review; beyond 180 days it blocks a release.",
          )}
        </p>
      </section>

      <section className="flex flex-wrap gap-2">
        <Link
          to="/substances"
          className="inline-flex min-h-11 items-center gap-2 border border-border px-4 text-sm font-semibold hover:border-secondary"
        >
          <BookOpen className="h-4 w-4" />
          {tx("Substanzprofile öffnen", "Open substance profiles")}
        </Link>
        <Link
          to="/mix"
          className="inline-flex min-h-11 items-center gap-2 border border-border px-4 text-sm font-semibold hover:border-primary"
        >
          <GitMerge className="h-4 w-4" />
          {tx("Mix-Check öffnen", "Open mix check")}
        </Link>
      </section>

      <aside className="border-l-2 border-destructive/60 bg-destructive/10 p-4 text-sm">
        <p className="flex items-center gap-2 font-semibold">
          <ShieldAlert className="h-4 w-4 text-destructive" />
          {tx("Harm Reduction, keine medizinische Beratung", "Harm reduction, not medical advice")}
        </p>
        <p className="mt-1 text-muted-foreground">
          {tx(
            "Bei Bewusstlosigkeit, Atemstörung, Krampf, Brustschmerz oder anderer akuter Gefahr: 112.",
            "For unconsciousness, abnormal breathing, seizure, chest pain or another acute emergency: call 112.",
          )}
        </p>
      </aside>
    </main>
  );
}
