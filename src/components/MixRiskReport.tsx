import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Printer, Share2, Check } from "lucide-react";
import { SUBSTANCES, assessPair, overallRisk, RISK_META, type Substance } from "@/lib/substances";
import { AXIS_LEVEL_LABEL, AXIS_META, mixRiskProfile } from "@/lib/mixRisk";

function subsOf(ids: string[]): Substance[] {
  return ids.map((id) => SUBSTANCES.find((s) => s.id === id)).filter((s): s is Substance => !!s);
}

function buildPlainText(selected: string[]): string {
  const subs = subsOf(selected);
  const profile = mixRiskProfile(selected);
  const overall = overallRisk(selected);
  const lines: string[] = [];
  lines.push("Risiko-Einschätzung Mischkonsum — Rave Safe, have Fun");
  lines.push(new Date().toLocaleString("de-DE"));
  lines.push("");
  lines.push("Auswahl: " + subs.map((s) => s.name).join(" + "));
  lines.push(`Gesamtbewertung: ${RISK_META[overall.level].label} — ${overall.reason}`);
  lines.push("");
  lines.push("Risiko-Parameter:");
  for (const r of [...profile.axes].sort((a, b) => b.score - a.score)) {
    lines.push(
      `- ${AXIS_META[r.axis].label}: ${AXIS_LEVEL_LABEL[r.level]}` +
        (r.drivers.length ? ` (Treiber: ${r.drivers.join(", ")})` : ""),
    );
    if (r.interaction) lines.push(`  ${r.interaction}`);
  }
  if (profile.durationSpread) {
    lines.push("");
    lines.push(
      `Wirkdauer: ${profile.durationSpread.shortest.name} klingt früher ab als ${profile.durationSpread.longest.name} (bis ca. ${Math.round(profile.durationSpread.longest.hours)} h).`,
    );
  }
  lines.push("");
  lines.push("Notfall: 112 anrufen, ehrlich sagen was konsumiert wurde.");
  lines.push("Keine medizinische Beratung. https://ravesave-havefun.lovable.app/mix");
  return lines.join("\n");
}

/**
 * Druck-/Teilen-Export der Risiko-Einschätzung.
 * Der Bericht liegt als eigener, nur im Druck sichtbarer Block im DOM —
 * so entsteht über "Als PDF sichern" ein sauberes, textbasiertes PDF.
 */
export function MixRiskReport({ selected }: { selected: string[] }) {
  const [copied, setCopied] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  // Nur wenn ein Druckbericht existiert, darf die App-Shell im Druck ausgeblendet
  // werden — sonst wären alle anderen Seiten beim Drucken leer.
  useEffect(() => {
    if (!mounted || selected.length < 2) return;
    document.body.classList.add("printing-report");
    return () => document.body.classList.remove("printing-report");
  }, [mounted, selected.length]);
  if (selected.length < 2) return null;

  const subs = subsOf(selected);
  const profile = mixRiskProfile(selected);
  const overall = overallRisk(selected);
  const sorted = [...profile.axes].sort((a, b) => b.score - a.score);

  const pairs: { a: Substance; b: Substance }[] = [];
  for (let i = 0; i < subs.length; i++) {
    for (let j = i + 1; j < subs.length; j++) pairs.push({ a: subs[i], b: subs[j] });
  }

  async function share() {
    const text = buildPlainText(selected);
    try {
      if (navigator.share) {
        await navigator.share({ title: "Risiko-Einschätzung Mischkonsum", text });
        return;
      }
    } catch {
      /* Nutzer hat abgebrochen — dann Zwischenablage versuchen */
    }
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      /* ignore */
    }
  }

  return (
    <>
      <div className="mt-4 flex flex-wrap gap-2 print:hidden">
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-full bg-secondary/20 px-4 py-2 text-sm text-secondary transition hover:bg-secondary/30"
        >
          <Printer className="h-4 w-4" aria-hidden="true" /> Als PDF speichern / drucken
        </button>
        <button
          type="button"
          onClick={share}
          className="inline-flex items-center gap-2 rounded-full bg-muted/30 px-4 py-2 text-sm transition hover:bg-muted/50"
        >
          {copied ? (
            <Check className="h-4 w-4 text-risk-safe" aria-hidden="true" />
          ) : (
            <Share2 className="h-4 w-4" aria-hidden="true" />
          )}
          {copied ? "In Zwischenablage kopiert" : "Teilen"}
        </button>
      </div>
      <p className="mt-2 text-[11px] text-muted-foreground print:hidden">
        Im Druckdialog „Als PDF sichern" wählen — der Export enthält Auswahl, alle Parameter,
        Warnzeichen und Gegenmaßnahmen.
      </p>

      {/* Druckansicht: als direktes body-Kind, damit im Druck nichts anderes umbricht */}
      {mounted &&
        createPortal(
          <div className="print-report" aria-hidden="true">
            <header>
              <h1>Risiko-Einschätzung Mischkonsum</h1>
              <p className="meta">
                Rave Safe, have Fun · ravesave-havefun.lovable.app/mix ·{" "}
                {new Date().toLocaleDateString("de-DE", {
                  day: "2-digit",
                  month: "long",
                  year: "numeric",
                })}
              </p>
            </header>

            <section>
              <h2>Auswahl</h2>
              <p className="lead">{subs.map((s) => s.name).join("  +  ")}</p>
              <p>
                <strong>Gesamtbewertung: {RISK_META[overall.level].label}</strong> —{" "}
                {overall.reason}
              </p>
            </section>

            {pairs.length > 0 && (
              <section>
                <h2>Paar-Bewertungen</h2>
                <table>
                  <thead>
                    <tr>
                      <th>Kombination</th>
                      <th>Stufe</th>
                      <th>Begründung</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pairs.map(({ a, b }) => {
                      const r = assessPair(a.id, b.id);
                      return (
                        <tr key={`${a.id}-${b.id}`}>
                          <td>
                            {a.name} + {b.name}
                          </td>
                          <td>{RISK_META[r.level].label}</td>
                          <td>{r.reason}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </section>
            )}

            <section>
              <h2>Risiko-Parameter</h2>
              {sorted.map((r) => (
                <div key={r.axis} className="axis">
                  <h3>
                    {AXIS_META[r.axis].label} — {AXIS_LEVEL_LABEL[r.level]} ({r.level}/4)
                  </h3>
                  <p>{AXIS_META[r.axis].description}</p>
                  {r.drivers.length > 0 && (
                    <p>
                      <strong>Treiber:</strong> {r.drivers.join(", ")}
                    </p>
                  )}
                  {r.interaction && (
                    <p>
                      <strong>Wechselwirkung:</strong> {r.interaction}
                    </p>
                  )}
                  {r.level >= 2 && (
                    <>
                      <p>
                        <strong>Warnzeichen:</strong>
                      </p>
                      <ul>
                        {AXIS_META[r.axis].signs.map((s) => (
                          <li key={s}>{s}</li>
                        ))}
                      </ul>
                      <p>
                        <strong>Was hilft:</strong> {AXIS_META[r.axis].action}
                      </p>
                    </>
                  )}
                </div>
              ))}
            </section>

            {profile.durationSpread && (
              <section>
                <h2>Wirkdauer-Überlagerung</h2>
                <p>
                  {profile.durationSpread.shortest.name} klingt deutlich früher ab als{" "}
                  {profile.durationSpread.longest.name} (bis ca.{" "}
                  {Math.round(profile.durationSpread.longest.hours)} h). In diesem Fenster passiert
                  das Nachlegen — die kurze Substanz fühlt sich „weg" an, während die lange noch
                  voll wirkt.
                </p>
              </section>
            )}

            <section>
              <h2>Im Notfall</h2>
              <p>
                <strong>112 anrufen.</strong> Ehrlich sagen, was konsumiert wurde — das ist für die
                Behandlung entscheidend und hat keine strafrechtlichen Folgen für den Anruf. Person
                nicht allein lassen, bei Bewusstlosigkeit mit Atmung: stabile Seitenlage.
              </p>
            </section>

            <footer>
              Orientierungswerte aus TripSit, PsychonautWiki, EMCDDA und Fachliteratur. Keine
              individuelle medizinische Bewertung — Dosis, Vorerkrankungen, Medikamente und Setting
              verschieben jedes dieser Risiken.
            </footer>
          </div>,
          document.body,
        )}
    </>
  );
}
