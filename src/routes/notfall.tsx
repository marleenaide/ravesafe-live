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
import { useLocale, useTranslation } from "@/lib/locale";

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

const RECOVERY_STEPS_DE = [
  "Naheliegenden Arm im 90-Grad-Winkel nach oben anwinkeln.",
  "Anderen Arm über die Brust, Handrücken an die Wange.",
  "Fernes Bein anwinkeln, am Knie zur Seite ziehen.",
  "Kopf leicht überstrecken, Mund öffnen — Atemweg frei.",
];

const RECOVERY_STEPS_EN = [
  "Place the nearer arm at a 90-degree angle.",
  "Bring the other arm across the chest and place the back of the hand against the cheek.",
  "Bend the far leg and pull at the knee to roll the person towards you.",
  "Tilt the head slightly back and open the mouth to keep the airway clear.",
];

const EMERGENCY_COPY_TEXT_DE =
  "Notfall: 112 rufen. Person ansprechen, Atmung prüfen. Atmet nicht normal: 30x Herzdruckmassage + 2 Atemstöße im Wechsel (oder nur drücken). Atmet, aber bewusstlos: stabile Seitenlage, dabeibleiben. Konsum offen sagen — die Polizei kommt in der Regel nicht automatisch mit.";

const EMERGENCY_COPY_TEXT_EN =
  "Emergency: call 112. Speak to the person and check breathing. If they are not breathing normally: start CPR with 30 chest compressions and 2 rescue breaths (or continuous compressions). If they are unconscious but breathing normally: use the recovery position and stay with them. Tell responders honestly what was taken.";

function NotfallPage() {
  const locale = useLocale();
  const tx = useTranslation();
  const recoverySteps = locale === "en" ? RECOVERY_STEPS_EN : RECOVERY_STEPS_DE;
  const emergencyCopyText = locale === "en" ? EMERGENCY_COPY_TEXT_EN : EMERGENCY_COPY_TEXT_DE;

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
    const text =
      tx("Stabile Seitenlage in vier Schritten. ", "Recovery position in four steps. ") +
      recoverySteps.join(" ");
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = locale === "en" ? "en-US" : "de-DE";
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
          <Siren className="h-3.5 w-3.5" /> {tx("Notfall", "Emergency")}
        </div>
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight">
          {tx("Erste Hilfe — schnell und ruhig.", "Emergency first aid — fast and calm.")}
        </h1>
        <p className="text-muted-foreground">
          {tx("Im Zweifel immer", "If in doubt, always call")}{" "}
          <strong className="text-foreground">112</strong>{" "}
          {tx("rufen. Lieber einmal zu viel als einmal zu wenig.", "rather than waiting too long.")}
        </p>
      </header>

      <div className="space-y-1.5">
        <a
          href="tel:112"
          onClick={onCall112}
          aria-label={tx("Notruf 112 anrufen", "Call emergency number 112")}
          aria-disabled={calling}
          className={`flex items-center justify-center gap-3 rounded-2xl px-4 py-5 text-xl font-bold text-destructive-foreground shadow-lg ring-2 transition ${
            calling
              ? "bg-destructive/70 ring-destructive/30 pointer-events-none opacity-80"
              : "bg-destructive ring-destructive/40 hover:brightness-110 active:scale-[0.98]"
          }`}
        >
          <Phone className={`h-6 w-6 ${calling ? "animate-pulse" : ""}`} />
          {calling ? tx("Anruf wird gestartet…", "Starting call…") : tx("112 anrufen", "Call 112")}
        </a>
        <p className="text-[11px] text-muted-foreground text-center">
          {tx(
            "Tippt nur den Anruf an — RaveSafe speichert dabei keine Daten und sendet keine Standortinfos.",
            "This only starts the phone call — RaveSafe does not store data or send your location.",
          )}
        </p>
      </div>

      <IceContact />

      <section
        aria-labelledby="sofort-check"
        className="rounded-2xl ring-1 ring-destructive/40 bg-destructive/5 p-4 space-y-3"
      >
        <h2 id="sofort-check" className="text-lg font-semibold">
          {tx("Sofort-Check in 3 Schritten", "Immediate check in 3 steps")}
        </h2>
        <ol className="space-y-2.5 text-sm leading-relaxed">
          <li className="flex gap-3">
            <StepNo n={1} />
            <span>
              <strong>
                {tx(
                  "Ansprechen und an der Schulter rütteln.",
                  "Speak to them and shake the shoulder.",
                )}
              </strong>{" "}
              {tx("Reagiert die Person?", "Do they respond?")}
            </span>
          </li>
          <li className="flex gap-3">
            <StepNo n={2} />
            <span>
              <strong>{tx("Atmung 10 Sekunden prüfen:", "Check breathing for 10 seconds:")}</strong>{" "}
              {tx(
                "Kopf überstrecken, sehen, hören, fühlen.",
                "Tilt the head back; look, listen and feel.",
              )}
            </span>
          </li>
          <li className="flex gap-3">
            <StepNo n={3} />
            <span className="space-y-1.5">
              <span className="block">
                <strong className="text-destructive">
                  {tx("Atmet nicht normal:", "Not breathing normally:")}
                </strong>{" "}
                {tx(
                  "112 + Herzdruckmassage (30× drücken, 2× beatmen — oder nur drücken).",
                  "112 + CPR (30 chest compressions, 2 rescue breaths — or continuous compressions).",
                )}
              </span>
              <span className="block">
                <strong className="text-destructive">
                  {tx("Atmet, reagiert aber nicht:", "Breathing normally, but unresponsive:")}
                </strong>{" "}
                112 +{" "}
                <a href="#seitenlage" className="underline font-medium">
                  {tx("stabile Seitenlage", "recovery position")}
                </a>
                .
              </span>
              <span className="block">
                <strong>{tx("Reagiert:", "Responsive:")}</strong>{" "}
                {tx(
                  "Nicht allein lassen, an einen ruhigen, kühlen Ort bringen, weiter beobachten. Wird es schlechter → 112.",
                  "Do not leave them alone. Move to a quiet, cool place and keep watching them. If they get worse → 112.",
                )}
              </span>
            </span>
          </li>
        </ol>
      </section>

      <section aria-labelledby="am-telefon" className="rounded-2xl glass p-4 space-y-2">
        <h2 id="am-telefon" className="flex items-center gap-2 text-lg font-semibold">
          <Phone className="h-4 w-4 text-destructive" />{" "}
          {tx("Am Telefon sagen", "Tell the dispatcher")}
        </h2>
        <ul className="text-sm leading-relaxed space-y-1 list-disc pl-5">
          <li>
            <strong>{tx("Wo?", "Where?")}</strong>{" "}
            {tx(
              "Adresse bzw. Club/Festival, Bühne, Eingang, Zelt-Nr.",
              "Address or club/festival, stage, entrance, tent number.",
            )}
          </li>
          <li>
            <strong>{tx("Was?", "What?")}</strong>{" "}
            {tx(
              "Was ist passiert, atmet die Person, reagiert sie?",
              "What happened? Is the person breathing and responding?",
            )}
          </li>
          <li>
            <strong>{tx("Welche Substanzen", "Which substances")}</strong>{" "}
            {tx(
              "und wann — ehrlich, auch Mischkonsum und Medikamente.",
              "and when — be honest, including combinations and medication.",
            )}
          </li>
          <li>
            <strong>{tx("Nicht auflegen", "Do not hang up")}</strong>{" "}
            {tx(
              "— die Leitstelle stellt Fragen und leitet dich an.",
              "— the dispatcher will ask questions and guide you.",
            )}
          </li>
        </ul>
        <p className="text-xs text-muted-foreground">
          {tx(
            "Auf Festival oder im Club zusätzlich Security, Sanitäter oder Awareness-Team holen lassen. 112 funktioniert in DE, AT, CH und der ganzen EU — kostenlos, auch ohne Guthaben.",
            "At a festival or club, also get security, medics or the awareness team. 112 works across the EU and is free to call.",
          )}
        </p>
      </section>

      <SaferUseCallout
        variant="emergency"
        title={tx(
          "Polizei kommt in der Regel nicht mit.",
          "Police are not normally sent automatically.",
        )}
        collapsible
        copyText={emergencyCopyText}
      >
        {tx(
          "Der Rettungsdienst hat Schweigepflicht. Sag offen, was konsumiert wurde — die Sanitäter brauchen das, um zu helfen. Die Polizei wird bei medizinischen Notfällen in DE/AT/CH in der Regel nicht automatisch informiert (Ausnahmen z. B. bei Gewalt oder Todesfall).",
          "Emergency medical staff are bound by confidentiality. Tell them honestly what was taken so they can help. Police are not normally notified automatically for medical emergencies in DE/AT/CH; exceptions can apply, for example in cases of violence or death.",
        )}
      </SaferUseCallout>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">
          {tx("Symptome & was zu tun ist", "Symptoms & what to do")}
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Card
            icon={Wind}
            title={tx("Atemstillstand / flache Atmung", "Not breathing / shallow breathing")}
            tone="critical"
          >
            {tx(
              "112 rufen (Lautsprecher an). Auf den Rücken legen, Kopf überstrecken, Kinn anheben. Keine normale Atmung → sofort Herzdruckmassage: 30× fest in der Brustmitte drücken (100–120/min), dann 2 Atemstöße — oder nur drücken, ohne Pause. Defi (AED) holen lassen. Bei Opioid-Verdacht Naloxon-Nasenspray.",
              "Call 112 on speaker. Lay the person on their back, tilt the head back and lift the chin. If they are not breathing normally → start CPR immediately: 30 firm chest compressions at 100–120/min, then 2 rescue breaths — or continuous compressions. Ask someone to get an AED. If opioids are suspected, give naloxone if available.",
            )}
          </Card>
          <Card
            icon={Brain}
            title={tx("Bewusstlos, atmet noch", "Unconscious, breathing normally")}
            tone="critical"
          >
            {tx(
              "112 rufen. Stabile Seitenlage, Atmung beobachten, dabeibleiben. Bei Erbrechen Mund ausräumen.",
              "Call 112. Use the recovery position, monitor breathing and stay with the person. If they vomit, clear the mouth.",
            )}
          </Card>
          <Card icon={Zap} title={tx("Krampfanfall", "Seizure")} tone="critical">
            {tx(
              "Nicht festhalten. Kopf weich polstern, harte Kanten weg. Nichts in den Mund. Zeit merken. Nach Drogenkonsum immer 112 rufen. Danach stabile Seitenlage, dabeibleiben.",
              "Do not restrain them. Cushion the head, move hard objects away and put nothing in the mouth. Time the seizure. After drug use, call 112. Afterwards, use the recovery position if they are breathing normally and stay with them.",
            )}
          </Card>
          <Card icon={Thermometer} title={tx("Überhitzung", "Overheating")} tone="high">
            {tx(
              "Verwirrt, torkelt, heiße Haut, Krampf oder kaum ansprechbar → sofort 112 — das ist Hitzschlag. Raus aus der Hitze, Kleidung lockern, Haut nass machen (Hals, Achseln, Leisten), fächeln. Ansprechbar: schluckweise trinken (max. ~0,5 l pro Stunde). Nicht weitertanzen, nichts nachlegen.",
              "Confused, staggering, hot skin, seizure or barely responsive → call 112 immediately; this can be heatstroke. Move out of the heat, loosen clothing, wet the skin (neck, armpits, groin) and fan them. If fully responsive, give small sips to drink. Stop dancing and do not take more substances.",
            )}
          </Card>
          <Card
            icon={HeartPulse}
            title={tx("Herzrasen / Brustschmerz", "Racing heart / chest pain")}
            tone="critical"
          >
            {tx(
              "Brustschmerz, Engegefühl, Atemnot, Schweißausbruch oder Ausstrahlen in Arm/Kiefer → sofort 112. Hinsetzen mit aufrechtem Oberkörper (nicht flach hinlegen), enge Kleidung lockern, ruhig atmen. Kein weiterer Stim, kein Kaffee, kein Alkohol. Nicht allein lassen.",
              "Chest pain, tightness, difficulty breathing, sweating or pain spreading to the arm/jaw → call 112 immediately. Sit them upright, loosen tight clothing and keep them calm. No more stimulants, caffeine or alcohol. Do not leave them alone.",
            )}
          </Card>
          <Card icon={Sparkles} title={tx("Bad Trip / Panik", "Bad trip / panic")} tone="high">
            {tx(
              'Ruhiger, gedimmter Ort. Augenbinde, vertraute Musik. Mit fester, leiser Stimme: „Du bist sicher, das geht vorbei, ich bleibe da." Atmung mitführen (4-4-8). Kein zweites Psychedelikum, kein Alkohol. Wenn Panik in Aggression oder Krampf kippt → 112.',
              "Move to a quiet, dim place. Use a calm, steady voice: “You are safe, this will pass, I am staying with you.” Help them slow their breathing. No more psychedelics or alcohol. If panic escalates to violence, seizure or a medical emergency → 112.",
            )}
          </Card>
        </div>
      </section>

      <section id="seitenlage" className="scroll-mt-24 rounded-2xl glass p-5 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <HeartPulse className="h-4 w-4 text-destructive" />{" "}
            {tx("Stabile Seitenlage in 4 Schritten", "Recovery position in 4 steps")}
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
              {reading ? "Stop" : tx("Vorlesen", "Read aloud")}
            </button>
          )}
        </div>
        <ol className="list-decimal pl-5 text-sm leading-relaxed space-y-1">
          {recoverySteps.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
      </section>

      <section className="rounded-2xl ring-1 ring-destructive/30 bg-destructive/5 p-5 space-y-2">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <Syringe className="h-4 w-4 text-destructive" />{" "}
          {tx("Naloxon — Opioid-Notfall", "Naloxone — opioid emergency")}
        </h2>
        <p className="text-sm text-foreground/90">
          {tx("Naloxon (Nasenspray ", "Naloxone (nasal spray ")}
          <strong>Nyxoid</strong> / <strong>Nalscue</strong>
          {tx(
            ") kann eine opioidbedingte Atemdepression aufheben. Es ersetzt aber weder den Notruf noch Wiederbelebungsmaßnahmen.",
            ") can reverse opioid-related respiratory depression, but it does not replace calling emergency services or resuscitation.",
          )}
        </p>
        <ol className="list-decimal pl-5 text-sm leading-relaxed space-y-1">
          <li>
            <strong>{tx("112 anrufen", "Call 112")}</strong>{" "}
            {tx(
              "und Atmung prüfen. Leitstelle auf Lautsprecher stellen und ihren Anweisungen folgen.",
              "and check breathing. Put the dispatcher on speaker and follow their instructions.",
            )}
          </li>
          <li>
            {tx(
              "Bei Opioid-Verdacht eine Sprühdose Naloxon komplett in",
              "If opioids are suspected, give one full naloxone spray into",
            )}{" "}
            <strong>{tx("ein", "one")}</strong>{" "}
            {tx(
              "Nasenloch geben — voller Hub, nicht teilen.",
              "nostril — use the full spray, do not split it.",
            )}
          </li>
          <li>
            <strong>
              {tx(
                "Keine normale Atmung (auch Schnappatmung): sofort Herzdruckmassage",
                "Not breathing normally (including gasping): start CPR immediately",
              )}
            </strong>{" "}
            {tx(
              "beginnen und einen AED holen lassen. Naloxon darf die Wiederbelebung nicht verzögern.",
              "and ask someone to get an AED. Naloxone must not delay CPR.",
            )}
          </li>
          <li>
            <strong>
              {tx("Bewusstlos, aber normale Atmung:", "Unconscious, but breathing normally:")}
            </strong>{" "}
            {tx(
              "stabile Seitenlage, Atmung laufend kontrollieren und bei der Person bleiben.",
              "use the recovery position, keep checking breathing and stay with the person.",
            )}
          </li>
          <li>
            {tx(
              "Nach 2–3 Min ohne ausreichende Reaktion kann eine zweite Dosis ins andere Nasenloch gegeben werden. Bei weiterhin fehlender normaler Atmung die Wiederbelebung fortsetzen.",
              "If there is no adequate response after 2–3 minutes, a second dose can be given into the other nostril. If normal breathing is still absent, continue CPR.",
            )}
          </li>
          <li>
            {tx(
              "Naloxon kann kürzer wirken als das beteiligte Opioid — die Person nicht allein lassen und bis zur Übergabe an den Rettungsdienst weiter beobachten.",
              "Naloxone can wear off before the opioid does — do not leave the person alone and keep monitoring them until emergency responders take over.",
            )}
          </li>
        </ol>
        <p className="text-xs text-muted-foreground">
          {tx("Bezugsquellen: in DE über", "Access/training in Germany:")}{" "}
          <a
            className="underline"
            href="https://naloxontraining.de"
            target="_blank"
            rel="noopener noreferrer"
          >
            naloxontraining.de
          </a>{" "}
          {tx(
            "(Schulung + Kit), Suchthilfe-Stellen, in AT/CH über Substitutionsambulanzen und Drogenhilfe.",
            "(training + kit) and local addiction-support services; in Austria/Switzerland, ask substitution or drug-support services.",
          )}
        </p>
      </section>

      <section className="rounded-2xl glass p-5 space-y-2">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <FlaskConical className="h-4 w-4 text-secondary" />{" "}
          {tx("Drug-Checking DACH", "Drug checking — DE / AT / CH")}
        </h2>
        <p className="text-sm text-muted-foreground">
          {tx(
            'Anonyme Substanz-Analyse vor dem Konsum — sinnvoll besonders bei MDMA, Kokain, „LSD"-Trips und unbekannten Pulvern. Ergebnisse fließen in regionale Frühwarnsysteme.',
            "Anonymous laboratory substance analysis before use — especially useful for MDMA, cocaine, alleged LSD and unknown powders. Results can feed regional early-warning systems.",
          )}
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
          {tx(
            "Hinweis: externe Anbieter, RaveSafe hat keinen Einfluss auf Verfügbarkeit, Öffnungszeiten oder Datenschutz.",
            "Note: these are external providers. RaveSafe does not control availability, opening hours or their privacy practices.",
          )}
        </p>
      </section>

      <section className="rounded-2xl glass p-5 space-y-2">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <ShieldAlert className="h-4 w-4 text-secondary" />{" "}
          {tx("Hotlines & Giftnotruf", "Hotlines & poison centres")}
        </h2>
        <ul className="text-sm space-y-1">
          <li>
            {tx("Sucht- & Drogen-Hotline (DE):", "Addiction & drug hotline (DE):")}{" "}
            <a className="font-medium underline" href="tel:01806313031">
              01806 313031
            </a>
          </li>
          <li>
            {tx("Telefonseelsorge (DE):", "Crisis support line (DE):")}{" "}
            <a className="font-medium underline" href="tel:08001110111">
              0800 111 0 111
            </a>
          </li>
          <li>
            {tx("Drogennotruf (AT):", "Drug emergency line (AT):")}{" "}
            <a className="font-medium underline" href="tel:+4314069595">
              01 406 95 95
            </a>
          </li>
          <li>
            {tx("Giftnotruf Berlin:", "Poison centre Berlin:")}{" "}
            <a className="font-medium underline" href="tel:03019240">
              030 19240
            </a>
          </li>
          <li>
            {tx("Giftnotruf Wien:", "Poison centre Vienna:")}{" "}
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
          {tx(
            "Mehr Details zu Substanzen findest du im",
            "More substance information is available in the",
          )}{" "}
          <Link to="/substances" className="underline font-medium text-foreground">
            {tx("Substanz-Wiki", "substance guide")}
          </Link>{" "}
          {tx("und im", "and the")}{" "}
          <Link to="/mix" className="underline font-medium text-foreground">
            {tx("Mischkonsum-Check", "mix checker")}
          </Link>
          .{" "}
          {tx(
            "Diese Seite ersetzt keine medizinische Versorgung.",
            "This page does not replace emergency medical care.",
          )}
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
  const tx = useTranslation();
  const [info, setInfo] = useState<EmergencyInfo | null>(null);
  useEffect(() => {
    setInfo(loadEmergencyInfo());
  }, []);
  if (!info) return null;
  const phone = info.contactPhone.replace(/[^+\d]/g, "");
  const medical = [
    info.allergies && `${tx("Allergien", "Allergies")}: ${info.allergies}`,
    info.conditions && `${tx("Vorerkrankungen", "Medical conditions")}: ${info.conditions}`,
    info.medications && `${tx("Medikamente", "Medication")}: ${info.medications}`,
    info.bloodType && `${tx("Blutgruppe", "Blood type")}: ${info.bloodType}`,
  ].filter(Boolean) as string[];
  if (!phone && medical.length === 0) return null;
  return (
    <section
      aria-label={tx("Meine Notfall-Infos", "My emergency information")}
      className="rounded-2xl glass p-4 space-y-2"
    >
      {phone && (
        <a
          href={`tel:${phone}`}
          className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-border bg-background/60 px-4 py-3 font-semibold"
        >
          <Phone className="h-4 w-4" /> {tx("Notfallkontakt anrufen", "Call emergency contact")}
          {info.contactName ? `: ${info.contactName}` : ""}
        </a>
      )}
      {medical.length > 0 && (
        <div className="text-sm">
          <div className="text-xs uppercase tracking-wider text-muted-foreground">
            {tx("Für die Sanitäter", "For emergency responders")}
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
