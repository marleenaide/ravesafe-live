import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { AlertTriangle, ArrowLeft, ExternalLink, MapPin, TestTube2 } from "lucide-react";
import {
  DRUG_CHECK_SITES,
  COUNTRY_LABEL,
  COUNTRY_LABEL_EN,
  SITE_TYPE_LABEL,
  SITE_TYPE_LABEL_EN,
  type Country,
} from "@/lib/drugCheckingSites";
import { DRUG_ALERTS, getDrugAlertSnapshot } from "@/lib/drugAlerts";
import { localize, useTranslation } from "@/lib/locale";
import { useSiteText } from "@/lib/useSiteText";

export const Route = createFileRoute("/drugchecking")({
  component: DrugCheckingPage,
  head: () => ({
    meta: [
      {
        title: localize(
          "Drug-Checking & aktuelle Warnungen — RaveSafe",
          "Drug checking & current alerts — RaveSafe",
        ),
      },
      {
        name: "description",
        content: localize(
          "Kuratierte Drug-Checking-Stellen in DE/AT/CH plus aktuelle Laborwarnungen aus offiziellen Drug-Checking-Quellen.",
          "Curated drug-checking services in Germany, Austria and Switzerland plus current laboratory alerts from official drug-checking sources.",
        ),
      },
      {
        property: "og:title",
        content: localize(
          "Drug-Checking & aktuelle Warnungen — RaveSafe",
          "Drug checking & current alerts — RaveSafe",
        ),
      },
      {
        property: "og:description",
        content: localize(
          "Aktuelle Falschdeklarationen und unerwartete Inhaltsstoffe aus Drug-Checking-Laboren.",
          "Current mislabelling and unexpected contents reported by drug-checking laboratories.",
        ),
      },
      { property: "og:url", content: "https://ravesafe.app/drugchecking" },
    ],
    links: [{ rel: "canonical", href: "https://ravesafe.app/drugchecking" }],
  }),
});

const FALLBACK =
  "Echte Labor-Analyse statt Reagenztest. Adressen, Termine und Annahmebedingungen ändern sich — bitte vor Anfahrt auf der jeweiligen Webseite verifizieren.";
const FALLBACK_EN =
  "Laboratory analysis provides more information than reagent testing. Addresses, appointments and eligibility can change, so verify details on the provider website before visiting.";

function DrugCheckingPage() {
  const tx = useTranslation();
  const [country, setCountry] = useState<Country | "all">("all");
  const lead = useSiteText("drugchecking_lead", FALLBACK, FALLBACK_EN);
  const sites = DRUG_CHECK_SITES.filter((site) => country === "all" || site.country === country);
  const alerts = DRUG_ALERTS.filter((alert) => country === "all" || alert.country === country);
  const alertSnapshot = getDrugAlertSnapshot();
  const locale = tx("de-DE", "en-GB");
  const checkedLabel = formatDate(alertSnapshot.checkedAt, locale);

  return (
    <div className="mx-auto max-w-4xl space-y-7 px-4 py-6">
      <Link
        to="/"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> {tx("zur Startseite", "back to home")}
      </Link>

      <header>
        <div className="flex items-center gap-2">
          <MapPin className="h-5 w-5 text-secondary" />
          <h1 className="text-2xl font-bold">
            {tx("Drug-Checking & Warnungen", "Drug checking & alerts")}
          </h1>
        </div>
        <p className="mt-2 max-w-prose text-sm text-muted-foreground">{lead}</p>
      </header>

      <section className="space-y-3" aria-labelledby="current-alerts">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="tag-label">{tx("Labor-Signale", "Labor signals")}</p>
            <h2 id="current-alerts" className="mt-1 text-xl font-bold">
              {tx("Aktuelle Warnungen", "Current alerts")}
            </h2>
          </div>
          <p className="text-[11px] text-muted-foreground">
            {tx("Quellen zuletzt geprüft", "Sources last reviewed")}: {checkedLabel}
          </p>
        </div>

        <div className="border-l-2 border-amber-400/70 bg-amber-400/5 p-3 text-xs leading-relaxed text-muted-foreground">
          <AlertTriangle className="mr-2 inline h-4 w-4 text-amber-400" />
          {tx(
            "Die Meldungen beziehen sich auf einzelne analysierte Proben und sind keine Aussage über jede Charge im Umlauf. Aussehen, Logo oder Verkäufer reichen nicht zur Identifikation. Wenn möglich, die eigene Probe testen lassen.",
            "These alerts refer to individual analysed samples and do not describe every batch in circulation. Appearance, logo or seller cannot identify contents. If possible, have your own sample tested.",
          )}
        </div>

        {alerts.length > 0 ? (
          <div className="grid gap-3 md:grid-cols-2">
            {alerts.map((alert) => (
              <article key={alert.id} className="border border-amber-400/25 bg-card/50 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-[10px] uppercase tracking-[0.12em] text-amber-300">
                      {alert.kind === "mislabel"
                        ? tx("Falschdeklaration", "Mislabelling")
                        : tx("Unerwarteter Inhalt", "Unexpected content")}
                    </div>
                    <h3 className="mt-1 font-semibold leading-snug">
                      {tx(alert.title.de, alert.title.en)}
                    </h3>
                  </div>
                  <span className="shrink-0 text-[10px] text-muted-foreground">
                    {formatDate(alert.publishedAt, locale)}
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="border border-border px-2 py-1">
                    {tx("Erwartet", "Expected")}: {alert.expected.join(" / ")}
                  </span>
                  <span aria-hidden="true" className="text-muted-foreground">
                    →
                  </span>
                  <span className="border border-amber-400/35 bg-amber-400/10 px-2 py-1 text-amber-200">
                    {tx("Gefunden", "Found")}: {alert.found.join(" / ")}
                  </span>
                </div>

                <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                  {tx(alert.summary.de, alert.summary.en)}
                </p>

                <div className="mt-3 flex items-center justify-between gap-2 border-t border-border/60 pt-3 text-[11px]">
                  <span className="text-muted-foreground">
                    {alert.region} · {alert.sourceName}
                  </span>
                  <a
                    href={alert.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-8 items-center gap-1 text-secondary hover:underline"
                  >
                    {tx("Originalquelle", "Original source")}
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="border border-border p-4 text-sm text-muted-foreground">
            {tx(
              "Für diesen Länderfilter liegen in der aktuell kuratierten Auswahl keine Warnungen vor. Das bedeutet nicht, dass dort keine Risiken oder Falschdeklarationen existieren.",
              "The current curated selection contains no alerts for this country filter. This does not mean that no risks or mislabelled samples exist there.",
            )}
          </p>
        )}
      </section>

      <section className="space-y-3" aria-labelledby="country-filter">
        <h2 id="country-filter" className="text-lg font-semibold">
          {tx("Nach Land filtern", "Filter by country")}
        </h2>
        <div className="flex flex-wrap gap-2">
          {(["all", "DE", "AT", "CH", "EU"] as const).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setCountry(item)}
              aria-pressed={country === item}
              className={`rounded-full px-3 py-1.5 text-xs ${
                country === item
                  ? "bg-aurora animate-aurora text-primary-foreground"
                  : "bg-muted/40 hover:bg-muted/60"
              }`}
            >
              {item === "all"
                ? tx("Alle", "All")
                : tx(COUNTRY_LABEL[item], COUNTRY_LABEL_EN[item])}
            </button>
          ))}
        </div>
      </section>

      <section className="space-y-3" aria-labelledby="services">
        <div className="flex items-center gap-2">
          <TestTube2 className="h-5 w-5 text-secondary" />
          <h2 id="services" className="text-lg font-semibold">
            {tx("Verfügbare Anlaufstellen", "Drug-checking services")}
          </h2>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          {sites.map((site) => (
            <a
              key={site.id}
              href={site.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group min-w-0 break-words rounded-2xl glass p-4 transition hover:ring-1 hover:ring-primary/40"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs text-muted-foreground">
                    {tx(COUNTRY_LABEL[site.country], COUNTRY_LABEL_EN[site.country])} ·{" "}
                    {tx(site.city, site.cityEn ?? site.city)}
                  </div>
                  <div className="truncate font-semibold group-hover:text-secondary">
                    {site.name}
                  </div>
                </div>
                <ExternalLink className="h-4 w-4 shrink-0 text-muted-foreground" />
              </div>

              <div className="mt-2 flex flex-wrap gap-1.5">
                <span className="rounded-full bg-secondary/15 px-2 py-0.5 text-[10px] text-secondary ring-1 ring-secondary/30">
                  {tx(SITE_TYPE_LABEL[site.type], SITE_TYPE_LABEL_EN[site.type])}
                </span>
                {site.free && (
                  <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] text-emerald-300 ring-1 ring-emerald-500/30">
                    {tx("Kostenlos", "Free")}
                  </span>
                )}
                {site.remoteResults && (
                  <span className="rounded-full bg-muted/40 px-2 py-0.5 text-[10px]">
                    {tx("Online-Ergebnis", "Online results")}
                  </span>
                )}
              </div>

              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                {tx(site.description, site.descriptionEn)}
              </p>
              {site.address && (
                <p className="mt-1.5 text-[11px] text-muted-foreground">📍 {site.address}</p>
              )}
              {site.hours && (
                <p className="text-[11px] text-muted-foreground">
                  🕐 {tx(site.hours, site.hoursEn ?? site.hours)}
                </p>
              )}
            </a>
          ))}
        </div>
      </section>

      <section className="border-t border-border pt-5">
        <h2 className="text-lg font-semibold">{tx("Stelle melden", "Report a service")}</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          {tx("Stelle fehlt oder Angaben sind veraltet?", "Missing service or outdated details?")}{" "}
          <a
            className="text-secondary underline"
            href="mailto:Ravesafe.live@gmail.com?subject=Drug-Checking-Stelle"
          >
            {tx("Schreib uns.", "Let us know.")}
          </a>
        </p>
      </section>
    </div>
  );
}

function formatDate(value: string, locale: string) {
  const parsed = new Date(`${value}T12:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString(locale, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  });
}
