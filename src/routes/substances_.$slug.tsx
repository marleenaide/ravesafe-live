import { createFileRoute, Link, notFound, redirect } from "@tanstack/react-router";
import { ArrowRight, BookOpen, Clock, ExternalLink, GitMerge, ShieldAlert } from "lucide-react";
import { CATEGORY_HR_TIPS, CATEGORY_LABEL, type DoseRange, type Substance } from "@/lib/substances";
import { evaluatePair, RISK_GRADE_META } from "@/lib/mixEngine";
import {
  findBaseSubstance,
  mixPairsFor,
  substanceSlug,
  SUBSTANCES_DATA_DATE,
} from "@/lib/seoIndex";
import { getSubstanceOverride } from "@/lib/substanceOverrides.functions";
import { clip, pageMeta, SITE_URL } from "@/lib/seo";
import { EffectTimeline } from "@/components/EffectTimeline";

function applyPatch(base: Substance, patchJson: string | null): Substance {
  if (!patchJson) return base;
  let patch: Record<string, unknown>;
  try {
    patch = JSON.parse(patchJson) as Record<string, unknown>;
  } catch {
    return base;
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(patch)) {
    if (k.startsWith("__") || v === undefined || v === null || v === "") continue;
    out[k] = v;
  }
  return { ...base, ...(out as Partial<Substance>) };
}

export const Route = createFileRoute("/substances_/$slug")({
  loader: async ({ params }) => {
    const base = findBaseSubstance(params.slug);
    if (!base) throw notFound();
    const canonical = substanceSlug(base.id);
    if (params.slug !== canonical) {
      throw redirect({ to: "/substances/$slug", params: { slug: canonical }, statusCode: 301 });
    }
    let override: Awaited<ReturnType<typeof getSubstanceOverride>> = null;
    try {
      override = await getSubstanceOverride({ data: { id: base.id } });
    } catch {
      override = null;
    }
    if (override?.patchJson && /"__hidden"\s*:\s*true/.test(override.patchJson)) throw notFound();
    const updated =
      override?.updatedAt && override.updatedAt.slice(0, 10) > SUBSTANCES_DATA_DATE
        ? override.updatedAt.slice(0, 10)
        : SUBSTANCES_DATA_DATE;
    return { id: base.id, slug: canonical, patchJson: override?.patchJson ?? null, updated };
  },
  head: ({ loaderData }) => {
    if (!loaderData) return {};
    const base = findBaseSubstance(loaderData.id)!;
    const s = applyPatch(base, loaderData.patchJson);
    const title = `${s.name}: Wirkung, Dosierung, Risiken & Mischkonsum | RaveSafe`;
    const description = clip(
      `${s.name}${s.aliases.length ? ` (${s.aliases.slice(0, 3).join(", ")})` : ""}: ${s.shortDescription} Wirkeintritt ${s.onset}, Dauer ${s.duration}. Dosis-Orientierung, Warnhinweise und Kombinationen.`,
    );
    const base_ = pageMeta({ title, description, path: `/substances/${loaderData.slug}` });
    return {
      ...base_,
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@graph": [
              {
                "@type": "MedicalWebPage",
                name: title,
                description,
                url: `${SITE_URL}/substances/${loaderData.slug}`,
                inLanguage: "de-DE",
                lastReviewed: loaderData.updated,
                about: { "@type": "Drug", name: s.name, alternateName: s.aliases },
              },
              {
                "@type": "BreadcrumbList",
                itemListElement: [
                  { "@type": "ListItem", position: 1, name: "Start", item: `${SITE_URL}/` },
                  {
                    "@type": "ListItem",
                    position: 2,
                    name: "Substanzen",
                    item: `${SITE_URL}/substances`,
                  },
                  { "@type": "ListItem", position: 3, name: s.name },
                ],
              },
            ],
          }),
        },
      ],
    };
  },
  component: SubstanceDetailPage,
});

const DOSE_KEYS: { key: keyof DoseRange; label: string }[] = [
  { key: "threshold", label: "Schwelle" },
  { key: "light", label: "Leicht" },
  { key: "common", label: "Üblich" },
  { key: "strong", label: "Stark" },
  { key: "heavy", label: "Sehr stark" },
];

function formatDate(iso: string) {
  const [y, m, d] = iso.split("-");
  return `${d}.${m}.${y}`;
}

function SubstanceDetailPage() {
  const data = Route.useLoaderData();
  const base = findBaseSubstance(data.id)!;
  const s = applyPatch(base, data.patchJson);
  const pairs = mixPairsFor(s.id)
    .map((p) => {
      const otherId = p.a === s.id ? p.b : p.a;
      const other = findBaseSubstance(otherId)!;
      return { ...p, other, grade: evaluatePair(s.id, otherId).grade };
    })
    .sort((x, y) => {
      const order = ["critical", "high", "unknown", "moderate", "low"];
      return (
        order.indexOf(x.grade) - order.indexOf(y.grade) || x.other.name.localeCompare(y.other.name)
      );
    });
  const tips = CATEGORY_HR_TIPS[s.category] ?? [];

  return (
    <article className="mx-auto max-w-3xl px-4 py-8 space-y-8">
      <nav aria-label="Brotkrumen" className="text-xs text-muted-foreground">
        <Link to="/" className="hover:text-foreground">
          Start
        </Link>{" "}
        /{" "}
        <Link to="/substances" className="hover:text-foreground">
          Substanzen
        </Link>{" "}
        / <span className="text-foreground">{s.name}</span>
      </nav>

      <header className="space-y-3">
        <span className="tag-label">{CATEGORY_LABEL[s.category] ?? s.category}</span>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">{s.name}</h1>
        {s.aliases.length > 0 && (
          <p className="text-sm text-muted-foreground">Auch bekannt als: {s.aliases.join(", ")}</p>
        )}
        <p className="text-base leading-relaxed">{s.shortDescription}</p>
        <dl className="grid grid-cols-2 gap-px bg-border text-sm sm:grid-cols-3">
          <div className="bg-background p-3">
            <dt className="text-xs text-muted-foreground">Wirkeintritt</dt>
            <dd className="font-semibold">{s.onset}</dd>
          </div>
          <div className="bg-background p-3">
            <dt className="text-xs text-muted-foreground">Wirkdauer</dt>
            <dd className="font-semibold">{s.duration}</dd>
          </div>
          <div className="bg-background p-3 col-span-2 sm:col-span-1">
            <dt className="text-xs text-muted-foreground">Wirkmechanismus</dt>
            <dd className="font-semibold">{s.mechanism}</dd>
          </div>
        </dl>
      </header>

      <EffectTimeline substance={s} />

      {s.doses.length > 0 && (
        <section className="space-y-3" aria-labelledby="dosis">
          <h2 id="dosis" className="text-xl font-bold">
            Dosis-Orientierung
          </h2>
          <p className="text-xs text-muted-foreground">
            Grobe Orientierungswerte, keine Empfehlung. Reinheit und Wirkstoffgehalt schwanken stark
            — start low, go slow, und teste, was du nimmst.
          </p>
          {s.doses.map((d) => (
            <div key={d.route} className="border border-border">
              <div className="border-b border-border bg-muted/20 px-3 py-2 text-sm font-semibold">
                {d.route}
              </div>
              <table className="w-full text-sm">
                <tbody>
                  {DOSE_KEYS.filter((k) => d[k.key]).map((k) => (
                    <tr key={k.key} className="border-b border-border/50 last:border-0">
                      <th
                        scope="row"
                        className="w-1/3 px-3 py-1.5 text-left font-normal text-muted-foreground"
                      >
                        {k.label}
                      </th>
                      <td className="px-3 py-1.5">{String(d[k.key])}</td>
                    </tr>
                  ))}
                  {(d.onset || d.total) && (
                    <tr className="border-b border-border/50 last:border-0">
                      <th
                        scope="row"
                        className="px-3 py-1.5 text-left font-normal text-muted-foreground"
                      >
                        Verlauf
                      </th>
                      <td className="px-3 py-1.5">
                        {[
                          d.onset && `Eintritt ${d.onset}`,
                          d.peak && `Peak ${d.peak}`,
                          d.total && `gesamt ${d.total}`,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
              {(d.notes || d.riskNotes) && (
                <p className="border-t border-border/50 px-3 py-2 text-xs text-muted-foreground">
                  {[d.notes, d.riskNotes].filter(Boolean).join(" · ")}
                </p>
              )}
            </div>
          ))}
        </section>
      )}

      {s.warnings.length > 0 && (
        <section className="space-y-2" aria-labelledby="risiken">
          <h2 id="risiken" className="text-xl font-bold">
            Risiken & Warnhinweise
          </h2>
          <ul className="list-disc pl-5 space-y-1 text-sm">
            {s.warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
          {s.afterEffects && (
            <p className="text-sm text-muted-foreground">
              <strong className="text-foreground">Nachwirkungen:</strong> {s.afterEffects}
            </p>
          )}
        </section>
      )}

      {tips.length > 0 && (
        <section className="space-y-2" aria-labelledby="saferuse">
          <h2 id="saferuse" className="text-xl font-bold">
            Safer Use
          </h2>
          <ul className="list-disc pl-5 space-y-1 text-sm">
            {tips.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </section>
      )}

      {pairs.length > 0 && (
        <section className="space-y-3" aria-labelledby="mischkonsum">
          <h2 id="mischkonsum" className="text-xl font-bold">
            Mischkonsum mit {s.name}
          </h2>
          <ul className="grid gap-px bg-border sm:grid-cols-2">
            {pairs.map((p) => (
              <li key={p.slug} className="bg-background">
                <Link
                  to="/mix/$pair"
                  params={{ pair: p.slug }}
                  className="flex items-center justify-between gap-2 px-3 py-2.5 text-sm hover:bg-muted/20"
                >
                  <span>
                    {s.name} + {p.other.name}
                  </span>
                  <span className={`text-xs font-semibold ${RISK_GRADE_META[p.grade].color}`}>
                    {RISK_GRADE_META[p.grade].short}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <Link
            to="/mix"
            className="inline-flex items-center gap-1.5 text-sm text-secondary hover:underline"
          >
            <GitMerge className="h-4 w-4" /> Eigene Kombination im Mix-Check prüfen
          </Link>
        </section>
      )}

      <section className="space-y-2 border-t border-border pt-6" aria-labelledby="quellen">
        <h2 id="quellen" className="text-lg font-bold">
          Quellen & Stand
        </h2>
        <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
          <Clock className="h-3.5 w-3.5" /> Stand der Angaben: {formatDate(data.updated)}
        </p>
        <p className="text-xs text-muted-foreground">
          <a href="/wissen" className="text-secondary hover:underline">
            Wie RaveSafe Quellen, Evidenz und Aktualität bewertet
          </a>
        </p>
        {s.evidence.length > 0 ? (
          <ul className="space-y-1 text-sm">
            {s.evidence.map((e) => (
              <li key={e.url}>
                <a
                  href={e.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-secondary hover:underline"
                >
                  {e.label} <ExternalLink className="h-3 w-3" />
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-muted-foreground">
            Für diesen Eintrag sind keine Einzelquellen hinterlegt.
          </p>
        )}
      </section>

      <aside className="border-l-2 border-destructive/60 bg-destructive/10 p-4 text-sm">
        <p className="flex items-center gap-2 font-semibold">
          <ShieldAlert className="h-4 w-4 text-destructive" /> Keine medizinische Beratung
        </p>
        <p className="mt-1 text-muted-foreground">
          Diese Informationen dienen der Schadensminimierung und ersetzen keinen ärztlichen Rat. Im
          Notfall:{" "}
          <a href="tel:112" className="font-semibold text-destructive">
            112
          </a>{" "}
          ·{" "}
          <Link to="/notfall" className="underline">
            Erste Hilfe
          </Link>
        </p>
      </aside>

      <div className="flex flex-wrap gap-2">
        <Link
          to="/substances"
          search={{ s: s.id }}
          className="inline-flex min-h-11 items-center gap-2 border border-border px-4 text-sm font-semibold hover:border-primary"
        >
          <BookOpen className="h-4 w-4" /> Im Substanz-Wiki öffnen
        </Link>
        <Link
          to="/chat"
          className="inline-flex min-h-11 items-center gap-2 border border-border px-4 text-sm font-semibold hover:border-primary"
        >
          Marleen fragen <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </article>
  );
}
