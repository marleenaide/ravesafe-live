import { createFileRoute, Link, notFound, redirect } from "@tanstack/react-router";
import { AlertTriangle, ArrowRight, GitMerge, ShieldAlert } from "lucide-react";
import { HARM_REDUCTION } from "@/lib/substances";
import {
  BASIS_LABEL,
  evaluatePair,
  EVIDENCE_META,
  FLAG_META,
  RISK_GRADE_META,
} from "@/lib/mixEngine";
import {
  findBaseSubstance,
  isIndexedMix,
  mixPairsFor,
  mixSlug,
  parseMixSlug,
  substanceSlug,
  SUBSTANCES_DATA_DATE,
} from "@/lib/seoIndex";
import { clip, pageMeta, SITE_URL } from "@/lib/seo";

export const Route = createFileRoute("/mix_/$pair")({
  loader: ({ params }) => {
    const parsed = parseMixSlug(params.pair);
    if (!parsed) throw notFound();
    const canonical = mixSlug(parsed.a.id, parsed.b.id);
    if (params.pair !== canonical) {
      throw redirect({ to: "/mix/$pair", params: { pair: canonical }, statusCode: 301 });
    }
    return { a: parsed.a.id, b: parsed.b.id, slug: canonical, indexed: isIndexedMix(canonical) };
  },
  head: ({ loaderData }) => {
    if (!loaderData) return {};
    const a = findBaseSubstance(loaderData.a)!;
    const b = findBaseSubstance(loaderData.b)!;
    const r = evaluatePair(a.id, b.id);
    const meta = RISK_GRADE_META[r.grade];
    const title = `${a.name} + ${b.name}: Mischkonsum-Risiko (${meta.short}) | RaveSafe`;
    const description = clip(
      `${a.name} und ${b.name} kombinieren? ${meta.label}: ${r.reason} Warnzeichen, Safer-Use-Regeln und wann du 112 rufen solltest.`,
    );
    const m = pageMeta({
      title,
      description,
      path: `/mix/${loaderData.slug}`,
      noindex: !loaderData.indexed,
    });
    return {
      ...m,
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "Start", item: `${SITE_URL}/` },
              { "@type": "ListItem", position: 2, name: "Mix-Check", item: `${SITE_URL}/mix` },
              { "@type": "ListItem", position: 3, name: `${a.name} + ${b.name}` },
            ],
          }),
        },
      ],
    };
  },
  component: MixPairPage,
});

function MixPairPage() {
  const data = Route.useLoaderData();
  const a = findBaseSubstance(data.a)!;
  const b = findBaseSubstance(data.b)!;
  const r = evaluatePair(a.id, b.id);
  const meta = RISK_GRADE_META[r.grade];
  const hr = HARM_REDUCTION[r.legacyLevel];
  const related = [...mixPairsFor(a.id), ...mixPairsFor(b.id)]
    .filter((p) => p.slug !== data.slug)
    .filter((p, i, arr) => arr.findIndex((x) => x.slug === p.slug) === i)
    .slice(0, 12);
  const [y, m, d] = SUBSTANCES_DATA_DATE.split("-");

  return (
    <article className="mx-auto max-w-3xl px-4 py-8 space-y-8">
      <nav aria-label="Brotkrumen" className="text-xs text-muted-foreground">
        <Link to="/" className="hover:text-foreground">
          Start
        </Link>{" "}
        /{" "}
        <Link to="/mix" className="hover:text-foreground">
          Mix-Check
        </Link>{" "}
        /{" "}
        <span className="text-foreground">
          {a.name} + {b.name}
        </span>
      </nav>

      <header className="space-y-3">
        <span className="tag-label">Mischkonsum</span>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
          {a.name} + {b.name}
        </h1>
        <div className={`border p-4 ${meta.bg}`}>
          <p className={`text-lg font-bold ${meta.color}`}>{meta.label}</p>
          <p className="mt-1 text-sm">{r.reason}</p>
          {r.mechanism && <p className="mt-2 text-sm text-muted-foreground">{r.mechanism}</p>}
          <p className="mt-3 text-xs text-muted-foreground">{meta.description}</p>
        </div>
        <p className="text-xs text-muted-foreground">
          Grundlage: {BASIS_LABEL[r.basis]} · {EVIDENCE_META[r.evidence].label} (
          {EVIDENCE_META[r.evidence].description})
        </p>
      </header>

      {r.flags.length > 0 && (
        <section className="space-y-2" aria-labelledby="belastung">
          <h2 id="belastung" className="text-xl font-bold">
            Was belastet wird
          </h2>
          <ul className="grid gap-px bg-border sm:grid-cols-2">
            {r.flags.map((f) => (
              <li key={f} className="bg-background p-3 text-sm">
                <span aria-hidden="true">{FLAG_META[f].icon}</span>{" "}
                <strong>{FLAG_META[f].label}</strong>
                <span className="block text-xs text-muted-foreground">{FLAG_META[f].hint}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {hr && (
        <section className="space-y-4" aria-labelledby="saferuse">
          <h2 id="saferuse" className="text-xl font-bold">
            Safer Use & Notfall
          </h2>
          <p className="text-sm">{hr.intent}</p>
          {hr.abort.length > 0 && (
            <div className="border-l-2 border-destructive/70 bg-destructive/10 p-3">
              <p className="flex items-center gap-2 text-sm font-semibold">
                <AlertTriangle className="h-4 w-4 text-destructive" /> Sofort abbrechen / 112, wenn
                …
              </p>
              <ul className="mt-2 list-disc pl-5 space-y-1 text-sm">
                {hr.abort.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            </div>
          )}
          {hr.waiting.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold">Abstände & Dosis</h3>
              <ul className="mt-1 list-disc pl-5 space-y-1 text-sm">
                {hr.waiting.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            </div>
          )}
          {hr.warningSigns.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold">Warnzeichen</h3>
              <ul className="mt-1 list-disc pl-5 space-y-1 text-sm">
                {hr.warningSigns.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            </div>
          )}
          {hr.actions.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold">Was du tun kannst</h3>
              <ul className="mt-1 list-disc pl-5 space-y-1 text-sm">
                {hr.actions.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      <section className="space-y-2" aria-labelledby="substanzen">
        <h2 id="substanzen" className="text-xl font-bold">
          Die Substanzen
        </h2>
        <ul className="grid gap-px bg-border sm:grid-cols-2">
          {[a, b].map((s) => (
            <li key={s.id} className="bg-background">
              <Link
                to="/substances/$slug"
                params={{ slug: substanceSlug(s.id) }}
                className="block p-3 hover:bg-muted/20"
              >
                <span className="font-semibold">{s.name}</span>
                <span className="block text-xs text-muted-foreground">
                  {s.shortDescription} Dauer: {s.duration}.
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {related.length > 0 && (
        <section className="space-y-2" aria-labelledby="weitere">
          <h2 id="weitere" className="text-lg font-bold">
            Weitere Kombinationen
          </h2>
          <ul className="flex flex-wrap gap-2">
            {related.map((p) => {
              const pa = findBaseSubstance(p.a)!;
              const pb = findBaseSubstance(p.b)!;
              return (
                <li key={p.slug}>
                  <Link
                    to="/mix/$pair"
                    params={{ pair: p.slug }}
                    className="inline-flex min-h-10 items-center border border-border px-3 text-xs hover:border-primary"
                  >
                    {pa.name} + {pb.name}
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <aside className="border-l-2 border-destructive/60 bg-destructive/10 p-4 text-sm">
        <p className="flex items-center gap-2 font-semibold">
          <ShieldAlert className="h-4 w-4 text-destructive" /> Keine medizinische Beratung
        </p>
        <p className="mt-1 text-muted-foreground">
          Die Einschätzung folgt dem TripSit-Kombinationschart, EUDA/EMCDDA-Daten und Fachliteratur
          (Stand {d}.{m}.{y}) und ersetzt keinen ärztlichen Rat. Im Notfall:{" "}
          <a href="tel:112" className="font-semibold text-destructive">
            112
          </a>
          .
        </p>
      </aside>

      <Link
        to="/mix"
        className="inline-flex min-h-11 items-center gap-2 border border-border px-4 text-sm font-semibold hover:border-primary"
      >
        <GitMerge className="h-4 w-4" /> Weitere Substanzen im Mix-Check prüfen{" "}
        <ArrowRight className="h-4 w-4" />
      </Link>
    </article>
  );
}
