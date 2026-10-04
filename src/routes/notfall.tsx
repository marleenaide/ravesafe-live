import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import {
  Phone,
  HeartPulse,
  Siren,
  ShieldAlert,
  Wind,
  Brain,
  Zap,
  Thermometer,
  Volume2,
  Square,
  Sparkles,
  Syringe,
  FlaskConical,
  ExternalLink,
} from "lucide-react";
import { SaferUseCallout } from "@/components/SaferUseCallout";
import { loadEmergencyInfo, type EmergencyInfo } from "@/lib/emergencyInfo";

export const Route = createFileRoute("/notfall")({
  component: NotfallPage,
  head: () => ({
    meta: [
      { title: "Notfall — Erste Hilfe bei Drogen-Notfällen | RaveSafe" },
      {
        name: "description",
        content:
          "Was tun bei Atemstillstand, Bewusstlosigkeit, Krampfanfall oder Überhitzung? Schritt-für-Schritt-Erste-Hilfe und Notfallnummern — DACH.",
      },
      { property: "og:title", content: "Notfall — Erste Hilfe bei Drogen-Notfällen" },
      {
        property: "og:description",
        content: "112, stabile Seitenlage, Naloxon, Talkdown — schnell und ruhig erklärt.",
      },
      { property: "og:url", content: "https://ravesafe.app/notfall" },
    ],
    links: [{ rel: "canonical", href: "https://ravesafe.app/notfall" }],
  }),
});

const RECOVERY_STEPS = [
  "Naheliegenden Arm im 90-Grad-Winkel nach oben anwinkeln.",
  "Anderen Arm über die Brust, Handrücken an die Wange.",
  "Fernes Bein anwinkeln, am Knie zur Seite ziehen.",
  "Kopf leicht überstrecken, Mund öffnen — Atemweg frei.",
];

const EMERGENCY_COPY_TEXT =
  "Notfall: 112 rufen. Person ansprechen, Atmung prüfen. Atmet nicht normal: 30x Herzdruckmassage + 2 Atemstöße im Wechsel (oder nur drücken). Atmet, aber bewusstlos: stabile Seitenlage, dabeibleiben. Konsum offen sagen — die Polizei kommt in der Regel nicht automatisch mit.";

function NotfallPage() {
  // Double-Tap-Schutz für 112
  const [calling, setCalling] = useState(false);
  const callTimer = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (callTimer.current) window.clearTimeout(callTimer.current);
    },
    [],
  );

  function onCall112(e: React.MouseEvent<HTMLAnchorElement>) {
    if (calling) {
      e.preventDefault();
      return;
    }
    setCalling(true);
    callTimer.current = window.setTimeout(() => setCalling(false), 4000);
  }

  // Vorlesen der stabilen Seitenlage via SpeechSynthesis
  const [reading, setReading] = useState(false);
  const [ttsAvailable, setTtsAvailable] = useState(false);
  useEffect(() => {
    setTtsAvailable(typeof window !== "undefined" && "speechSynthesis" in window);
  }, []);

  function speakRecovery() {
    if (!ttsAvailable) return;
    if (reading) {
      window.speechSynthesis.cancel();
      setReading(false);
      return;
    }
    const text = "Stabile Seitenlage in vier Schritten. " + RECOVERY_STEPS.join(" ");
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = "de-DE";
    utter.rate = 0.95;
    utter.pitch = 1.05;
    utter.onend = () => setReading(false);
    utter.onerror = () => setReading(false);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utter);
    setReading(true);
  }

  useEffect(
    () => () => {
      if (ttsAvailable) window.speechSynthesis.cancel();
    },
    [ttsAvailable],
  );

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 space-y-6">
      <header className="space-y-2">
        <div className="inline-flex items-center gap-2 rounded-full bg-destructive/15 px-3 py-1 text-xs font-medium text-destructive ring-1 ring-destructive/30">
          <Siren className="h-3.5 w-3.5" /> Notfall
        </div>
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight">
          Erste Hilfe — schnell und ruhig.
        </h1>
        <p className="text-muted-foreground">
          Im Zweifel immer <strong className="text-foreground">112</strong> rufen. Lieber einmal zu
          viel als einmal zu wenig.
        </p>
      </header>

      <div className="space-y-1.5">
        <a
          href="tel:112"
          onClick={onCall112}
          aria-label="Notruf 112 anrufen"
          aria-disabled={calling}
          className={`flex items-center justify-center gap-3 rounded-2xl px-4 py-5 text-xl font-bold text-destructive-foreground shadow-lg ring-2 transition ${
            calling
              ? "bg-destructive/70 ring-destructive/30 pointer-events-none opacity-80"
              : "bg-destructive ring-destructive/40 hover:brightness-110 active:scale-[0.98]"
          }`}
        >
          <Phone className={`h-6 w-6 ${calling ? "animate-pulse" : ""}`} />
          {calling ? "Anruf wird gestartet…" : "112 anrufen"}
        </a>
        <p className="text-[11px] text-muted-foreground text-center">
          Tippt nur den Anruf an — RaveSafe speichert dabei keine Daten und sendet keine
          Standortinfos.
        </p>
      </div>

      <IceContact />

      <section
        aria-labelledby="sofort-check"
        className="rounded-2xl ring-1 ring-destructive/40 bg-destructive/5 p-4 space-y-3"
      >
        <h2 id="sofort-check" className="text-lg font-semibold">
          Sofort-Check in 3 Schritten
        </h2>
        <ol className="space-y-2.5 text-sm leading-relaxed">
          <li className="flex gap-3">
            <StepNo n={1} />
            <span>
              <strong>Ansprechen und an der Schulter rütteln.</strong> Reagiert die Person?
            </span>
          </li>
          <li className="flex gap-3">
            <StepNo n={2} />
            <span>
              <strong>Atmung 10 Sekunden prüfen:</strong> Kopf überstrecken, sehen, hören, fühlen.
            </span>
          </li>
          <li className="flex gap-3">
            <StepNo n={3} />
            <span className="space-y-1.5">
              <span className="block">
                <strong className="text-destructive">Atmet nicht normal:</strong> 112 +
                Herzdruckmassage (30× drücken, 2× beatmen — oder nur drücken).
              </span>
              <span className="block">
                <strong className="text-destructive">Atmet, reagiert aber nicht:</strong> 112 +{" "}
                <a href="#seitenlage" className="underline font-medium">
                  stabile Seitenlage
                </a>
                .
              </span>
              <span className="block">
                <strong>Reagiert:</strong> Nicht allein lassen, an einen ruhigen, kühlen Ort
                bringen, weiter beobachten. Wird es schlechter → 112.
              </span>
            </span>
          </li>
        </ol>
      </section>

      <section aria-labelledby="am-telefon" className="rounded-2xl glass p-4 space-y-2">
        <h2 id="am-telefon" className="flex items-center gap-2 text-lg font-semibold">
          <Phone className="h-4 w-4 text-destructive" /> Am Telefon sagen
        </h2>
        <ul className="text-sm leading-relaxed space-y-1 list-disc pl-5">
          <li>
            <strong>Wo?</strong> Adresse bzw. Club/Festival, Bühne, Eingang, Zelt-Nr.
          </li>
          <li>
            <strong>Was?</strong> Was ist passiert, atmet die Person, reagiert sie?
          </li>
          <li>
            <strong>Welche Substanzen</strong> und wann — ehrlich, auch Mischkonsum und Medikamente.
          </li>
          <li>
            <strong>Nicht auflegen</strong> — die Leitstelle stellt Fragen und leitet dich an.
          </li>
        </ul>
        <p className="text-xs text-muted-foreground">
          Auf Festival oder im Club zusätzlich Security, Sanitäter oder Awareness-Team holen lassen.
          112 funktioniert in DE, AT, CH und der ganzen EU — kostenlos, auch ohne Guthaben.
        </p>
      </section>

      <SaferUseCallout
        variant="emergency"
        title="Polizei kommt in der Regel nicht mit."
        collapsible
        copyText={EMERGENCY_COPY_TEXT}
      >
        Der Rettungsdienst hat Schweigepflicht. Sag offen, was konsumiert wurde — die Sanitäter
        brauchen das, um zu helfen. Die Polizei wird bei medizinischen Notfällen in DE/AT/CH in der
        Regel nicht automatisch informiert (Ausnahmen z. B. bei Gewalt oder Todesfall).
      </SaferUseCallout>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Symptome &amp; was zu tun ist</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Card icon={Wind} title="Atemstillstand / flache Atmung" tone="critical">
            112 rufen (Lautsprecher an). Auf den Rücken legen, Kopf überstrecken, Kinn anheben.
            Keine normale Atmung → sofort Herzdruckmassage: 30× fest in der Brustmitte drücken
            (100–120/min), dann 2 Atemstöße — oder nur drücken, ohne Pause. Defi (AED) holen lassen.
            Bei Opioid-Verdacht Naloxon-Nasenspray.
          </Card>
          <Card icon={Brain} title="Bewusstlos, atmet noch" tone="critical">
            112 rufen. Stabile Seitenlage, Atmung beobachten, dabeibleiben. Bei Erbrechen Mund
            ausräumen.
          </Card>
          <Card icon={Zap} title="Krampfanfall" tone="critical">
            Nicht festhalten. Kopf weich polstern, harte Kanten weg. Nichts in den Mund. Zeit
            merken. Nach Drogenkonsum immer 112 rufen. Danach stabile Seitenlage, dabeibleiben.
          </Card>
          <Card icon={Thermometer} title="Überhitzung" tone="high">
            Verwirrt, torkelt, heiße Haut, Krampf oder kaum ansprechbar → sofort 112 — das ist
            Hitzschlag. Raus aus der Hitze, Kleidung lockern, Haut nass machen (Hals, Achseln,
            Leisten), fächeln. Ansprechbar: schluckweise trinken (max. ~0,5 l pro Stunde). Nicht
            weitertanzen, nichts nachlegen.
          </Card>
          <Card icon={HeartPulse} title="Herzrasen / Brustschmerz" tone="critical">
            Brustschmerz, Engegefühl, Atemnot, Schweißausbruch oder Ausstrahlen in Arm/Kiefer →
            sofort 112. Hinsetzen mit aufrechtem Oberkörper (nicht flach hinlegen), enge Kleidung
            lockern, ruhig atmen. Kein weiterer Stim, kein Kaffee, kein Alkohol. Nicht allein
            lassen.
          </Card>
          <Card icon={Sparkles} title="Bad Trip / Panik" tone="high">
            Ruhiger, gedimmter Ort. Augenbinde, vertraute Musik. Mit fester, leiser Stimme: „Du bist
            sicher, das geht vorbei, ich bleibe da." Atmung mitführen (4-4-8). Kein zweites
            Psychedelikum, kein Alkohol. Wenn Panik in Aggression oder Krampf kippt → 112.
          </Card>
        </div>
      </section>

      <section id="seitenlage" className="scroll-mt-24 rounded-2xl glass p-5 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <HeartPulse className="h-4 w-4 text-destructive" /> Stabile Seitenlage in 4 Schritten
          </h2>
          {ttsAvailable && (
            <button
              type="button"
              onClick={speakRecovery}
              aria-pressed={reading}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium ring-1 transition min-h-9 ${
                reading
                  ? "bg-secondary/25 text-secondary ring-secondary/40"
                  : "bg-background/60 text-foreground/80 ring-border/60 hover:bg-background/80"
              }`}
            >
              {reading ? <Square className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              {reading ? "Stop" : "Vorlesen"}
            </button>
          )}
        </div>
        <ol className="list-decimal pl-5 text-sm leading-relaxed space-y-1">
          {RECOVERY_STEPS.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
      </section>

      <section className="rounded-2xl ring-1 ring-destructive/30 bg-destructive/5 p-5 space-y-2">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <Syringe className="h-4 w-4 text-destructive" /> Naloxon — Opioid-Notfall
        </h2>
        <p className="text-sm text-foreground/90">
          Naloxon (Nasenspray <strong>Nyxoid</strong> / <strong>Nalscue</strong>) kann eine
          opioidbedingte Atemdepression aufheben. Es ersetzt aber weder den Notruf noch
          Wiederbelebungsmaßnahmen.
        </p>
        <ol className="list-decimal pl-5 text-sm leading-relaxed space-y-1">
          <li>
            <strong>112 anrufen</strong> und Atmung prüfen. Leitstelle auf Lautsprecher stellen und
            ihren Anweisungen folgen.
          </li>
          <li>
            Bei Opioid-Verdacht eine Sprühdose Naloxon komplett in <strong>ein</strong> Nasenloch
            geben — voller Hub, nicht teilen.
          </li>
          <li>
            <strong>Keine normale Atmung (auch Schnappatmung): sofort Herzdruckmassage</strong>{" "}
            beginnen und einen AED holen lassen. Naloxon darf die Wiederbelebung nicht verzögern.
          </li>
          <li>
            <strong>Bewusstlos, aber normale Atmung:</strong> stabile Seitenlage, Atmung laufend
            kontrollieren und bei der Person bleiben.
          </li>
          <li>
            Nach 2–3 Min ohne ausreichende Reaktion kann eine zweite Dosis ins andere Nasenloch
            gegeben werden. Bei weiterhin fehlender normaler Atmung die Wiederbelebung fortsetzen.
          </li>
          <li>
            Naloxon kann kürzer wirken als das beteiligte Opioid — die Person nicht allein lassen
            und bis zur Übergabe an den Rettungsdienst weiter beobachten.
          </li>
        </ol>
        <p className="text-xs text-muted-foreground">
          Bezugsquellen: in DE über{" "}
          <a
            className="underline"
            href="https://naloxontraining.de"
            target="_blank"
            rel="noopener noreferrer"
          >
            naloxontraining.de
          </a>{" "}
          (Schulung + Kit), Suchthilfe-Stellen, in AT/CH über Substitutionsambulanzen und
          Drogenhilfe.
        </p>
      </section>

      <section className="rounded-2xl glass p-5 space-y-2">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <FlaskConical className="h-4 w-4 text-secondary" /> Drug-Checking DACH
        </h2>
        <p className="text-sm text-muted-foreground">
          Anonyme Substanz-Analyse vor dem Konsum — sinnvoll besonders bei MDMA, Kokain, „LSD"-Trips
          und unbekannten Pulvern. Ergebnisse fließen in regionale Frühwarnsysteme.
        </p>
        <ul className="text-sm space-y-1.5">
          <li>
            <a
              className="inline-flex items-center gap-1 underline font-medium"
              href="https://drugchecking.berlin"
              target="_blank"
              rel="noopener noreferrer"
            >
              drugchecking.berlin <ExternalLink className="h-3 w-3" />
            </a>{" "}
            <span className="text-muted-foreground">
              — Berlin (DE), Vista/Schwulenberatung/Fixpunkt
            </span>
          </li>
          <li>
            <a
              className="inline-flex items-center gap-1 underline font-medium"
              href="https://checkit.wien"
              target="_blank"
              rel="noopener noreferrer"
            >
              checkit.wien <ExternalLink className="h-3 w-3" />
            </a>{" "}
            <span className="text-muted-foreground">— Wien (AT), Suchthilfe Wien</span>
          </li>
          <li>
            <a
              className="inline-flex items-center gap-1 underline font-medium"
              href="https://saferparty.ch"
              target="_blank"
              rel="noopener noreferrer"
            >
              saferparty.ch <ExternalLink className="h-3 w-3" />
            </a>{" "}
            <span className="text-muted-foreground">— Zürich (CH), DIZ</span>
          </li>
          <li>
            <a
              className="inline-flex items-center gap-1 underline font-medium"
              href="https://www.saferparty.ch/angebote/drug-checking"
              target="_blank"
              rel="noopener noreferrer"
            >
              Bern / Luzern / Solothurn <ExternalLink className="h-3 w-3" />
            </a>{" "}
            <span className="text-muted-foreground">— mobile DIZ-Standorte</span>
          </li>
        </ul>
        <p className="text-[11px] text-muted-foreground italic">
          Hinweis: externe Anbieter, RaveSafe hat keinen Einfluss auf Verfügbarkeit, Öffnungszeiten
          oder Datenschutz.
        </p>
      </section>

      <section className="rounded-2xl glass p-5 space-y-2">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <ShieldAlert className="h-4 w-4 text-secondary" /> Hotlines &amp; Giftnotruf
        </h2>
        <ul className="text-sm space-y-1">
          <li>
            Sucht- &amp; Drogen-Hotline (DE):{" "}
            <a className="font-medium underline" href="tel:01806313031">
              01806 313031
            </a>
          </li>
          <li>
            Telefonseelsorge (DE):{" "}
            <a className="font-medium underline" href="tel:08001110111">
              0800 111 0 111
            </a>
          </li>
          <li>
            Drogennotruf (AT):{" "}
            <a className="font-medium underline" href="tel:+4314069595">
              01 406 95 95
            </a>
          </li>
          <li>
            Giftnotruf Berlin:{" "}
            <a className="font-medium underline" href="tel:03019240">
              030 19240
            </a>
          </li>
          <li>
            Giftnotruf Wien:{" "}
            <a className="font-medium underline" href="tel:+4314064343">
              +43 1 406 43 43
            </a>
          </li>
          <li>
            Tox Zürich:{" "}
            <a className="font-medium underline" href="tel:145">
              145
            </a>
          </li>
        </ul>
      </section>

      <section className="text-sm text-muted-foreground">
        <p>
          Mehr Details zu Substanzen findest du im{" "}
          <Link to="/substances" className="underline font-medium text-foreground">
            Substanz-Wiki
          </Link>{" "}
          und im{" "}
          <Link to="/mix" className="underline font-medium text-foreground">
            Mischkonsum-Check
          </Link>
          . Diese Seite ersetzt keine medizinische Versorgung.
        </p>
      </section>
    </div>
  );
}

function Card({
  icon: Icon,
  title,
  tone,
  children,
}: {
  icon: typeof Wind;
  title: string;
  tone: "critical" | "high";
  children: React.ReactNode;
}) {
  const ring =
    tone === "critical"
      ? "ring-destructive/40 bg-destructive/10"
      : "ring-orange-500/40 bg-orange-500/10";
  return (
    <article className={`rounded-2xl ring-1 p-4 ${ring} hover-lift`}>
      <h3 className="flex items-center gap-2 font-semibold">
        <Icon className="h-4 w-4" /> {title}
      </h3>
      <p className="mt-1 text-sm leading-relaxed text-foreground/90">{children}</p>
    </article>
  );
}

function StepNo({ n }: { n: number }) {
  return (
    <span
      aria-hidden="true"
      className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-destructive text-sm font-bold text-destructive-foreground"
    >
      {n}
    </span>
  );
}

/** Eigener Notfallkontakt (nur lokal im Browser gespeichert, siehe Einstellungen). */
function IceContact() {
  const [info, setInfo] = useState<EmergencyInfo | null>(null);
  useEffect(() => {
    setInfo(loadEmergencyInfo());
  }, []);
  if (!info) return null;
  const phone = info.contactPhone.replace(/[^+\d]/g, "");
  const medical = [
    info.allergies && `Allergien: ${info.allergies}`,
    info.conditions && `Vorerkrankungen: ${info.conditions}`,
    info.medications && `Medikamente: ${info.medications}`,
    info.bloodType && `Blutgruppe: ${info.bloodType}`,
  ].filter(Boolean) as string[];
  if (!phone && medical.length === 0) return null;
  return (
    <section aria-label="Meine Notfall-Infos" className="rounded-2xl glass p-4 space-y-2">
      {phone && (
        <a
          href={`tel:${phone}`}
          className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-border bg-background/60 px-4 py-3 font-semibold"
        >
          <Phone className="h-4 w-4" /> Notfallkontakt anrufen
          {info.contactName ? `: ${info.contactName}` : ""}
        </a>
      )}
      {medical.length > 0 && (
        <div className="text-sm">
          <div className="text-xs uppercase tracking-wider text-muted-foreground">
            Für die Sanitäter
          </div>
          <ul className="mt-1 space-y-0.5">
            {medical.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
