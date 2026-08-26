import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  FlaskConical,
  HeartPulse,
  Info,
  Siren,
} from "lucide-react";

export const Route = createFileRoute("/guides/candyflipping")({
  component: CandyflippingGuide,
  head: () => ({
    meta: [
      {
        title:
          "Candyflipping (LSD + MDMA): Safer-Use-Guide, Timing & Risiken — Rave Safe, have Fun",
      },
      {
        name: "description",
        content:
          "Evidenzbasierter Harm-Reduction-Guide zu Candyflipping (LSD + MDMA): Wirkung, kritisches Timing, Wechselwirkungen, Dosierungshinweise, Warnzeichen und Notfallverhalten.",
      },
      {
        property: "og:title",
        content: "Candyflipping (LSD + MDMA): Safer-Use-Guide — Rave Safe, have Fun",
      },
      {
        property: "og:description",
        content:
          "Timing, Risiken und Safer-Use-Regeln für die Kombination aus LSD und MDMA — sachlich, evidenzbasiert, ohne Verharmlosung.",
      },
      { property: "og:type", content: "article" },
      { property: "og:url", content: "https://ravesave-havefun.lovable.app/guides/candyflipping" },
    ],
    links: [
      { rel: "canonical", href: "https://ravesave-havefun.lovable.app/guides/candyflipping" },
    ],
  }),
});

const SECTIONS = [
  { id: "was-ist", label: "Was ist Candyflipping?" },
  { id: "wirkung", label: "Wirkung & Synergie" },
  { id: "timing", label: "Timing & Ablauf" },
  { id: "risiken", label: "Risiken & Wechselwirkungen" },
  { id: "safer-use", label: "Safer-Use-Regeln" },
  { id: "warnzeichen", label: "Warnzeichen & Notfall" },
] as const;

function CandyflippingGuide() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 space-y-10">
      <header className="space-y-4">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
          Guide · Mischkonsum
        </p>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">
          Candyflipping: LSD&nbsp;+&nbsp;MDMA
        </h1>
        <p className="text-muted-foreground text-lg leading-relaxed">
          Die Kombination aus LSD und MDMA zählt zu den bekanntesten „Flips" der
          psychedelischen Szene. Dieser Guide erklärt nüchtern, wie die Wirkstoffe
          zusammenwirken, welches Timing die meisten Risiken trägt — und wie du die
          Gefahren realistisch reduzierst.
        </p>
        <nav aria-label="Inhaltsverzeichnis" className="border border-border/60 bg-card/50 p-4">
          <ul className="grid gap-1.5 text-sm sm:grid-cols-2">
            {SECTIONS.map((s) => (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  className="text-muted-foreground hover:text-foreground hover:underline underline-offset-4"
                >
                  {s.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <aside className="flex items-start gap-3 border border-border/60 bg-card/50 p-4 text-sm">
          <Info className="h-5 w-5 shrink-0 text-secondary" />
          <p className="text-muted-foreground leading-relaxed">
            <strong className="text-foreground">Hinweis:</strong> Dieser Guide ersetzt keine
            medizinische Beratung und ist keine Anleitung zum Konsum. Er richtet sich an
            Menschen, die sich informieren möchten — mit dem Ziel, Schäden zu vermeiden.
            Alle Angaben ohne Gewähr; Stand: Szene- und Fachwissen (TripSit, EMCDDA,
            peer-reviewte Literatur).
          </p>
        </aside>
      </header>

      <section id="was-ist" className="space-y-3 scroll-mt-24">
        <h2 className="text-xl font-bold tracking-tight">
          <span className="text-primary mr-2 font-mono text-sm">01</span>
          Was ist Candyflipping?
        </h2>
        <p className="text-muted-foreground leading-relaxed">
          „Candyflipping" bezeichnet den kombinierten Konsum von{" "}
          <strong className="text-foreground">LSD</strong> (Psychedelikum, 5-HT
          <sub>2A</sub>-Agonist) und <strong className="text-foreground">MDMA</strong>{" "}
          (Entaktogen, Serotonin-/Dopamin-/Noradrenalin-Freisetzer). Die Idee: MDMA soll dem
          LSD-Trip emotionale Wärme und Angstfreiheit geben. Gleichzeitig addieren sich
          Kreislaufbelastung, Körpertemperatur und serotonerge Aktivität — die Kombination
          ist <strong className="text-foreground">kein</strong> risikoarmer „Doppel-Bonus",
          sondern eine anspruchsvolle Mischung mit eigenem Gefahrenprofil.
        </p>
      </section>

      <section id="wirkung" className="space-y-3 scroll-mt-24">
        <h2 className="text-xl font-bold tracking-tight">
          <span className="text-primary mr-2 font-mono text-sm">02</span>
          Wirkung &amp; Synergie
        </h2>
        <ul className="space-y-2 text-muted-foreground leading-relaxed">
          <li className="flex gap-2">
            <ArrowRight className="h-4 w-4 mt-1 shrink-0 text-secondary" />
            <span>
              <strong className="text-foreground">Verstärkte Optics &amp; Euphorie:</strong>{" "}
              Viele berichten intensivere Visuals und ein „weicheres" Trip-Gefühl — die
              angstlösende Wirkung des MDMA kann schwierige Trip-Phasen abfedern, muss es
              aber nicht.
            </span>
          </li>
          <li className="flex gap-2">
            <ArrowRight className="h-4 w-4 mt-1 shrink-0 text-secondary" />
            <span>
              <strong className="text-foreground">Deutlich längere Gesamtdauer:</strong>{" "}
              LSD wirkt 8–12&nbsp;h, MDMA 3–5&nbsp;h. Wer nachlegt, verlängert Belastung
              und Schlafverlust.
            </span>
          </li>
          <li className="flex gap-2">
            <ArrowRight className="h-4 w-4 mt-1 shrink-0 text-secondary" />
            <span>
              <strong className="text-foreground">Addierte Körperlast:</strong> Herzfrequenz,
              Blutdruck und Körpertemperatur steigen stärker als bei jeder Substanz allein
              — relevant bei engen, heißen Floors.
            </span>
          </li>
        </ul>
      </section>

      <section id="timing" className="space-y-3 scroll-mt-24">
        <h2 className="text-xl font-bold tracking-tight">
          <span className="text-primary mr-2 font-mono text-sm">03</span>
          Timing &amp; Ablauf
        </h2>
        <div className="flex items-start gap-3 border border-border/60 bg-card/50 p-4">
          <Clock className="h-5 w-5 shrink-0 text-secondary" />
          <div className="text-sm text-muted-foreground leading-relaxed space-y-2">
            <p>
              <strong className="text-foreground">Klassisches Muster:</strong> MDMA wird
              meist <strong className="text-foreground">3–4 Stunden nach der LSD-Einnahme</strong>{" "}
              genommen — also dann, wenn der LSD-Peak abflacht. Der Hintergrund: Beide
              Peaks gleichzeitig erhöhen die körperliche Spitzenbelastung und die
              Wahrscheinlichkeit von Überforderung deutlich.
            </p>
            <p>
              <strong className="text-foreground">Wichtig:</strong> MDMA zuerst und LSD
              später gilt als ungünstiger — der MDMA-Comedown (Erschöpfung, Reizbarkeit)
              kann direkt in den aufkommenden Trip kippen und Angstzustände begünstigen.
            </p>
            <p>
              <strong className="text-foreground">Nachlegen:</strong> Ein MDMA-Redose (falls
              überhaupt) sollte deutlich kleiner sein als die erste Dosis (Faustregel der
              Szene: max. die Hälfte) — mehr Serotonin-Freisetzung bedeutet mehr
              neurotoxische Last und schlechteres Nachgefühl.
            </p>
          </div>
        </div>
      </section>

      <section id="risiken" className="space-y-3 scroll-mt-24">
        <h2 className="text-xl font-bold tracking-tight">
          <span className="text-primary mr-2 font-mono text-sm">04</span>
          Risiken &amp; Wechselwirkungen
        </h2>
        <ul className="space-y-2 text-muted-foreground leading-relaxed">
          <li className="flex gap-2">
            <AlertTriangle className="h-4 w-4 mt-1 shrink-0 text-amber-500" />
            <span>
              <strong className="text-foreground">Überhitzung &amp; Dehydrierung:</strong>{" "}
              Beide Substanzen stören die Thermoregulation. Tanzen auf vollem Floor +
              zu wenig Trinken = gefährliche Kombination. Genauso riskant: zu viel Wasser
              auf einmal (Hyponatriämie) — ca. 0,25–0,5&nbsp;l pro Stunde reichen.
            </span>
          </li>
          <li className="flex gap-2">
            <AlertTriangle className="h-4 w-4 mt-1 shrink-0 text-amber-500" />
            <span>
              <strong className="text-foreground">Serotonerge Überlastung:</strong> Beide
              wirken auf das Serotonin-System. Vorerkrankungen, SSRI/SNRI/MAOI-Medikamente
              oder weitere Serotonerge (Tramadol, DXM) erhöhen das Risiko eines
              Serotonin-Syndroms erheblich.
            </span>
          </li>
          <li className="flex gap-2">
            <AlertTriangle className="h-4 w-4 mt-1 shrink-0 text-amber-500" />
            <span>
              <strong className="text-foreground">Psychische Intensität:</strong> Die
              Kombination ist schwerer „steuerbar" als LSD allein. Bei Vorgeschichte von
              Psychose, Angststörung oder bipolarer Störung: strikte Kontraindikation.
            </span>
          </li>
          <li className="flex gap-2">
            <AlertTriangle className="h-4 w-4 mt-1 shrink-0 text-amber-500" />
            <span>
              <strong className="text-foreground">Verunreinigungen:</strong> „LSD" ist
              manchmal NBOMe (gefährlich, bitter schmeckend), „MDMA" manchmal gestreckt
              oder falsch deklariert. Reagenztests und{" "}
              <Link to="/drugchecking" className="text-foreground underline underline-offset-4">
                Drug-Checking
              </Link>{" "}
              senken dieses Risiko.
            </span>
          </li>
        </ul>
      </section>

      <section id="safer-use" className="space-y-3 scroll-mt-24">
        <h2 className="text-xl font-bold tracking-tight">
          <span className="text-primary mr-2 font-mono text-sm">05</span>
          Safer-Use-Regeln
        </h2>
        <ol className="list-decimal space-y-2 pl-5 text-muted-foreground leading-relaxed">
          <li>
            <strong className="text-foreground">Beide Substanzen einzeln kennen</strong> —
            eine Kombination ist nie der erste Kontakt mit einem Wirkstoff.
          </li>
          <li>
            <strong className="text-foreground">Testen:</strong> Reagenztest nutzen (
            <Link to="/reagenztest" className="text-foreground underline underline-offset-4">
              Anleitung hier
            </Link>
            ), im besten Fall Drug-Checking-Angebot wahrnehmen.
          </li>
          <li>
            <strong className="text-foreground">Niedrig dosieren:</strong> Für die
            Kombination beide Dosen unter dem üblichen Solo-Level wählen.
          </li>
          <li>
            <strong className="text-foreground">Set &amp; Setting:</strong> Vertraute
            Umgebung oder ruhige Ecke auf dem Event, nüchterne Bezugsperson (Tripsitter)
            in Reichweite.
          </li>
          <li>
            <strong className="text-foreground">Körperpflege:</strong> Pausen, frische Luft,
            moderates Trinken, Elektrolyte, vorher essen &amp; schlafen.
          </li>
          <li>
            <strong className="text-foreground">Kein Mischen mit weiteren Substanzen</strong>{" "}
            — Alkohol, Cannabis auf dem Peak und Stimulanzien erhöhen Chaos- und
            Kreislaufrisiko deutlich.
          </li>
          <li>
            <strong className="text-foreground">Danach:</strong> Ausruhen, kein
            Serotonin-„Booster"-Nachlegen, ein paar Tage Pause einplanen (
            <Link to="/aftercare" className="text-foreground underline underline-offset-4">
              Aftercare-Guide
            </Link>
            ).
          </li>
        </ol>
      </section>

      <section id="warnzeichen" className="space-y-3 scroll-mt-24">
        <h2 className="text-xl font-bold tracking-tight">
          <span className="text-primary mr-2 font-mono text-sm">06</span>
          Warnzeichen &amp; Notfall
        </h2>
        <div className="flex items-start gap-3 border border-destructive/50 bg-destructive/10 p-4 text-sm">
          <HeartPulse className="h-5 w-5 shrink-0 text-destructive" />
          <div className="text-muted-foreground leading-relaxed space-y-2">
            <p>
              <strong className="text-foreground">Sofort Hilfe holen bei:</strong>{" "}
              Körpertemperatur über 40&nbsp;°C, Krampfanfall, Bewusstlosigkeit, starkem
              Herzrasen mit Brustschmerz, Verwirrtheit mit Zittern/Muskelsteifheit
              (mögliches Serotonin-Syndrom) oder anhaltender Panik, die nicht beruhigbar
              ist.
            </p>
            <p>
              Auf vielen Events gibt es Psychedelic-Emergency-/Awareness-Teams — die helfen
              ohne Anzeige. Im Zweifel: <strong className="text-foreground">112</strong>.
              Ehrlich sagen, was genommen wurde, rettet Zeit.
            </p>
          </div>
        </div>
      </section>

      <footer className="space-y-4 border-t border-border/60 pt-6">
        <div className="grid gap-3 sm:grid-cols-2">
          <Link
            to="/mix"
            className="group border border-border/60 bg-card/50 p-4 transition-colors hover:border-primary/50"
          >
            <p className="flex items-center gap-2 font-semibold">
              <FlaskConical className="h-4 w-4 text-primary" />
              Im Mix-Check prüfen
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              LSD + MDMA und weitere Kombinationen mit Ampel-Bewertung.
            </p>
          </Link>
          <Link
            to="/notfall"
            className="group border border-border/60 bg-card/50 p-4 transition-colors hover:border-destructive/60"
          >
            <p className="flex items-center gap-2 font-semibold">
              <Siren className="h-4 w-4 text-destructive" />
              Notfall-Leitfaden
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Was tun, wenn etwas schiefgeht — Schritt für Schritt.
            </p>
          </Link>
        </div>
        <p className="text-xs text-muted-foreground">
          Weitere Hintergründe zu den Einzelsubstanzen findest du im{" "}
          <Link to="/substances" className="underline underline-offset-4">
            Substanz-Wiki
          </Link>{" "}
          (LSD, MDMA) und in der{" "}
          <Link to="/risks" className="underline underline-offset-4">
            Risikoübersicht
          </Link>
          .
        </p>
      </footer>
    </div>
  );
}
