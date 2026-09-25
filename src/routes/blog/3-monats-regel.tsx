import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Hourglass, Brain, CalendarClock, ShieldAlert, Sprout } from "lucide-react";
import { DetailGate } from "@/components/DetailGate";
import { DetailLevelSwitch } from "@/components/DetailLevelSwitch";

export const Route = createFileRoute("/blog/3-monats-regel")({
  component: ThreeMonthRulePage,
  head: () => ({
    meta: [
      { title: "MDMA 3-Monats-Regel: Was dahintersteckt — RaveSafe" },
      {
        name: "description",
        content:
          "Warum nach MDMA 3 Monate Pause empfohlen werden: Serotonin-Erschöpfung, Neurotoxizität und Erholung des Nervensystems — verständlich erklärt mit Fachebene.",
      },
      { property: "og:title", content: "MDMA 3-Monats-Regel: Was dahintersteckt — RaveSafe" },
      {
        property: "og:description",
        content:
          "Warum 3 Monate Pause nach MDMA? Die neurologische Begründung — von der Serotonin-Erschöpfung bis zur Erholung.",
      },
      { property: "og:type", content: "article" },
      { property: "og:url", content: "https://ravesafe.app/blog/3-monats-regel" },
    ],
    links: [{ rel: "canonical", href: "https://ravesafe.app/blog/3-monats-regel" }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "Article",
          headline: "MDMA 3-Monats-Regel: Was dahintersteckt",
          description:
            "Warum nach MDMA 3 Monate Pause empfohlen werden: Serotonin-Erschöpfung, Neurotoxizität und Erholung des Nervensystems.",
          url: "https://ravesafe.app/blog/3-monats-regel",
          inLanguage: "de-DE",
          publisher: { "@type": "Organization", name: "RaveSafe" },
        }),
      },
    ],
  }),
});

const TIMELINE = [
  {
    icon: Brain,
    phase: "0–24 Stunden",
    title: "Im Rausch: Serotonin-Flut",
    body: "MDMA öffnet die Serotonin-Transporter rückwärts: Vesikel werden geleert und gespeichertes Serotonin strömt massenhaft ins Zwischenhirn. Gleichzeitig steigt Dopamin, Oxytocin und Noradrenalin — das gibt Euphorie, Empathie und Energie.",
    expert:
      "SERT-Reverse-Transport + VMAT2-Disruption. Dopamin-Aufnahme in serotonerge Terminalien verschärft oxidativen Stress (DOPAL-vermittelte Toxizität). Hyperthermie potenziert die Toxizität deutlich.",
  },
  {
    icon: ShieldAlert,
    phase: "1–7 Tage",
    title: "Der Leerlauf",
    body: "Der Vorrat ist leergefegt: Stimmung, Schlaf und Geduld hängen durch. „Suicide Tuesday“ — das Tief in den Tagen danach — ist die direkte Folge. Wieder konsumieren in dieser Phase liefert wenig Wirkung, dafür maximalen Schaden.",
    expert:
      "Akute 5-HT-Depletion, gestörte Tryptophan-Hydroxylase, Cortisol-Hoch. Toleranz-Effekt: reduzierte akute Wirkung bei deutlich unverändertem Toxizitätsprofil — Nutzen sinkt, Schaden bleibt.",
  },
  {
    icon: Sprout,
    phase: "2–6 Wochen",
    title: "Langsame Auffüllung",
    body: "Der Körper synthetisiert neues Serotonin, die Transporter erholen sich. Schlaf und Stimmung normalisieren sich meist, subtropische Effekte wie leichte Vergesslichkeit oder Geduldsschwäche können bleiben. Wer früher wieder konsumiert, startet aus einem halbvollen Tank.",
    expert:
      "SERT-Dichte im Tierversuch nach ca. 2–6 Wochen partiell regeneriert. Human-SPECT-Daten zeigen bei regelmäßigen Nutzern deutlich reduzierte SERT-Bindung — die Reversibilität bei einmaliger Gelegenheitsnutzung ist besser belegt als bei chronischem Konsum.",
  },
  {
    icon: CalendarClock,
    phase: "ab ~3 Monaten",
    title: "Zurück auf Ausgangsniveau",
    body: "Nach etwa drei Monaten gelten die Serotoninsysteme bei gelegentlichem Konsum als weitgehend erholt — nicht bewiesen für jeden, aber die bestbelegte Vorsorgezahl, die wir haben. Deshalb: eine Woche Party ≠ drei Monate Schonfrist.",
    expert:
      "Die 3-Monats-Regel stammt aus britischen Harm-Reduction-Leitlinien (ursprünglich Ecstasy & Co.), basierend auf Tiertoxizitäts- und SERT-Erholungsdaten. Keine harte Schwelle, sondern eine precautionary Mindestangabe — individuell variabel, abhängig von Dosis, Häufigkeit, Körpergewicht und Schlaf.",
  },
];

function ThreeMonthRulePage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-6 space-y-8">
      <Link
        to="/"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> zur Startseite
      </Link>

      <header className="space-y-3">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <div className="flex items-center gap-2">
              <Hourglass className="h-5 w-5 text-secondary" />
              <h1 className="text-2xl font-bold leading-tight">
                MDMA 3-Monats-Regel: Warum die Pause zählt
              </h1>
            </div>
            <p className="mt-2 text-sm text-muted-foreground max-w-prose">
              Die Drei-Monats-Regel ist der meistzitierte — und am häufigsten ignorierte — Grundsatz
              beim Ecstasy-Konsum. Hier steht, was in deinem Gehirn tatsächlich passiert und warum
              drei Monate keine willkürliche Zahl sind.
            </p>
          </div>
          <DetailLevelSwitch size="sm" />
        </div>
        <p className="text-xs rounded-xl glass ring-1 ring-destructive/30 border-l-2 border-destructive px-3 py-2 text-muted-foreground">
          <span className="font-semibold text-foreground">Wichtig:</span> Bei akuten Notfällen —
          Überhitzung, Krampfanfall, Bewusstlosigkeit — sofort den Rettungswagen rufen:{" "}
          <span className="font-bold">112</span>, ohne Angst vor Konsequenzen. Mehr unter{" "}
          <Link to="/notfall" className="text-secondary underline">
            Notfall
          </Link>
          .
        </p>
      </header>

      <section className="space-y-3">
        <h2 className="text-xs uppercase tracking-wider text-muted-foreground">Die Zeitleiste</h2>
        <div className="grid gap-3 md:grid-cols-2">
          {TIMELINE.map(({ icon: Icon, phase, title, body, expert }) => (
            <article key={phase} className="rounded-2xl glass p-5 space-y-3">
              <header className="flex items-start gap-3">
                <div className="h-11 w-11 rounded-xl bg-aurora animate-aurora grid place-items-center text-primary-foreground shrink-0">
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs uppercase tracking-wider text-secondary">{phase}</div>
                  <h3 className="font-semibold leading-tight">{title}</h3>
                </div>
              </header>
              <p className="text-sm leading-relaxed">{body}</p>
              <DetailGate min="expert">
                <p className="text-xs text-muted-foreground leading-relaxed border-l-2 border-secondary/60 pl-3">
                  <span className="font-semibold text-secondary">Fachebene:</span> {expert}
                </p>
              </DetailGate>
            </article>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-xs uppercase tracking-wider text-muted-foreground">
          Warum gerade 3 Monate?
        </h2>
        <div className="rounded-2xl glass p-5 space-y-3">
          <p className="text-sm leading-relaxed">
            Die Zahl stammt aus der britischen Schadensminderungs-Szene und ist keine exakte
            Messung, sondern eine Vorsorge-Empfehlung: Sie orientiert sich daran, wie lange
            Serotonin-Vorräte und Transporter nach einem Konsum erfahrungsgemäß brauchen, um sich zu
            erholen. Zwei Dinge sprechen für die Regel:
          </p>
          <ul className="text-sm leading-relaxed space-y-2 list-disc pl-5">
            <li>
              <span className="font-semibold">Neuroprotektion:</span> MDMA ist bei jedem Konsum
              potenziell toxisch für die Serotonin-Zellenden — die Pause verhindert, dass der
              Schaden sich mit jedem Mal aufsummiert.
            </li>
            <li>
              <span className="font-semibold">Wirkqualität:</span> Wer aus einem geleerten System
              konsumiert, erlebt weniger Euphorie, mehr Kater, aber dieselbe körperliche Belastung.
              Mehr Konsum kauft keine Wirkung zurück.
            </li>
          </ul>
          <p className="text-sm leading-relaxed">
            Die Regel ist eine Untergrenze, kein Freibrief: Bei höheren Dosen, Mischkonsum oder
            Vorerkrankungen (Depression, Angststörungen, Herz-Kreislauf) gilt: seltener oder gar
            nicht. Wer regelmäßig konsumiert, sollte sich bewusst machen, dass die Erholung dann
            deutlich länger als 3 Monate dauern kann.
          </p>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-xs uppercase tracking-wider text-muted-foreground">
          Was die Erholung wirklich unterstützt
        </h2>
        <div className="grid gap-3 md:grid-cols-2">
          <div className="rounded-2xl glass p-4">
            <h3 className="font-semibold">Schlaf — der wichtigste Faktor</h3>
            <p className="mt-1 text-sm text-muted-foreground leading-relaxed">
              Serotonin-Resynthese und Transporter-Reparatur laufen vor allem im Tiefschlaf. Eine
              Woche konsequent guter Schlaf bringt mehr als jedes Supplement.
            </p>
          </div>
          <div className="rounded-2xl glass p-4">
            <h3 className="font-semibold">Ernährung</h3>
            <p className="mt-1 text-sm text-muted-foreground leading-relaxed">
              Tryptophan-haltige Lebensmittel (Eier, Käse, Hafer, Nüsse) liefern den Rohstoff für
              neues Serotonin. B-Vitamine als Cofaktoren. Alkohol bremst die Erholung.
            </p>
          </div>
          <div className="rounded-2xl glass p-4">
            <h3 className="font-semibold">Bewegung & Tageslicht</h3>
            <p className="mt-1 text-sm text-muted-foreground leading-relaxed">
              Moderate Bewegung und Tageslicht steigern BDNF und stabilisieren die Stimmung — kein
              Hochleistungssport in der Erholungsphase, aber regelmäßigem Spaziergang geht nichts
              darüber.
            </p>
          </div>
          <div className="rounded-2xl glass p-4">
            <h3 className="font-semibold">Geduld statt Nachlegen</h3>
            <p className="mt-1 text-sm text-muted-foreground leading-relaxed">
              Wenn das Tief länger als zwei Wochen anhält oder Suizidgedanken auftauchen: fachliche
              Hilfe holen — Telefonseelsorge 0800 111 0 111 (kostenlos, anonym, rund um die Uhr).
            </p>
          </div>
        </div>
      </section>

      <section className="rounded-2xl glass p-5 space-y-3">
        <h2 className="text-sm font-semibold">Dein Status im Blick behalten</h2>
        <p className="text-sm text-muted-foreground leading-relaxed">
          RaveSafe rechnet automatisch aus, wie lange dein letzter MDMA-Konsum zurückliegt und ob
          die empfohlene Pause eingehalten ist — Werte: <strong>mind. 30 Tage</strong>,{" "}
          <strong>ideal 90 Tage</strong> (Drei-Monats-Regel).
        </p>
        <div className="flex flex-wrap gap-3">
          <Link
            to="/tolerance"
            className="rounded-full px-4 py-2 text-sm bg-aurora animate-aurora text-primary-foreground font-semibold"
          >
            Toleranz-Status prüfen
          </Link>
          <Link
            to="/log"
            className="rounded-full px-4 py-2 text-sm ring-1 ring-border hover:bg-muted/40"
          >
            Konsum-Protokoll öffnen
          </Link>
          <Link
            to="/aftercare"
            className="rounded-full px-4 py-2 text-sm ring-1 ring-border hover:bg-muted/40"
          >
            Aftercare-Tipps
          </Link>
        </div>
      </section>
    </div>
  );
}
