import { createFileRoute, Link } from "@tanstack/react-router";
import { useTranslation } from "@/lib/locale";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/impressum")({
  component: ImpressumPage,
  head: () =>
    pageMeta({
      title: "Impressum | RaveSafe",
      description:
        "Anbieter und Kontakt für RaveSafe: Justin Spoden, Herzogenrath.",
      path: "/impressum",
    }),
});

function ImpressumPage() {
  const tx = useTranslation();
  return (
    <article className="mx-auto max-w-3xl px-4 py-10 space-y-8">
      <h1 className="text-3xl font-bold">{tx("Impressum", "Legal notice")}</h1>
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">
          {tx("Anbieter", "Service provider")}
        </h2>
        <address className="not-italic leading-relaxed">
          Justin Spoden
          <br />
          Ruiferstraße 5<br />
          52145 Herzogenrath
          <br />
          {tx("Deutschland", "Germany")}
        </address>
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">{tx("Kontakt", "Contact")}</h2>
        <a
          href="mailto:Ravesafe.live@gmail.com"
          className="inline-flex min-h-11 items-center underline break-all"
        >
          Ravesafe.live@gmail.com
        </a>
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">
          {tx(
            "Verantwortlich für redaktionelle Inhalte",
            "Responsible for editorial content",
          )}
        </h2>
        <p>
          {tx(
            "Verantwortlich gemäß § 18 Abs. 2 MStV:",
            "Responsible under Section 18(2) MStV:",
          )}
        </p>
        <p>
          Justin Spoden, Ruiferstraße 5, 52145 Herzogenrath,{" "}
          {tx("Deutschland", "Germany")}
        </p>
      </section>
      <Link
        to="/datenschutz"
        className="inline-flex min-h-11 items-center underline"
      >
        {tx("Datenschutzerklärung", "Privacy policy")}
      </Link>
    </article>
  );
}
