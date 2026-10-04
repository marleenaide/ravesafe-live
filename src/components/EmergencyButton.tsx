import { useEffect, useState } from "react";
import { useTranslation, useLocale } from "@/lib/locale";
import { contentText } from "@/lib/substanceLocale";
import { Link } from "@tanstack/react-router";
import {
  Siren,
  Phone,
  HeartPulse,
  ExternalLink,
  Wind,
  Brain,
  Zap,
  Thermometer,
  Frown,
  Activity,
  ArrowLeft,
  IdCard,
  Pencil,
  Save,
  Trash2,
  Maximize2,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  emptyEmergencyInfo,
  emergencyInfoSchema,
  hasAnyEmergencyInfo,
  loadEmergencyInfo,
  saveEmergencyInfo,
  clearEmergencyInfo,
  type EmergencyInfo,
} from "@/lib/emergencyInfo";
import { loadEntries, type LogEntry } from "@/lib/log";
import { setAiContext, clearAiContextKeys } from "@/lib/aiContext";

import { SUBSTANCES } from "@/lib/substances";
import {
  StepIllustration,
  ILLUSTRATION_LABEL,
  type IllusKey,
} from "@/components/EmergencyIllustrations";

const ILLUSTRATION_LABEL_EN: Record<IllusKey, string> = {
  recovery: "Recovery position",
  airway: "Open the airway",
  cpr: "Chest compressions",
  rescueBreath: "Rescue breaths",
  cooling: "Cool them down",
  seizurePad: "Cushion the head",
  noMouth: "Nothing in the mouth",
  sitUp: "Sit upright",
  breath: "Guided breathing",
  phone112: "Call 112",
  naloxone: "Naloxone spray",
  checkBreath: "Check breathing",
  talkdown: "Talkdown",
  shake: "Speak to them & shake the shoulder",
  coolRoom: "Cool place",
  hydrate: "Small sips of water",
  noSubstance: "Do not take more",
  stopwatch: "Time the seizure",
  blanket: "Warmth & grounding",
  quietRoom: "Quiet surroundings",
  clearMouth: "Clear the mouth",
  dontHold: "Do not restrain",
  dontStop: "Keep going",
};

type Translate = (de: string, en: string) => string;

const getScenarios = (tx: Translate): { label: string; to: string; hint: string }[] => [
  {
    label: tx("Opioid-Überdosis (Atemstillstand)", "Opioid overdose (not breathing)"),
    to: "/substances",
    hint: tx("Naloxon, Atemspende", "Naloxone, rescue breaths"),
  },
  {
    label: tx("Serotonin-Syndrom", "Serotonin syndrome"),
    to: "/risks",
    hint: tx("MDMA + SSRI/MAOI", "MDMA + SSRI/MAOI"),
  },
  {
    label: tx("GHB + Alkohol (Bewusstlosigkeit)", "GHB + alcohol (unconsciousness)"),
    to: "/mix",
    hint: tx("Atemdepression", "Respiratory depression"),
  },
  {
    label: tx("Bad Trip (Psychedelika)", "Bad trip (psychedelics)"),
    to: "/substances",
    hint: tx("Set & Setting, Talkdown", "Set & setting, talkdown"),
  },
  {
    label: tx("Stimulanzien-Überhitzung", "Stimulant overheating"),
    to: "/risks",
    hint: tx("Hyperthermie, Wasser, Pause", "Hyperthermia, water, rest"),
  },
  {
    label: tx("Benzo/Alkohol-Mix", "Benzo/alcohol mix"),
    to: "/mix",
    hint: tx("Atemdepression", "Respiratory depression"),
  },
];

const POISON: { region: string; number: string }[] = [
  { region: "Berlin", number: "030 19240" },
  { region: "München", number: "089 19240" },
  { region: "Bonn", number: "0228 19240" },
  { region: "Wien (AT)", number: "+43 1 406 43 43" },
  { region: "Zürich (CH)", number: "145" },
];

type SymptomId =
  "no_breathing" | "unconscious" | "seizure" | "overheating" | "chest_pain" | "panic";

interface Symptom {
  id: SymptomId;
  icon: LucideIcon;
  label: string;
  hint: string;
  severity: "critical" | "high" | "moderate";
}

const getSymptoms = (tx: Translate): Symptom[] => [
  {
    id: "no_breathing",
    icon: Wind,
    label: tx("Keine / flache Atmung", "No / shallow breathing"),
    hint: tx("blaue Lippen, kein Heben des Brustkorbs", "blue lips, chest does not rise"),
    severity: "critical",
  },
  {
    id: "unconscious",
    icon: Brain,
    label: tx("Bewusstlos / nicht ansprechbar", "Unconscious / unresponsive"),
    hint: tx(
      "reagiert nicht auf Anrufen oder Schmerzreiz",
      "does not respond to voice or a painful stimulus",
    ),
    severity: "critical",
  },
  {
    id: "seizure",
    icon: Zap,
    label: tx("Krampfanfall", "Seizure"),
    hint: tx("Zucken, Steifheit, Schaum vor dem Mund", "jerking, stiffness, foaming at the mouth"),
    severity: "critical",
  },
  {
    id: "chest_pain",
    icon: Activity,
    label: tx("Brustschmerz / Herzrasen extrem", "Chest pain / extremely fast heartbeat"),
    hint: tx("Druck auf der Brust, sehr schneller Puls", "pressure in the chest, very fast pulse"),
    severity: "high",
  },
  {
    id: "overheating",
    icon: Thermometer,
    label: tx("Überhitzung", "Overheating"),
    hint: tx("heiße trockene Haut, Verwirrung, >39 °C", "hot dry skin, confusion, >39 °C"),
    severity: "high",
  },
  {
    id: "panic",
    icon: Frown,
    label: tx("Panik / Bad Trip", "Panic / bad trip"),
    hint: tx("ansprechbar, atmet, fühlt sich verloren", "responsive, breathing, feels lost"),
    severity: "moderate",
  },
];

interface GuideStep {
  do: string;
  detail?: string;
  illus?: IllusKey;
}
interface Guide {
  title: string;
  call112: boolean;
  intro: string;
  steps: GuideStep[];
  followup?: { label: string; to: string };
}

const getGuides = (tx: Translate): Record<SymptomId, Guide> => ({
  no_breathing: {
    title: tx("Atemstillstand / Atemdepression", "Not breathing / respiratory depression"),
    call112: true,
    intro: tx(
      "Lebensbedrohlich. Jede Sekunde zählt — meistens Opioide, Benzos, GHB oder Mischkonsum.",
      "Life-threatening. Every second counts — often opioids, benzodiazepines, GHB or mixing substances.",
    ),
    steps: [
      {
        do: tx("112 anrufen", "Call 112"),
        detail: tx(
          "Lautsprecher an, Adresse zuerst.",
          "Turn on speakerphone. Give the address first.",
        ),
        illus: "phone112",
      },
      {
        do: tx(
          "Auf den Rücken legen, Kopf überstrecken, Kinn anheben",
          "Lay them on their back, tilt the head back, lift the chin",
        ),
        detail: tx("Atemweg frei machen.", "Open the airway."),
        illus: "airway",
      },
      {
        do: tx(
          "Keine normale Atmung? Sofort Herzdruckmassage: 30× drücken, dann 2 Atemstöße",
          "Not breathing normally? Start CPR immediately: 30 compressions, then 2 rescue breaths",
        ),
        detail: tx(
          "Mitte Brustkorb, 5–6 cm tief, 100–120/min. Ohne Beatmung: einfach durchgehend drücken. Defi (AED) holen lassen.",
          "Centre of the chest, 5–6 cm deep, 100–120/min. If you cannot give rescue breaths, keep compressing. Ask someone to get an AED.",
        ),
        illus: "cpr",
      },
      {
        do: tx(
          "Falls Naloxon (Nyxoid/Narcan) da ist: 1 Sprühstoß in ein Nasenloch",
          "If naloxone (Nyxoid/Narcan) is available: 1 spray into one nostril",
        ),
        detail: tx(
          "Bei Opioid-Verdacht. Nach 2–3 min ohne Besserung neues Spray ins andere Nasenloch. Herzdruckmassage dafür nur kurz unterbrechen.",
          "If opioids are suspected. After 2–3 min without improvement, use a new spray in the other nostril. Interrupt chest compressions only briefly.",
        ),
        illus: "naloxone",
      },
      {
        do: tx(
          "Nicht aufhören, bis Rettung übernimmt",
          "Keep going until emergency responders take over",
        ),
        detail: tx("Auch wenn es ewig wirkt.", "Even if it feels like forever."),
        illus: "dontStop",
      },
    ],
    followup: {
      label: tx("Mehr zu Opioiden & Naloxon", "More about opioids & naloxone"),
      to: "/substances",
    },
  },
  unconscious: {
    title: tx("Bewusstlos, aber atmet", "Unconscious, but breathing"),
    call112: true,
    intro: tx(
      "Stabile Seitenlage rettet Leben — verhindert Ersticken an Erbrochenem.",
      "The recovery position saves lives — it prevents choking on vomit.",
    ),
    steps: [
      {
        do: tx(
          "Ansprechen, Schulter rütteln, Schmerzreiz (Brustbein reiben)",
          "Speak to them, shake the shoulder, apply a painful stimulus (rub the breastbone)",
        ),
        detail: tx("Wirklich bewusstlos?", "Are they really unconscious?"),
        illus: "shake",
      },
      {
        do: tx("112 anrufen", "Call 112"),
        detail: tx(
          "Substanz(en) und Zeitpunkt ehrlich nennen.",
          "Be honest about the substance(s) and when they were taken.",
        ),
        illus: "phone112",
      },
      {
        do: tx("Atmung 10 Sek prüfen", "Check breathing for 10 seconds"),
        detail: tx(
          "Hören, sehen, fühlen. Keine Atmung → Herzdruckmassage.",
          "Listen, look and feel. No breathing → chest compressions.",
        ),
        illus: "checkBreath",
      },
      {
        do: tx("Stabile Seitenlage", "Recovery position"),
        detail: tx(
          "Arm 90°, andere Hand an Wange, fernes Bein anwinkeln, zu dir drehen, Kopf überstrecken.",
          "Arm at 90°, other hand against the cheek, bend the far leg, roll towards you, tilt the head back.",
        ),
        illus: "recovery",
      },
      {
        do: tx("Bleib daneben, beobachte Atmung", "Stay with them and watch their breathing"),
        detail: tx("Erbricht die Person, Mund ausräumen.", "If they vomit, clear the mouth."),
        illus: "clearMouth",
      },
    ],
  },
  seizure: {
    title: tx("Krampfanfall", "Seizure"),
    call112: true,
    intro: tx(
      "Häufig bei Stimulanzien-Überdosis, GHB-Entzug, Tramadol, Mischkonsum oder unbekannter RC.",
      "Often caused by stimulant overdose, GHB withdrawal, tramadol, mixed substance use or an unknown research chemical.",
    ),
    steps: [
      {
        do: tx("Person nicht festhalten", "Do not restrain the person"),
        detail: tx(
          "Krampf nicht stoppen wollen — Verletzungsgefahr.",
          "Do not try to stop the seizure — risk of injury.",
        ),
        illus: "dontHold",
      },
      {
        do: tx(
          "Umgebung sichern: harte Kanten weg, Kopf weich polstern",
          "Make the area safe: move hard objects away, cushion the head",
        ),
        detail: tx("Jacke unter den Kopf.", "Place a jacket under the head."),
        illus: "seizurePad",
      },
      {
        do: tx("Nichts in den Mund stecken", "Do not put anything in their mouth"),
        detail: tx(
          "Kein Löffel, kein Finger — Erstickungs- und Bissgefahr.",
          "No spoon, no fingers — risk of choking and bites.",
        ),
        illus: "noMouth",
      },
      {
        do: tx("112 rufen und Zeit messen", "Call 112 and time the seizure"),
        detail: tx(
          "Nach Drogenkonsum immer 112 — besonders bei erstem Anfall, >2–3 Min oder mehreren Anfällen.",
          "Always call 112 after drug use — especially for a first seizure, one lasting >2–3 min, or repeated seizures.",
        ),
        illus: "stopwatch",
      },
      {
        do: tx(
          "Nach dem Krampf: stabile Seitenlage, ansprechen, ruhig bleiben",
          "After the seizure: recovery position, speak to them, stay calm",
        ),
        detail: tx("Verwirrung danach ist normal.", "Confusion afterwards is normal."),
        illus: "recovery",
      },
    ],
    followup: { label: tx("Risiken nachschlagen", "Look up risks"), to: "/risks" },
  },
  overheating: {
    title: tx("Überhitzung / Hyperthermie", "Overheating / hyperthermia"),
    call112: true,
    intro: tx(
      "Klassiker bei MDMA, Amphetamin, Kokain, 2C-B + Tanzen + warmer Raum. Ab 40 °C lebensbedrohlich.",
      "Common with MDMA, amphetamine, cocaine, 2C-B + dancing + a warm room. Life-threatening from 40 °C.",
    ),
    steps: [
      {
        do: tx(
          "Verwirrt, Krampf, heiße Haut oder kaum ansprechbar? Sofort 112",
          "Confusion, seizure, hot skin or barely responsive? Call 112 immediately",
        ),
        detail: tx(
          "Das sind Zeichen eines Hitzschlags — lebensgefährlich.",
          "These are signs of heatstroke — life-threatening.",
        ),
        illus: "phone112",
      },
      {
        do: tx("Sofort raus aus der Hitze", "Get out of the heat immediately"),
        detail: tx(
          "Kühler Raum, Schatten, vor den Lüfter.",
          "Cool room, shade, in front of a fan.",
        ),
        illus: "coolRoom",
      },
      {
        do: tx("Kleidung lockern, Haut nass machen", "Loosen clothing and wet the skin"),
        detail: tx(
          "Lauwarmes Wasser auf Hals, Achseln, Leisten. Fächeln.",
          "Lukewarm water on the neck, armpits and groin. Fan them.",
        ),
        illus: "cooling",
      },
      {
        do: tx(
          "Schluckweise Wasser oder isotonisches Getränk",
          "Small sips of water or an isotonic drink",
        ),
        detail: tx(
          "Max ~500 ml/h — kein Wasser ex, sonst Hyponatriämie.",
          "Max ~500 ml/h — do not gulp down water; risk of hyponatraemia.",
        ),
        illus: "hydrate",
      },
      {
        do: tx("Nicht weiter tanzen, nicht nachlegen", "Stop dancing, do not take more"),
        detail: tx("Der Abend ist vorbei. Wirklich.", "The night is over. Really."),
        illus: "noSubstance",
      },
    ],
    followup: { label: tx("Stimulanzien-Risiken", "Stimulant risks"), to: "/risks" },
  },
  chest_pain: {
    title: tx("Brustschmerz / Herzrasen extrem", "Chest pain / extremely fast heartbeat"),
    call112: true,
    intro: tx(
      "Stimulanzien (Kokain, Speed, MDMA) + Vorerkrankung oder hohe Dosis können Herzinfarkt auslösen.",
      "Stimulants (cocaine, speed, MDMA) plus an existing condition or high dose can trigger a heart attack.",
    ),
    steps: [
      {
        do: tx("112 anrufen", "Call 112"),
        detail: tx(
          "Genau sagen: Brustschmerz, Substanz, Dosis.",
          "Be specific: chest pain, substance, dose.",
        ),
        illus: "phone112",
      },
      {
        do: tx(
          "Hinsetzen, Oberkörper hoch, beruhigen",
          "Sit them down, keep the upper body upright, reassure them",
        ),
        detail: tx(
          "Nicht hinlegen — erleichtert die Atmung.",
          "Do not lie them flat — this makes breathing easier.",
        ),
        illus: "sitUp",
      },
      {
        do: tx("Keine weitere Substanz, kein Alkohol", "No more substances, no alcohol"),
        detail: tx("Keine Aufputscher, kein Energy Drink.", "No stimulants, no energy drinks."),
        illus: "noSubstance",
      },
      {
        do: tx("Wenn Atmung aussetzt: Herzdruckmassage", "If breathing stops: chest compressions"),
        detail: tx(
          "100–120/min, ohne Pause bis Rettung kommt.",
          "100–120/min, without stopping until emergency responders arrive.",
        ),
        illus: "cpr",
      },
    ],
  },
  panic: {
    title: tx("Bad Trip / akute Panik", "Bad trip / acute panic"),
    call112: false,
    intro: tx(
      "Meistens psychisch, nicht akut lebensgefährlich — solange Atmung und Bewusstsein stabil sind.",
      "Usually psychological, with no immediate danger to life — as long as breathing and consciousness remain stable.",
    ),
    steps: [
      {
        do: tx("Ruhigen, vertrauten Ort aufsuchen", "Find a quiet, familiar place"),
        detail: tx(
          "Weg von Crowd, Stroboskop, lauter Musik.",
          "Away from the crowd, strobe lights and loud music.",
        ),
        illus: "quietRoom",
      },
      {
        do: tx("Atem führen: 4 Sek ein, 6 Sek aus", "Guide breathing: 4 seconds in, 6 seconds out"),
        detail: tx(
          "Gemeinsam atmen, sanft Hand auf den Bauch.",
          "Breathe together, gently place a hand on the belly.",
        ),
        illus: "breath",
      },
      {
        do: tx(
          "Sätze wie 'Das geht vorbei. Du bist sicher. Ich bleibe da.'",
          "Say things like 'This will pass. You are safe. I am staying here.'",
        ),
        detail: tx(
          "Talkdown — nicht diskutieren, nicht widersprechen.",
          "Talkdown — do not argue or contradict them.",
        ),
        illus: "talkdown",
      },
      {
        do: tx(
          "Wasser, evtl. Süßes, warme Decke",
          "Water, possibly something sweet, a warm blanket",
        ),
        detail: tx("Erdung über den Körper.", "Grounding through the body."),
        illus: "blanket",
      },
      {
        do: tx(
          "Bei Atemnot, Krampf, Bewusstlosigkeit → 112",
          "Difficulty breathing, seizure, unconsciousness → 112",
        ),
        detail: tx(
          "Auch bei Suizidgedanken sofort Hilfe holen.",
          "Get help immediately for suicidal thoughts too.",
        ),
        illus: "phone112",
      },
    ],
    followup: {
      label: tx("Drogenknigge & Awareness", "Drug etiquette & awareness"),
      to: "/knigge",
    },
  },
});

export function EmergencyButton() {
  const tx = useTranslation();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<SymptomId | null>(null);
  const [expanded, setExpanded] = useState<number | null>(null);

  // KI-Kontext: Notfall-UI offen → KI priorisiert 112 & Notfallzeichen
  useEffect(() => {
    if (open) {
      setAiContext({ emergencyActive: true });
      return () => clearAiContextKeys(["emergencyActive"]);
    }
  }, [open]);

  // BottomNav → öffnet Notfall-Dialog via globales Event
  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener("ravesave:open-emergency", onOpen);
    return () => window.removeEventListener("ravesave:open-emergency", onOpen);
  }, []);

  function reset() {
    setActive(null);
    setExpanded(null);
  }
  function closeAll() {
    setOpen(false);
    setTimeout(reset, 200);
  }

  const guide = active ? getGuides(tx)[active] : null;

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        if (!v) reset();
      }}
    >
      <DialogTrigger asChild>
        <button
          aria-label={tx("Notfall-Hilfe öffnen", "Open emergency help")}
          style={{
            bottom: "calc(env(safe-area-inset-bottom, 0px) + 1.25rem)",
            right: "calc(env(safe-area-inset-right, 0px) + 1rem)",
          }}
          className="fixed z-50 print:hidden hidden md:inline-flex items-center gap-2 rounded-full bg-destructive px-4 py-3 text-sm font-semibold text-destructive-foreground shadow-lg ring-2 ring-destructive/40 hover:brightness-110 hover:scale-[1.03] active:scale-95 transition motion-safe:animate-pulse motion-reduce:animate-none"
        >
          <Siren className="h-5 w-5" />
          <span>{tx("Notfall", "Emergency")}</span>
        </button>
      </DialogTrigger>

      <DialogContent className="max-w-lg max-h-[85dvh] sm:max-h-[90vh] overflow-y-auto overscroll-contain space-y-4">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-destructive">
            <Siren className="h-5 w-5" /> {tx("Notfall-Hilfe", "Emergency help")}
          </DialogTitle>
          <DialogDescription>
            {guide
              ? tx(
                  "Schritt-für-Schritt-Anleitung. Ruhig bleiben.",
                  "Step-by-step guide. Stay calm.",
                )
              : tx(
                  "Ruhig bleiben. Atmen. Person nicht allein lassen.",
                  "Stay calm. Breathe. Do not leave the person alone.",
                )}
          </DialogDescription>
        </DialogHeader>

        {/* Always-visible 112 */}
        <div className="space-y-1.5">
          <a
            href="tel:112"
            aria-label={tx("Notruf 112 anrufen", "Call emergency services on 112")}
            className="flex items-center justify-center gap-2 rounded-2xl bg-destructive px-4 py-4 text-lg font-bold text-destructive-foreground shadow-md hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-destructive/60"
          >
            <Phone className="h-6 w-6" /> {tx("112 anrufen", "Call 112")}
          </a>
          <p className="text-center text-xs text-muted-foreground">
            {tx("Oder ruf jetzt direkt ", "Or call ")}
            <strong className="text-foreground">112</strong>
            {tx(
              " an — kostenlos, EU-weit, ohne Guthaben.",
              " now — free across the EU, even without phone credit.",
            )}
          </p>
          <p className="text-center text-xs text-muted-foreground/80">
            {tx(
              "↓ Weiter unten: Symptom-Check, stabile Seitenlage, Hotlines.",
              "↓ Below: symptom check, recovery position, helplines.",
            )}
          </p>
        </div>

        {/* Medical ID — immer sichtbar, damit Ersthelfer:innen Infos finden */}
        <MedicalCard />

        {/* Übergabe für Rettungsdienst — neutral, ohne Bewertung */}
        <HandoverCard />

        {!guide && (
          <>
            <section className="space-y-2">
              <h3 className="text-sm font-semibold">
                {tx("Symptom-Quickcheck", "Quick symptom check")}
              </h3>
              <p className="text-xs text-muted-foreground">
                {tx(
                  "Was siehst du bei der betroffenen Person? Wähle das auffälligste Symptom.",
                  "What do you notice about the person? Select the most prominent symptom.",
                )}
              </p>
              <div className="grid gap-1.5">
                {getSymptoms(tx).map((s) => {
                  const Icon = s.icon;
                  const tone =
                    s.severity === "critical"
                      ? "bg-destructive/10 ring-destructive/40 hover:bg-destructive/20"
                      : s.severity === "high"
                        ? "bg-orange-500/10 ring-orange-500/40 hover:bg-orange-500/20"
                        : "bg-muted/20 ring-border hover:bg-muted/40";
                  return (
                    <button
                      key={s.id}
                      onClick={() => setActive(s.id)}
                      className={`flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left ring-1 transition ${tone}`}
                    >
                      <Icon className="h-5 w-5 shrink-0 mt-0.5" />
                      <span className="min-w-0">
                        <span className="block text-sm font-medium">{s.label}</span>
                        <span className="block text-xs text-muted-foreground">{s.hint}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="rounded-2xl bg-muted/20 p-4 space-y-2">
              <h3 className="flex items-center gap-2 text-sm font-semibold">
                <HeartPulse className="h-4 w-4 text-destructive" />{" "}
                {tx("Stabile Seitenlage — 4 Schritte", "Recovery position — 4 steps")}
              </h3>
              <ol className="space-y-1.5 text-sm leading-relaxed list-decimal pl-5">
                <li>
                  {tx("Naheliegenden Arm im 90°-Winkel ", "Bend the nearest arm at 90° ")}
                  <strong>{tx("nach oben", "pointing upwards")}</strong>
                  {tx(" anwinkeln.", ".")}
                </li>
                <li>
                  {tx("Anderen Arm über die Brust, ", "Bring the other arm across the chest, ")}
                  <strong>
                    {tx("Handrücken an die Wange", "back of the hand against the cheek")}
                  </strong>
                  .
                </li>
                <li>
                  {tx("Fernes Bein anwinkeln, am Knie ", "Bend the far leg and use the knee to ")}
                  <strong>{tx("zur Seite ziehen", "roll them onto their side")}</strong>.
                </li>
                <li>
                  {tx("Kopf ", "")}
                  <strong>{tx("leicht überstrecken", "Tilt the head back slightly")}</strong>
                  {tx(", Mund öffnen — Atemweg frei.", ", open the mouth — keep the airway clear.")}
                </li>
              </ol>
            </section>

            <section className="space-y-2">
              <h3 className="text-sm font-semibold">
                {tx("Szenario nachschlagen", "Look up a scenario")}
              </h3>
              <div className="grid gap-1.5">
                {getScenarios(tx).map((s) => (
                  <Link
                    key={s.label}
                    to={s.to}
                    onClick={closeAll}
                    className="flex items-center justify-between gap-2 rounded-lg bg-muted/20 px-3 py-2 text-sm hover:bg-muted/40 transition"
                  >
                    <span>
                      <span className="font-medium">{s.label}</span>
                      <span className="block text-xs text-muted-foreground">{s.hint}</span>
                    </span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                  </Link>
                ))}
              </div>
            </section>

            <section className="rounded-2xl bg-muted/10 p-4 space-y-2 text-xs">
              <h3 className="text-sm font-semibold text-foreground">
                {tx("Hotlines & Giftnotruf", "Helplines & poison information")}
              </h3>
              <ul className="space-y-1">
                <li>
                  {tx("Sucht- & Drogen-Hotline DE:", "Addiction & drug helpline (Germany):")}{" "}
                  <a className="font-medium underline" href="tel:01806313031">
                    01806 313031
                  </a>
                </li>
                <li>
                  {tx("Telefonseelsorge DE:", "Emotional support helpline (Germany):")}{" "}
                  <a className="font-medium underline" href="tel:08001110111">
                    0800 111 0 111
                  </a>
                </li>
                <li>
                  {tx("Drogennotruf AT:", "Drug emergency helpline (Austria):")}{" "}
                  <a className="font-medium underline" href="tel:+4314069595">
                    01 406 95 95
                  </a>
                </li>
              </ul>
              <details>
                <summary className="cursor-pointer text-muted-foreground">
                  {tx("Giftnotruf (DACH)", "Poison information (Germany, Austria, Switzerland)")}
                </summary>
                <ul className="mt-1 space-y-0.5">
                  {POISON.map((p) => (
                    <li key={p.region}>
                      {tx(
                        p.region,
                        (
                          {
                            München: "Munich",
                            "Wien (AT)": "Vienna (AT)",
                            "Zürich (CH)": "Zurich (CH)",
                          } as Record<string, string>
                        )[p.region] ?? p.region,
                      )}
                      :{" "}
                      <a className="underline" href={`tel:${p.number.replace(/\s/g, "")}`}>
                        {p.number}
                      </a>
                    </li>
                  ))}
                </ul>
              </details>
            </section>
          </>
        )}

        {guide && (
          <section className="space-y-3">
            <button
              onClick={reset}
              className="inline-flex items-center gap-1.5 min-h-11 px-3 -ml-3 rounded-lg text-sm text-muted-foreground hover:text-foreground hover:bg-muted/40"
            >
              <ArrowLeft className="h-4 w-4" />{" "}
              {tx("Zurück zum Symptom-Check", "Back to symptom check")}
            </button>

            <div className="rounded-2xl bg-destructive/10 ring-1 ring-destructive/30 p-4 space-y-2">
              <h3 className="text-base font-semibold text-destructive">{guide.title}</h3>
              <p className="text-sm leading-relaxed">{guide.intro}</p>
              {guide.call112 && (
                <p className="text-xs font-semibold text-destructive">
                  {tx(
                    "▸ Jetzt 112 anrufen, dann Schritte abarbeiten.",
                    "▸ Call 112 now, then follow the steps.",
                  )}
                </p>
              )}
            </div>

            <ol className="space-y-2">
              {guide.steps.map((step, i) => {
                const isOpen = expanded === i;
                const clickable = !!step.illus;
                return (
                  <li
                    key={i}
                    className={`rounded-xl bg-muted/20 p-3 ${
                      clickable ? "cursor-pointer hover:bg-muted/30 transition" : ""
                    }`}
                    onClick={() => clickable && setExpanded(isOpen ? null : i)}
                  >
                    <div className="flex gap-3">
                      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-destructive/20 text-sm font-bold text-destructive">
                        {i + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium leading-snug">{step.do}</p>
                        {step.detail && (
                          <p className="mt-0.5 text-xs text-muted-foreground leading-relaxed">
                            {step.detail}
                          </p>
                        )}
                      </div>
                      {step.illus && (
                        <div
                          className="shrink-0 grid h-12 w-16 place-items-center rounded-lg bg-background/60 ring-1 ring-border text-foreground"
                          aria-hidden
                        >
                          <StepIllustration name={step.illus} className="h-10 w-14" />
                        </div>
                      )}
                    </div>
                    {isOpen && step.illus && (
                      <div className="mt-3 rounded-xl bg-background/70 ring-1 ring-border p-4 flex flex-col items-center gap-2">
                        <span aria-hidden className="w-full flex justify-center">
                          <StepIllustration
                            name={step.illus}
                            className="h-28 w-full max-w-[260px] text-destructive"
                          />
                        </span>
                        <p className="text-xs font-medium text-muted-foreground">
                          {tx(ILLUSTRATION_LABEL[step.illus], ILLUSTRATION_LABEL_EN[step.illus])}
                        </p>
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
            <p className="text-[11px] text-muted-foreground">
              {tx(
                "Tipp: Schritt mit Illustration antippen, um sie groß zu sehen.",
                "Tip: tap an illustrated step to enlarge it.",
              )}
            </p>

            {guide.followup && (
              <Link
                to={guide.followup.to}
                onClick={closeAll}
                className="flex items-center justify-between gap-2 rounded-lg bg-muted/20 px-3 py-2 text-sm hover:bg-muted/40 transition"
              >
                <span className="font-medium">{guide.followup.label}</span>
                <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" />
              </Link>
            )}
          </section>
        )}
      </DialogContent>
    </Dialog>
  );
}

function HandoverCard() {
  const tx = useTranslation();
  const locale = useLocale();
  const [recent, setRecent] = useState<LogEntry[]>([]);
  const [info, setInfo] = useState<EmergencyInfo>(emptyEmergencyInfo());
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const cutoff = Date.now() - 12 * 3600 * 1000;
    setRecent(
      loadEntries()
        .filter((e) => e.timestamp >= cutoff)
        .sort((a, b) => b.timestamp - a.timestamp),
    );
    setInfo(loadEmergencyInfo());
  }, [open]);

  const hasData = recent.length > 0 || hasAnyEmergencyInfo(info);

  return (
    <section className="rounded-2xl bg-muted/15 ring-1 ring-border p-4 space-y-2">
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between gap-2 text-left min-h-11 -mx-1 px-1 rounded-lg hover:bg-muted/30"
        aria-expanded={open}
        aria-label={
          open
            ? tx("Übergabe für Rettungsdienst schließen", "Close emergency handover")
            : tx("Übergabe für Rettungsdienst zeigen", "Show emergency handover")
        }
      >
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <IdCard className="h-4 w-4 text-secondary" />{" "}
          {tx("Übergabe für Rettungsdienst", "Emergency handover")}
        </h3>
        <span aria-hidden className="text-[10px] uppercase tracking-wider text-muted-foreground">
          {open ? tx("schließen", "close") : tx("zeigen", "show")}
        </span>
      </button>
      {open && (
        <div className="space-y-2 text-sm">
          <p className="text-xs text-muted-foreground">
            {tx(
              "Neutrale Übersicht — keine Bewertung, keine Diagnose. Zeig dem Rettungsdienst diese Infos oder lies sie laut vor.",
              "A neutral summary with no judgement or diagnosis. Show this information to emergency responders or read it aloud.",
            )}
          </p>
          {recent.length > 0 ? (
            <div className="rounded-lg bg-background/60 p-2.5 space-y-1.5">
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                {tx(
                  "Substanzen letzte 12 h (lokales Protokoll)",
                  "Substances in the last 12 h (local log)",
                )}
              </div>
              <ul className="space-y-1">
                {recent.map((e) => {
                  const s = SUBSTANCES.find((x) => x.id === e.substanceId);
                  const t = new Date(e.timestamp);
                  return (
                    <li key={e.id} className="text-sm">
                      <span className="font-medium">
                        {s ? contentText(s.name, locale) : e.substanceId}
                      </span>
                      <span className="text-muted-foreground">
                        {" "}
                        · {e.dose} {e.unit} · {e.route} ·{" "}
                        {t.toLocaleTimeString(locale === "en" ? "en-GB" : "de-DE", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              {tx(
                "Keine Einträge im Protokoll der letzten 12 Stunden.",
                "No log entries in the last 12 hours.",
              )}
            </p>
          )}
          {(info.medications || info.allergies || info.conditions || info.contactPhone) && (
            <div className="rounded-lg bg-background/60 p-2.5 space-y-1 text-sm">
              {info.medications && (
                <div>
                  <span className="text-muted-foreground text-xs">
                    {tx("Medikamente:", "Medications:")}
                  </span>{" "}
                  {info.medications}
                </div>
              )}
              {info.allergies && (
                <div>
                  <span className="text-muted-foreground text-xs">
                    {tx("Allergien:", "Allergies:")}
                  </span>{" "}
                  {info.allergies}
                </div>
              )}
              {info.conditions && (
                <div>
                  <span className="text-muted-foreground text-xs">
                    {tx("Vorerkrankungen:", "Medical conditions:")}
                  </span>{" "}
                  {info.conditions}
                </div>
              )}
              {info.contactPhone && (
                <div>
                  <span className="text-muted-foreground text-xs">
                    {tx("Notfallkontakt:", "Emergency contact:")}
                  </span>{" "}
                  {info.contactName ?? ""} {info.contactPhone}
                </div>
              )}
            </div>
          )}
          {!hasData && (
            <p className="text-xs text-muted-foreground">
              {tx(
                "Noch keine Protokoll- oder Notfall-Daten hinterlegt.",
                "No log or emergency information saved yet.",
              )}
            </p>
          )}
        </div>
      )}
    </section>
  );
}

function MedicalCard() {
  const tx = useTranslation();
  const [info, setInfo] = useState<EmergencyInfo>(emptyEmergencyInfo());
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<EmergencyInfo>(emptyEmergencyInfo());
  const [error, setError] = useState<string | null>(null);
  const [showcase, setShowcase] = useState(false);

  useEffect(() => {
    const loaded = loadEmergencyInfo();
    setInfo(loaded);
    setDraft(loaded);
    if (!hasAnyEmergencyInfo(loaded)) setEditing(true);
  }, []);

  // Bildschirm im Showcase wach halten + Helligkeit-Hinweis via Esc-Schließen
  useEffect(() => {
    if (!showcase) return;
    let sentinel: WakeLockSentinel | null = null;
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: "screen") => Promise<WakeLockSentinel> };
    };
    nav.wakeLock
      ?.request("screen")
      .then((s) => (sentinel = s))
      .catch(() => {});
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowcase(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      sentinel?.release().catch(() => {});
      window.removeEventListener("keydown", onKey);
    };
  }, [showcase]);

  function startEdit() {
    setDraft(info);
    setError(null);
    setEditing(true);
  }
  function cancel() {
    setDraft(info);
    setError(null);
    setEditing(false);
  }
  function save() {
    const parsed = emergencyInfoSchema.safeParse(draft);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.path[0] === "contactPhone" ? "phone" : "invalid");
      return;
    }
    saveEmergencyInfo(parsed.data);
    setInfo(parsed.data);
    setEditing(false);
    setError(null);
  }
  function reset() {
    if (!confirm(tx("Notfall-Infos wirklich löschen?", "Delete your emergency information?")))
      return;
    clearEmergencyInfo();
    const empty = emptyEmergencyInfo();
    setInfo(empty);
    setDraft(empty);
    setEditing(true);
  }

  const has = hasAnyEmergencyInfo(info);

  return (
    <section className="rounded-2xl bg-secondary/10 ring-1 ring-secondary/30 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <IdCard className="h-4 w-4 text-secondary" />{" "}
          {tx("Medizinische Notfall-Karte", "Medical emergency card")}
        </h3>
        <div className="flex flex-wrap items-center gap-1.5">
          {(has || editing) && (
            <button
              onClick={() => setShowcase(true)}
              aria-label={tx(
                "Vorschau der Notfall-Karte im Vollbild öffnen",
                "Open a fullscreen preview of the emergency card",
              )}
              className="inline-flex items-center gap-1 min-h-9 rounded-full bg-destructive px-3 py-1.5 text-xs font-semibold text-destructive-foreground hover:brightness-110"
            >
              <Maximize2 className="h-3.5 w-3.5" /> {tx("Vorschau", "Preview")}
            </button>
          )}
          {!editing && (
            <button
              onClick={startEdit}
              className="inline-flex items-center gap-1 min-h-9 rounded-full glass px-3 py-1.5 text-xs hover:bg-muted/40"
            >
              <Pencil className="h-3.5 w-3.5" />{" "}
              {has ? tx("Bearbeiten", "Edit") : tx("Anlegen", "Create")}
            </button>
          )}
        </div>
      </div>

      <p className="text-xs text-muted-foreground -mt-1">
        {tx("Trag ", "Enter ")}
        <strong className="text-foreground">{tx("deine eigenen", "your own")}</strong>
        {tx(" Gesundheitsdaten ein und separat eine", " health information and, separately, a")}
        <strong className="text-foreground">
          {tx(" Person, die im Notfall erreichbar", " person who can be contacted in an emergency")}
        </strong>
        {tx(
          " ist. Die Angaben werden nur in deinem Browser gespeichert und nicht an unseren Server gesendet.",
          ". Your information is stored only in your browser and is not sent to our server.",
        )}
      </p>

      {showcase && (
        <FullscreenMedicalCard info={editing ? draft : info} onClose={() => setShowcase(false)} />
      )}

      {!editing &&
        (has ? (
          <div className="space-y-2 text-sm">
            <p className="text-xs text-muted-foreground">
              {tx(
                "Zeige diesen Bereich Ersthelfer:innen oder dem Rettungsdienst.",
                "Show this section to first aiders or emergency responders.",
              )}
            </p>
            {(info.contactName || info.contactPhone) && (
              <div className="rounded-lg bg-background/50 p-2.5">
                <div className="text-xs uppercase tracking-wide text-muted-foreground">
                  {tx("Notfallkontakt", "Emergency contact")}
                </div>
                <div className="font-medium">
                  {info.contactName}
                  {info.contactRelation && (
                    <span className="text-muted-foreground"> · {info.contactRelation}</span>
                  )}
                </div>
                {info.contactPhone && (
                  <a
                    href={`tel:${info.contactPhone.replace(/[^\d+]/g, "")}`}
                    className="text-secondary underline"
                  >
                    {info.contactPhone}
                  </a>
                )}
              </div>
            )}
            <dl className="grid grid-cols-1 gap-1.5 text-sm">
              {info.bloodType && (
                <Row label={tx("Blutgruppe", "Blood type")} value={info.bloodType} />
              )}
              {info.allergies && (
                <Row label={tx("Allergien", "Allergies")} value={info.allergies} highlight />
              )}
              {info.conditions && (
                <Row
                  label={tx("Vorerkrankungen", "Medical conditions")}
                  value={info.conditions}
                  highlight
                />
              )}
              {info.medications && (
                <Row
                  label={tx("Aktuelle Medikamente", "Current medications")}
                  value={info.medications}
                  highlight
                />
              )}
              {info.notes && (
                <Row label={tx("Sonstiges", "Other information")} value={info.notes} />
              )}
            </dl>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">
            {tx("Noch nichts hinterlegt. Tippe auf ", "Nothing saved yet. Tap ")}
            <strong>{tx("Anlegen", "Create")}</strong>
            {tx(
              ", um deine Gesundheitsdaten und einen Notfallkontakt zu hinterlegen.",
              " to save your health information and an emergency contact.",
            )}
          </p>
        ))}

      {editing && (
        <div className="space-y-4 text-sm">
          {/* SEKTION 1: Eigene Daten */}
          <fieldset className="rounded-xl bg-background/40 ring-1 ring-border p-3 space-y-2.5">
            <legend className="px-1.5 text-xs font-semibold uppercase tracking-wider text-secondary">
              {tx("Über dich — deine Gesundheitsdaten", "About you — your health information")}
            </legend>
            <p className="text-[11px] text-muted-foreground">
              {tx("Diese Infos beziehen sich auf ", "This information is about ")}
              <strong>{tx("dich selbst", "you")}</strong>
              {tx(
                ". Sie helfen dem Rettungsdienst, schnell richtig zu reagieren.",
                ". It helps emergency responders act quickly and appropriately.",
              )}
            </p>
            <Field
              label={tx("Blutgruppe", "Blood type")}
              value={draft.bloodType ?? ""}
              max={8}
              placeholder={tx("0+, A−, …", "O+, A−, …")}
              onChange={(v) => setDraft({ ...draft, bloodType: v })}
            />
            <Area
              label={tx("Allergien", "Allergies")}
              value={draft.allergies ?? ""}
              max={500}
              placeholder={tx("z. B. Penicillin, Erdnüsse", "e.g. penicillin, peanuts")}
              onChange={(v) => setDraft({ ...draft, allergies: v })}
            />
            <Area
              label={tx("Vorerkrankungen", "Medical conditions")}
              value={draft.conditions ?? ""}
              max={500}
              placeholder={tx(
                "z. B. Epilepsie, Asthma, Herzfehler",
                "e.g. epilepsy, asthma, heart condition",
              )}
              onChange={(v) => setDraft({ ...draft, conditions: v })}
            />
            <Area
              label={tx("Aktuelle Medikamente", "Current medications")}
              value={draft.medications ?? ""}
              max={500}
              placeholder={tx("z. B. SSRI Sertralin 50 mg", "e.g. SSRI sertraline 50 mg")}
              onChange={(v) => setDraft({ ...draft, medications: v })}
            />
            <Area
              label={tx("Sonstiges", "Other information")}
              value={draft.notes ?? ""}
              max={500}
              placeholder={tx("Organspende-Ausweis, Sprache, …", "Organ donor card, language, …")}
              onChange={(v) => setDraft({ ...draft, notes: v })}
            />
          </fieldset>

          {/* SEKTION 2: Notfallkontakt */}
          <fieldset className="rounded-xl bg-background/40 ring-1 ring-border p-3 space-y-2.5">
            <legend className="px-1.5 text-xs font-semibold uppercase tracking-wider text-secondary">
              {tx(
                "Notfallkontakt — wen sollen wir anrufen?",
                "Emergency contact — who should be called?",
              )}
            </legend>
            <p className="text-[11px] text-muted-foreground">
              <strong>{tx("Eine andere Person", "Another person")}</strong>
              {tx(
                ", die im Ernstfall benachrichtigt werden soll — nicht du selbst.",
                " to notify in an emergency — someone other than you.",
              )}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <Field
                label={tx("Name", "Name")}
                value={draft.contactName ?? ""}
                max={80}
                placeholder={tx("z. B. Sam Müller", "e.g. Sam Smith")}
                onChange={(v) => setDraft({ ...draft, contactName: v })}
              />
              <Field
                label={tx("Beziehung", "Relationship")}
                value={draft.contactRelation ?? ""}
                max={40}
                placeholder={tx("z. B. Partnerin", "e.g. partner")}
                onChange={(v) => setDraft({ ...draft, contactRelation: v })}
              />
            </div>
            <Field
              label={tx("Telefonnummer", "Phone number")}
              value={draft.contactPhone ?? ""}
              max={40}
              placeholder={tx("+49 …", "+49 …")}
              onChange={(v) => setDraft({ ...draft, contactPhone: v })}
            />
          </fieldset>

          {error && (
            <p className="text-xs text-destructive" role="alert">
              {error === "phone"
                ? tx("Nur Ziffern und + ( ) - /", "Use only digits and + ( ) - /")
                : tx("Eingabe ungültig", "Invalid input")}
            </p>
          )}

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              onClick={save}
              className="inline-flex items-center gap-1.5 min-h-11 rounded-full bg-secondary px-4 py-2 text-sm font-medium text-secondary-foreground hover:brightness-110"
            >
              <Save className="h-4 w-4" /> {tx("Speichern", "Save")}
            </button>
            <button
              onClick={cancel}
              className="min-h-11 rounded-full glass px-4 py-2 text-sm hover:bg-muted/40"
            >
              {tx("Abbrechen", "Cancel")}
            </button>
            {has && (
              <button
                onClick={reset}
                className="ml-auto inline-flex items-center gap-1 min-h-11 rounded-full bg-destructive/15 px-4 py-2 text-sm text-destructive hover:bg-destructive/25"
              >
                <Trash2 className="h-4 w-4" /> {tx("Löschen", "Delete")}
              </button>
            )}
          </div>
          <p className="text-[10px] text-muted-foreground">
            {tx(
              "Wird nur in diesem Browser gespeichert und nicht an unseren Server gesendet. Kein Konto nötig.",
              "Stored only in this browser and not sent to our server. No account needed.",
            )}
          </p>
        </div>
      )}
    </section>
  );
}

function Row({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div
      className={`rounded-lg p-2.5 ${highlight ? "bg-destructive/10 ring-1 ring-destructive/20" : "bg-background/50"}`}
    >
      <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className={`whitespace-pre-wrap ${highlight ? "font-medium text-foreground" : ""}`}>
        {value}
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  max,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  max: number;
  placeholder?: string;
}) {
  return (
    <label className="block space-y-1">
      <span className="text-xs text-muted-foreground">{label}</span>
      <input
        type="text"
        value={value}
        maxLength={max}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg bg-background/60 px-2.5 py-1.5 text-sm ring-1 ring-border focus:ring-secondary outline-none"
      />
    </label>
  );
}

function Area({
  label,
  value,
  onChange,
  max,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  max: number;
  placeholder?: string;
}) {
  return (
    <label className="block space-y-1">
      <span className="text-xs text-muted-foreground">
        {label}{" "}
        <span className="text-[10px]">
          ({value.length}/{max})
        </span>
      </span>
      <textarea
        value={value}
        maxLength={max}
        placeholder={placeholder}
        rows={2}
        onChange={(e) => onChange(e.target.value)}
        className="w-full resize-y rounded-lg bg-background/60 px-2.5 py-1.5 text-sm ring-1 ring-border focus:ring-secondary outline-none"
      />
    </label>
  );
}

function FullscreenMedicalCard({ info, onClose }: { info: EmergencyInfo; onClose: () => void }) {
  const tx = useTranslation();
  const phoneHref = info.contactPhone ? `tel:${info.contactPhone.replace(/[^\d+]/g, "")}` : null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={tx("Notfall-Karte Vollbild", "Fullscreen emergency card")}
      className="fixed inset-0 z-[100] overflow-y-auto bg-background"
    >
      <div className="mx-auto min-h-full max-w-3xl px-5 py-6 sm:px-8 sm:py-10 space-y-6">
        <header className="flex items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-destructive px-3 py-1 text-xs font-bold uppercase tracking-wider text-destructive-foreground">
              <Siren className="h-3.5 w-3.5" />{" "}
              {tx("Medizinische Notfall-Karte", "Medical emergency card")}
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              {tx(
                "Für Ersthelfer:innen und Rettungsdienst. Esc oder Schließen-Button beendet.",
                "For first aiders and emergency responders. Press Esc or the close button to exit.",
              )}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label={tx("Schließen", "Close")}
            className="rounded-full glass p-2 hover:bg-muted/40"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        {(info.contactName || info.contactPhone) && (
          <section className="rounded-3xl bg-secondary/15 ring-2 ring-secondary/40 p-5 sm:p-7 space-y-3">
            <div className="text-xs font-semibold uppercase tracking-widest text-secondary">
              {tx("Notfallkontakt", "Emergency contact")}
            </div>
            <div className="text-3xl sm:text-4xl font-bold leading-tight break-words">
              {info.contactName || "—"}
              {info.contactRelation && (
                <span className="block text-base font-medium text-muted-foreground mt-1">
                  {info.contactRelation}
                </span>
              )}
            </div>
            {phoneHref && (
              <a
                href={phoneHref}
                className="flex items-center justify-center gap-3 rounded-2xl bg-secondary px-5 py-4 text-2xl font-bold text-secondary-foreground shadow-md hover:brightness-110"
              >
                <Phone className="h-7 w-7" /> {info.contactPhone}
              </a>
            )}
          </section>
        )}

        {info.bloodType && <BigRow label={tx("Blutgruppe", "Blood type")} value={info.bloodType} />}
        {info.allergies && (
          <BigRow label={tx("Allergien", "Allergies")} value={info.allergies} highlight />
        )}
        {info.conditions && (
          <BigRow
            label={tx("Vorerkrankungen", "Medical conditions")}
            value={info.conditions}
            highlight
          />
        )}
        {info.medications && (
          <BigRow
            label={tx("Aktuelle Medikamente", "Current medications")}
            value={info.medications}
            highlight
          />
        )}
        {info.notes && <BigRow label={tx("Sonstiges", "Other information")} value={info.notes} />}

        <a
          href="tel:112"
          className="flex items-center justify-center gap-3 rounded-2xl bg-destructive px-5 py-5 text-2xl font-bold text-destructive-foreground shadow-md hover:brightness-110"
        >
          <Phone className="h-7 w-7" /> {tx("112 anrufen", "Call 112")}
        </a>

        <p className="text-center text-xs text-muted-foreground">
          {tx(
            "Daten lokal gespeichert. Bildschirm bleibt im Vollbild-Modus aktiv.",
            "Data stored locally. The screen stays awake in fullscreen mode.",
          )}
        </p>
      </div>
    </div>
  );
}

function BigRow({
  label,
  value,
  highlight,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <section
      className={`rounded-3xl p-5 sm:p-7 ${
        highlight
          ? "bg-destructive/15 ring-2 ring-destructive/40"
          : "bg-muted/20 ring-1 ring-border"
      }`}
    >
      <div
        className={`text-xs font-semibold uppercase tracking-widest ${
          highlight ? "text-destructive" : "text-muted-foreground"
        }`}
      >
        {label}
      </div>
      <div className="mt-2 whitespace-pre-wrap break-words text-2xl sm:text-3xl font-semibold leading-snug">
        {value}
      </div>
    </section>
  );
}
