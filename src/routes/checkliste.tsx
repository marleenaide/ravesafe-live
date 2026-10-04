import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, CheckCircle2, ListChecks, RotateCcw } from "lucide-react";
import { DetailGate } from "@/components/DetailGate";
import { DetailLevelSwitch } from "@/components/DetailLevelSwitch";
import { localize, useTranslation } from "@/lib/locale";

export const Route = createFileRoute("/checkliste")({
  component: ChecklistePage,
  head: () => ({
    meta: [
      { title: localize("Pre-Rave-Checkliste — RaveSafe", "Pre-rave checklist — RaveSafe") },
      {
        name: "description",
        content: localize(
          "Kurze Checkliste vor dem Rave: gegessen, Wasser, Buddy, Heimweg, Notfall — alles in 2 Minuten.",
          "A quick checklist before your rave: food, water, buddy, journey home, emergencies — all in 2 minutes.",
        ),
      },
      {
        property: "og:title",
        content: localize("Pre-Rave-Checkliste · RaveSafe", "Pre-rave checklist · RaveSafe"),
      },
      {
        property: "og:description",
        content: localize(
          "Vor dem Rave kurz durchgehen — sicherer und entspannter starten.",
          "Check these before your rave — start safer and more relaxed.",
        ),
      },
      { property: "og:url", content: "https://ravesafe.app/checkliste" },
    ],
    links: [{ rel: "canonical", href: "https://ravesafe.app/checkliste" }],
  }),
});

type Item = {
  id: string;
  label: string;
  why: string;
  expert?: string;
};

function getSections(
  tx: (de: string, en: string) => string,
): { title: string; subtitle: string; items: Item[] }[] {
  return [
    {
      title: tx("Körper", "Body"),
      subtitle: tx(
        "Damit du nicht auf leerem Tank startest.",
        "So you do not start on an empty tank.",
      ),
      items: [
        {
          id: "food",
          label: tx("In den letzten 3–4 h gegessen", "Eaten in the last 3–4 hours"),
          why: tx(
            "Stimulanzien dämpfen Hunger — Unterzucker auf der Tanzfläche fühlt sich an wie Kreislaufkollaps.",
            "Stimulants suppress hunger — low blood sugar on the dance floor can feel like a circulatory collapse.",
          ),
          expert: tx(
            "Niedriger Glukose-Spiegel verstärkt Sympathikus-Aktivität und kann mit serotonerger Aktivität Übelkeit, Tremor und Synkopen begünstigen.",
            "Low glucose increases sympathetic activity and, together with serotonergic activity, may contribute to nausea, tremor and fainting.",
          ),
        },
        {
          id: "water",
          label: tx(
            "Wasserflasche dabei (oder im Club kostenlos)",
            "Water bottle packed (or free water at the club)",
          ),
          why: tx(
            "Schluckweise trinken — nicht literweise, vor allem auf MDMA.",
            "Drink in small sips — not litres at once, especially on MDMA.",
          ),
          expert: tx(
            "MDMA → SIADH-ähnliche ADH-Sekretion. Richtwert: 250–500 ml/h bei moderater Bewegung, weniger im Stand.",
            "MDMA → SIADH-like ADH secretion. Guideline: 250–500 ml/hour with moderate activity, less when standing still.",
          ),
        },
        {
          id: "rested",
          label: tx("Halbwegs ausgeschlafen", "Reasonably well rested"),
          why: tx(
            "Schlafmangel verstärkt Angst, Paranoia und Comedown deutlich.",
            "Lack of sleep significantly increases anxiety, paranoia and comedown symptoms.",
          ),
        },
        {
          id: "meds",
          label: tx("Medikamente / Wechselwirkungen geprüft", "Medication / interactions checked"),
          why: tx(
            "SSRIs, MAO-Hemmer, Lithium, Tramadol, einige Migräne-Mittel — das gehört vorher gecheckt.",
            "SSRIs, MAO inhibitors, lithium, tramadol and some migraine medicines — check these beforehand.",
          ),
          expert: tx(
            "Klassische Risikokombis: SSRI/SNRI + MDMA → Serotonin-Syndrom; MAOI + Stimulanzien → hypertensive Krise; Tramadol senkt Krampfschwelle.",
            "Common high-risk combinations: SSRI/SNRI + MDMA → serotonin syndrome; MAOI + stimulants → hypertensive crisis; tramadol lowers the seizure threshold.",
          ),
        },
      ],
    },
    {
      title: tx("Substanz", "Substance"),
      subtitle: tx("Wenn überhaupt — dann mit Plan.", "If you do use — have a plan."),
      items: [
        {
          id: "test",
          label: tx(
            "Substanz getestet (Drug-Checking oder Reagenz)",
            "Substance tested (drug checking or reagent)",
          ),
          why: tx(
            "Pillen sind häufig nicht das, was draufsteht. Drug-Checking ist anonym.",
            "Pills often do not contain what the label suggests. Drug checking is anonymous.",
          ),
        },
        {
          id: "dose",
          label: tx(
            "Dosis festgelegt — und niedriger als gedacht",
            "Dose decided — lower than you first planned",
          ),
          why: tx(
            "Start low, go slow. Nachlegen ist immer einfacher als zu reduzieren.",
            "Start low, go slow. Taking more is always easier than undoing a dose.",
          ),
          expert: tx(
            "Lineare Dosisannahme bei MDMA gilt nur eingeschränkt — CYP2D6-Polymorphismen erzeugen 5–10-fach Plasmaspiegel-Unterschiede.",
            "A linear dose assumption for MDMA has limits — CYP2D6 polymorphisms cause 5–10-fold differences in plasma levels.",
          ),
        },
        {
          id: "mix",
          label: tx("Mix-Risiko bewusst (Alkohol zählt)", "Aware of mixing risks (alcohol counts)"),
          why: tx(
            "Alkohol + Stimulanzien = mehr Hitze, weniger Wahrnehmung. Keine smarte Kombi.",
            "Alcohol + stimulants = more heat, less awareness. A risky combination.",
          ),
        },
        {
          id: "naloxon",
          label: tx("Bei Opioiden: Naloxon dabei", "For opioids: naloxone packed"),
          why: tx(
            "Nasenspray rettet Leben. Kostenlos bei vielen Drogenhilfen.",
            "Nasal spray saves lives. Free from many drug support services.",
          ),
          expert: tx(
            "Naloxon (0,4–2 mg intranasal) verdrängt µ-Opioid-Agonisten kompetitiv. HWZ kürzer als Heroin/Methadon — Nachsorge nötig.",
            "Naloxone (0.4–2 mg intranasally) competitively displaces µ-opioid agonists. Its half-life is shorter than heroin/methadone — follow-up care is needed.",
          ),
        },
      ],
    },
    {
      title: tx("Crew & Ort", "Crew & place"),
      subtitle: tx("Niemand sollte allein heimgehen.", "Nobody should go home alone."),
      items: [
        {
          id: "buddy",
          label: tx(
            "Mindestens eine Person, die weiß was du nimmst",
            "At least one person knows what you are taking",
          ),
          why: tx(
            "Im Notfall zählt jede Sekunde. Schweigepflicht gilt für Sanitäter:innen.",
            "Every second counts in an emergency. Paramedics are bound by confidentiality.",
          ),
        },
        {
          id: "meet",
          label: tx("Treffpunkt & Uhrzeit ausgemacht", "Meeting point & time agreed"),
          why: tx(
            "Handy-Akku stirbt zuverlässig um 3 Uhr.",
            "Phone batteries have a habit of dying at 3 am.",
          ),
        },
        {
          id: "exit",
          label: tx(
            "Heimweg geklärt (Bahn, Taxi, Fahrer:in)",
            "Journey home arranged (train, taxi, driver)",
          ),
          why: tx("Nicht selbst Auto fahren. Punkt.", "Do not drive yourself. Period."),
        },
        {
          id: "id",
          label: tx("Ausweis und etwas Bargeld dabei", "ID and some cash packed"),
          why: tx(
            "Für Einlass und Notfall — wenn das Handy aus ist.",
            "For entry and emergencies — when your phone is off.",
          ),
        },
      ],
    },
    {
      title: tx("Notfall", "Emergency"),
      subtitle: tx(
        "Hoffentlich nie — aber dann sofort.",
        "Hopefully never — but act immediately if it happens.",
      ),
      items: [
        {
          id: "112",
          label: tx(
            "Notruf 112 — keine Polizei automatisch",
            "Emergency number 112 — police are not sent automatically",
          ),
          why: tx(
            "Sanitäter:innen haben Schweigepflicht. Lieber einmal zu früh anrufen.",
            "Paramedics are bound by confidentiality. Better to call a little too early.",
          ),
        },
        {
          id: "signs",
          label: tx("Notfallzeichen kenne ich", "I know the warning signs"),
          why: tx(
            "Bewusstlosigkeit, Krampf, blaue Lippen, sehr hohe Temperatur, Brustschmerz.",
            "Unconsciousness, seizures, blue lips, very high temperature, chest pain.",
          ),
        },
      ],
    },
  ];
}
const STORAGE_KEY = "ravesave.checkliste.v1";

function ChecklistePage() {
  const tx = useTranslation();
  const sections = getSections(tx);
  const allIds = sections.flatMap((s) => s.items.map((i) => i.id));
  const [checked, setChecked] = useState<Record<string, boolean>>({});

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) setChecked(JSON.parse(raw));
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(checked));
    } catch {
      /* ignore */
    }
  }, [checked]);

  const toggle = (id: string) => setChecked((prev) => ({ ...prev, [id]: !prev[id] }));
  const reset = () => setChecked({});

  const doneCount = allIds.filter((id) => checked[id]).length;
  const total = allIds.length;
  const pct = Math.round((doneCount / total) * 100);

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 space-y-6">
      <Link
        to="/"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> {tx("zur Startseite", "back to home")}
      </Link>

      <header className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <div className="flex items-center gap-2">
            <ListChecks className="h-5 w-5 text-secondary" />
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
              {tx("Pre-Rave-Checkliste", "Pre-rave checklist")}
            </h1>
          </div>
          <p className="mt-2 text-sm text-muted-foreground max-w-prose">
            {tx(
              "Zwei Minuten, einmal durchklicken. Wird nur in deinem Browser gespeichert und nicht an unseren Server gesendet.",
              "Two minutes to check through. Stored only in your browser and never sent to our server.",
            )}
          </p>
        </div>
        <DetailLevelSwitch size="sm" />
      </header>

      <div className="rounded-2xl glass p-4 flex items-center gap-4">
        <div className="relative h-14 w-14 shrink-0">
          <svg viewBox="0 0 36 36" className="h-14 w-14 -rotate-90">
            <circle
              cx="18"
              cy="18"
              r="15.9155"
              fill="none"
              stroke="hsl(var(--muted))"
              strokeWidth="3"
              opacity="0.3"
            />
            <circle
              cx="18"
              cy="18"
              r="15.9155"
              fill="none"
              stroke="hsl(var(--secondary))"
              strokeWidth="3"
              strokeDasharray={`${pct} 100`}
              strokeLinecap="round"
            />
          </svg>
          <span className="absolute inset-0 grid place-items-center text-xs font-semibold tabular-nums">
            {pct}%
          </span>
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm">
            <span className="font-semibold tabular-nums">
              {doneCount} / {total}
            </span>{" "}
            {tx("erledigt", "completed")}
          </p>
          <p className="text-xs text-muted-foreground">
            {tx(
              "Du musst nicht alle haken — aber Notfallzeichen und Buddy lohnen sich immer.",
              "You do not have to tick everything — but knowing warning signs and having a buddy always helps.",
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={reset}
          className="inline-flex items-center gap-1.5 rounded-full glass px-3 py-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
          aria-label={tx("Liste zurücksetzen", "Reset checklist")}
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset
        </button>
      </div>

      {sections.map((section) => (
        <section key={section.title} className="space-y-2">
          <header>
            <h2 className="text-xs uppercase tracking-wider text-muted-foreground">
              {section.title}
            </h2>
            <p className="text-sm text-muted-foreground">{section.subtitle}</p>
          </header>
          <ul className="space-y-2">
            {section.items.map((item) => {
              const isOn = !!checked[item.id];
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => toggle(item.id)}
                    aria-pressed={isOn}
                    className={`w-full text-left rounded-2xl glass p-4 transition border ${
                      isOn ? "border-secondary/50 bg-secondary/5" : "border-border/40"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <span
                        className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 transition ${
                          isOn
                            ? "border-secondary bg-secondary text-secondary-foreground"
                            : "border-border"
                        }`}
                        aria-hidden="true"
                      >
                        {isOn && <CheckCircle2 className="h-4 w-4" />}
                      </span>
                      <div className="min-w-0 space-y-1">
                        <div className={`text-sm font-medium leading-tight ${isOn ? "" : ""}`}>
                          {item.label}
                        </div>
                        <p className="text-xs text-muted-foreground leading-relaxed">{item.why}</p>
                        {item.expert && (
                          <DetailGate min="expert">
                            <p className="text-[11px] text-muted-foreground/80 leading-relaxed border-l-2 border-secondary/60 pl-2">
                              <span className="font-semibold text-secondary">
                                {tx("Fachebene:", "Expert detail:")}
                              </span>{" "}
                              {item.expert}
                            </p>
                          </DetailGate>
                        )}
                      </div>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      <p className="text-xs text-muted-foreground">
        {tx("Im Notfall:", "In an emergency:")} <strong>112</strong>.{" "}
        {tx("Brauchst du jetzt Hilfe? →", "Need help now? →")}{" "}
        <Link to="/akut" className="underline text-secondary">
          {tx("Akute Hilfe", "Immediate help")}
        </Link>{" "}
        ·{" "}
        <Link to="/notfall" className="underline text-secondary">
          {tx("Notfall-Seite", "Emergency page")}
        </Link>
      </p>
    </div>
  );
}
