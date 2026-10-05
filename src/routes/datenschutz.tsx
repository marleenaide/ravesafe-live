import { createFileRoute, Link } from "@tanstack/react-router";
import { useLocale } from "@/lib/locale";
import { PrivacyEnglish } from "@/components/PrivacyEnglish";
import type { ReactNode } from "react";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/datenschutz")({
  component: DatenschutzPage,
  head: () =>
    pageMeta({
      title: "Datenschutzerklärung | RaveSafe",
      description:
        "Welche Daten RaveSafe verarbeitet: Hosting, datensparsame Statistik, KI-Chat, Sprachfunktionen und lokale Speicherung im Browser — mit Rechtsgrundlagen und deinen Rechten.",
      path: "/datenschutz",
    }),
});

const STAND = "30. September 2026";

function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-24 space-y-3">
      <h2 className="text-xl font-bold tracking-tight text-foreground">
        {title}
      </h2>
      {children}
    </section>
  );
}

function Ext({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="underline text-secondary"
    >
      {children}
    </a>
  );
}

const TOC: { id: string; label: string }[] = [
  { id: "ueberblick", label: "1. Überblick" },
  { id: "verantwortlicher", label: "2. Verantwortlicher" },
  { id: "hosting", label: "3. Hosting und Server-Protokolle (Vercel)" },
  { id: "statistik", label: "4. Reichweitenmessung ohne Cookies" },
  { id: "datenbank", label: "5. Datenbank und Inhalte (Supabase)" },
  { id: "lokal", label: "6. Was nur in deinem Browser gespeichert wird" },
  { id: "ki", label: "7. KI-Chat „Marleen“ und Akut-Coach" },
  { id: "sprache", label: "8. Sprachfunktionen" },
  { id: "gesundheit", label: "9. Gesundheitsdaten (Art. 9 DSGVO)" },
  { id: "einsendungen", label: "10. Erfahrungsberichte einsenden" },
  { id: "admin", label: "11. Admin-Zugänge" },
  { id: "schriften", label: "12. Schriften, Links und eingebettete Inhalte" },
  { id: "drittland", label: "13. Übermittlung in Drittländer" },
  { id: "speicherdauer", label: "14. Speicherdauer im Überblick" },
  { id: "rechte", label: "15. Deine Rechte" },
  { id: "beschwerde", label: "16. Beschwerderecht bei einer Aufsichtsbehörde" },
  { id: "sicherheit", label: "17. Datensicherheit" },
  { id: "aenderungen", label: "18. Änderungen" },
];

function DatenschutzPage() {
  const locale = useLocale();
  if (locale === "en") return <PrivacyEnglish />;
  return (
    <article className="mx-auto max-w-3xl px-4 py-10 text-sm leading-relaxed text-muted-foreground space-y-10 [&_strong]:text-foreground [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-1.5">
      <header className="space-y-3">
        <span className="tag-label">Rechtliches</span>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground">
          Datenschutzerklärung
        </h1>
        <p>Stand: {STAND}</p>
        <p>
          Kurz gesagt: RaveSafe funktioniert <strong>ohne Konto</strong> und{" "}
          <strong>ohne Tracking-Cookies</strong>. Dein Konsumprotokoll, dein
          Profil, dein Safety-Plan, dein Notfallpass und deine Chat-Verläufe
          werden <strong>nur in deinem Browser</strong> gespeichert. An Server
          gehen Daten dann, wenn du die Seite aufrufst (Hosting), für eine
          datensparsame Besuchsstatistik und wenn du die KI-Funktionen (Marleen,
          Akut-Coach) oder Sprachfunktionen nutzt. Im Folgenden steht genau, was
          wann wohin geht.
        </p>
      </header>

      <nav aria-label="Inhaltsverzeichnis" className="border border-border p-4">
        <p className="section-label mb-2 text-foreground/70">Inhalt</p>
        <ol className="grid gap-1 sm:grid-cols-2">
          {TOC.map((t) => (
            <li key={t.id}>
              <a
                href={`#${t.id}`}
                className="hover:text-foreground link-underline"
              >
                {t.label}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      <Section id="ueberblick" title="1. Überblick">
        <p>
          Diese Erklärung informiert nach Art. 13 und 14 der
          Datenschutz-Grundverordnung (DSGVO) und dem
          Telekommunikation-Digitale-Dienste-Datenschutz-Gesetz (TDDDG) darüber,
          welche personenbezogenen Daten beim Besuch von{" "}
          <strong>ravesafe.app</strong> verarbeitet werden, zu welchem Zweck,
          auf welcher Rechtsgrundlage und wie lange.
        </p>
      </Section>

      <Section id="verantwortlicher" title="2. Verantwortlicher">
        <p>Verantwortlich im Sinne der DSGVO ist:</p>
        <address className="not-italic border-l-2 border-secondary/60 bg-muted/20 p-3 text-foreground">
          <strong>RaveSafe</strong>
          <br />
          Justin Spoden
          <br />
          Ruiferstraße 5
          <br />
          52145 Herzogenrath
          <br />
          Deutschland
          <br />
          E-Mail:{" "}
          <a
            href="mailto:Ravesafe.live@gmail.com"
            className="underline text-secondary"
          >
            Ravesafe.live@gmail.com
          </a>
        </address>
        <p>
          Ein Datenschutzbeauftragter ist nicht benannt, da die gesetzlichen
          Voraussetzungen dafür nicht vorliegen. Für alle Fragen zum Datenschutz
          und zur Ausübung deiner Rechte kannst du dich an die oben genannte
          Adresse wenden.
        </p>
      </Section>

      <Section id="hosting" title="3. Hosting und Server-Protokolle (Vercel)">
        <p>
          Die Website und ihre Server-Funktionen werden bei{" "}
          <strong>Vercel Inc.</strong> (USA) betrieben. Die Server-Funktionen
          laufen in der Region Frankfurt (EU); ausgeliefert wird über das
          weltweite Netz von Vercel. Beim Aufruf jeder Seite verarbeitet Vercel
          technisch notwendige Verbindungsdaten: IP-Adresse, Datum und Uhrzeit,
          aufgerufene Adresse, Referrer, Browser- und Gerätetyp (User-Agent) und
          Statuscodes. Diese Daten werden benötigt, um die Seite auszuliefern,
          Fehler zu analysieren und Angriffe abzuwehren. Vercel speichert diese
          Protokolle nur kurzfristig.
        </p>
        <p>
          <strong>Missbrauchsschutz:</strong> Die kostenpflichtigen KI- und
          Sprach-Schnittstellen sowie der Statistik-Endpunkt begrenzen die
          Anzahl der Anfragen pro Besucher. Dafür wird aus der IP-Adresse eine
          täglich neu gesalzene Prüfsumme gebildet und zusammen mit einem
          Tageszähler in unserer Datenbank gespeichert; die IP-Adresse selbst
          wird dort nicht abgelegt. Die Zähler werden nach spätestens zwei Tagen
          gelöscht.
        </p>
        <p>
          Rechtsgrundlage ist unser berechtigtes Interesse an einem sicheren und
          stabilen Betrieb (Art. 6 Abs. 1 lit. f DSGVO). Vercel verarbeitet die
          Daten als Auftragsverarbeiter (Art. 28 DSGVO) auf Grundlage seines
          Data Processing Addendum. Mehr:{" "}
          <Ext href="https://vercel.com/legal/privacy-policy">
            Datenschutzhinweise von Vercel
          </Ext>
          .
        </p>
      </Section>

      <Section id="statistik" title="4. Reichweitenmessung ohne Cookies">
        <p>
          Wir möchten wissen, welche Inhalte genutzt werden. Dafür verwenden wir
          unsere eigene Besuchsstatistik:
        </p>
        <ul>
          <li>
            <strong>Eigene Besuchsstatistik:</strong> Bei jedem Seitenaufruf
            werden der Pfad (ohne Suchparameter), das aus der IP-Adresse
            abgeleitete Land (nur Ländercode), die Domain der verweisenden Seite
            (ohne vollständige Adresse), eine grobe Geräteklasse (Handy, Tablet
            oder Desktop – der User-Agent selbst wird nicht gespeichert) und der
            Zeitpunkt gespeichert. Automatisierte Zugriffe (Bots, Tests) und
            Aufrufe durch uns selbst werden dabei markiert und nicht mitgezählt.
            Zusätzlich zählen wir wenige Ereignisse ohne Inhalt, etwa
            „Akut-Coach genutzt“, „Nachricht an Marleen gesendet“, „Mix-Check
            durchgeführt“ (nur die Risikostufe, keine Substanzen), „Sprachmodus
            gestartet“ oder „App installiert“. Nachrichteninhalte werden für die
            Statistik nicht gespeichert. Um Besuche eines Tages
            zusammenzufassen, bildet unser Server aus IP-Adresse, User-Agent und
            einem geheimen, <strong>täglich wechselnden</strong> Schlüssel eine
            anonyme Kennung. Diese Kennung lässt sich nicht auf dich
            zurückführen und nicht über mehrere Tage verknüpfen. In deinem
            Browser wird dafür nichts gespeichert oder ausgelesen.
          </li>
        </ul>
        <p>
          Rechtsgrundlage ist unser berechtigtes Interesse an einer
          datensparsamen Auswertung und Verbesserung des Angebots (Art. 6 Abs. 1
          lit. f DSGVO). Da keine Informationen auf deinem Gerät gespeichert
          oder aus ihm ausgelesen werden, ist keine Einwilligung nach § 25 TDDDG
          erforderlich. Die Statistikdaten werden nach 14 Monaten automatisch
          gelöscht. Du kannst der Verarbeitung jederzeit widersprechen (siehe
          Abschnitt 15).
        </p>
      </Section>

      <Section id="datenbank" title="5. Datenbank und Inhalte (Supabase)">
        <p>
          Inhalte wie Texte, Einstellungen, Substanz-Aktualisierungen und
          Blogbeiträge liegen in einer Datenbank von{" "}
          <strong>Supabase Inc.</strong>; die Datenbank wird in der Region
          Frankfurt (EU) betrieben. Dein Browser ruft einige dieser öffentlichen
          Inhalte direkt bei Supabase ab, dabei wird deine IP-Adresse an
          Supabase übermittelt. In derselben Datenbank speichern wir die
          Besuchsstatistik (Abschnitt 4), die Zähler für den Missbrauchsschutz
          (Abschnitt 3) und eingesendete Erfahrungsberichte (Abschnitt 10).
        </p>
        <p>
          Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO (Bereitstellung der
          Inhalte). Supabase verarbeitet die Daten als Auftragsverarbeiter (Art.
          28 DSGVO). Mehr:{" "}
          <Ext href="https://supabase.com/privacy">
            Datenschutzhinweise von Supabase
          </Ext>
          .
        </p>
      </Section>

      <Section id="lokal" title="6. Was nur in deinem Browser gespeichert wird">
        <p>
          Viele Funktionen speichern Daten ausschließlich im lokalen Speicher
          deines Browsers (localStorage/sessionStorage). Diese Daten werden{" "}
          <strong>nicht</strong> an uns übertragen, solange du sie nicht selbst
          in einer KI-Anfrage freigibst (Abschnitt 7):
        </p>
        <ul>
          <li>Konsumprotokoll, Statistik und Toleranz-Hinweise</li>
          <li>
            dein Profil aus dem Onboarding, Safety-Plan, Checkliste und
            Notfallpass
          </li>
          <li>
            Chat-Verläufe mit Marleen (nur wenn du „Verlauf speichern“
            aktivierst)
          </li>
          <li>
            Einstellungen wie Sprache, Detailtiefe, Stimme, gesehene Hinweise
            sowie zwischengespeicherte öffentliche Inhalte für die
            Offline-Nutzung
          </li>
        </ul>
        <p>
          Wir setzen <strong>keine Cookies</strong> zu Werbe- oder
          Analysezwecken. Nur beim Admin-Login werden technisch notwendige
          Sitzungsdaten gespeichert (Abschnitt 11). Die lokale Speicherung ist
          für die von dir aufgerufenen Funktionen unbedingt erforderlich (§ 25
          Abs. 2 Nr. 2 TDDDG). Du kannst alles jederzeit in den{" "}
          <Link to="/settings" className="underline text-secondary">
            Einstellungen
          </Link>{" "}
          exportieren oder löschen oder die Website-Daten in deinem Browser
          entfernen.
        </p>
      </Section>

      <Section id="ki" title="7. KI-Chat „Marleen“ und Akut-Coach">
        <p>
          Wenn du Marleen eine Frage stellst oder den Akut-Coach nutzt, werden
          deine Eingabe, der bisherige Gesprächsverlauf der aktuellen
          Unterhaltung, die gewählte Sprache und Detailtiefe und die
          Information, auf welcher Seite du gerade bist (z. B. welche Substanzen
          im Mix-Check ausgewählt sind), an unseren Server und von dort an einen
          KI-Dienst übertragen, der die Antwort erzeugt. Profil-, Protokoll- und
          Safety-Plan-Daten werden nur mitgesendet, wenn du das im Chat
          ausdrücklich einschaltest.
        </p>
        <ul>
          <li>
            <strong>Groq, Inc.</strong> (USA) – verarbeitet die Anfragen mit
            dort betriebenen Sprachmodellen. Mehr:{" "}
            <Ext href="https://groq.com/privacy-policy/">
              Datenschutz bei Groq
            </Ext>
            .
          </li>
          <li>
            Nur falls Groq nicht erreichbar ist und ein Ersatzdienst
            eingerichtet ist, kann die Anfrage an <strong>OpenAI</strong>{" "}
            (OpenAI Ireland Ltd. bzw. OpenAI, L.L.C., USA) oder einen
            konfigurierten KI-Gateway-Anbieter weitergeleitet werden. Derzeit
            ist ausschließlich Groq aktiv.
          </li>
        </ul>
        <p>
          Wir speichern die Inhalte deiner Gespräche <strong>nicht</strong> auf
          unseren Servern; protokolliert wird nur, welches Modell geantwortet
          hat und wie viele Tokens verbraucht wurden. Zur Speicherung beim
          KI-Anbieter gelten dessen Datenschutzhinweise. Bitte gib keine Namen,
          Adressen oder anderen Angaben ein, die dich identifizieren.
        </p>
        <p>
          Antworten sind <strong>KI-generiert</strong>, können Fehler enthalten
          und sind kein Ersatz für medizinischen Rat. Im Notfall: 112.
        </p>
        <p>
          Rechtsgrundlage ist die Bereitstellung der von dir angeforderten
          Funktion (Art. 6 Abs. 1 lit. b DSGVO) und, soweit deine Eingaben
          Gesundheitsdaten enthalten, deine ausdrückliche Einwilligung (Art. 9
          Abs. 2 lit. a DSGVO, siehe Abschnitt 9).
        </p>
      </Section>

      <Section id="sprache" title="8. Sprachfunktionen">
        <ul>
          <li>
            <strong>Spracheingabe (Diktat):</strong> Nutzt die Spracherkennung
            deines Browsers. Je nach Browser wird die Aufnahme dabei vom
            Browser-Hersteller verarbeitet (bei Google Chrome z. B. durch
            Google). Darauf haben wir keinen Einfluss; es gelten die
            Bestimmungen des Browser-Herstellers. Das Mikrofon wird nur nach
            deiner Freigabe genutzt.
          </li>
          <li>
            <strong>Vorlesen:</strong> Standardmäßig spricht die kostenlose
            Stimme deines Browsers, lokal auf dem Gerät. Wählst du die
            Server-Stimme oder den Live-Sprachmodus, wird der vorzulesende
            Antworttext über unseren Server an einen Sprachdienst geschickt –{" "}
            <strong>ElevenLabs</strong> (Eleven Labs Inc., USA) oder ersatzweise{" "}
            <strong>OpenAI</strong> –, sofern dieser eingerichtet ist; sonst
            fällt die App auf die Browser-Stimme zurück.
          </li>
          <li>
            <strong>
              Sprachgespräch mit Marleen (ElevenLabs Voice Agent):
            </strong>{" "}
            Wenn du diesen Modus startest und eingerichtet ist, wird deine
            Stimme in Echtzeit an ElevenLabs übertragen, dort in Text
            umgewandelt, beantwortet und als Sprache zurückgespielt. Mehr:{" "}
            <Ext href="https://elevenlabs.io/privacy-policy">
              Datenschutz bei ElevenLabs
            </Ext>
            .
          </li>
        </ul>
        <p>
          Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO (angeforderte Funktion)
          bzw. bei Gesundheitsbezug deine ausdrückliche Einwilligung (Art. 9
          Abs. 2 lit. a DSGVO).
        </p>
      </Section>

      <Section id="gesundheit" title="9. Gesundheitsdaten (Art. 9 DSGVO)">
        <p>
          Angaben zu Substanzkonsum, Medikamenten, Vorerkrankungen oder deinem
          Befinden sind Gesundheitsdaten und besonders geschützt. RaveSafe ist
          so gebaut, dass solche Daten grundsätzlich{" "}
          <strong>nur in deinem Browser</strong> bleiben. Sie verlassen dein
          Gerät nur, wenn du selbst aktiv eine KI- oder Sprachfunktion nutzt und
          dabei solche Angaben machst oder die Profil-Übergabe einschaltest. Mit
          dem Absenden erteilst du hierfür deine ausdrückliche Einwilligung
          (Art. 9 Abs. 2 lit. a DSGVO). Du kannst sie jederzeit für die Zukunft
          widerrufen, indem du die Profil-Übergabe ausschaltest bzw. die
          KI-Funktionen nicht mehr nutzt. Die Rechtmäßigkeit der bis dahin
          erfolgten Verarbeitung bleibt unberührt.
        </p>
      </Section>

      <Section id="einsendungen" title="10. Erfahrungsberichte einsenden">
        <p>
          Über das Formular „Erfahrung einsenden“ kannst du einen Bericht
          schicken. Wir speichern Titel, Text, optionale Kategorie, ein
          optionales Pseudonym und – nur wenn du sie angibst – eine
          Kontaktmöglichkeit für Rückfragen. Berichte werden vor einer
          Veröffentlichung redaktionell geprüft; veröffentlicht werden höchstens
          Titel, Text, Kategorie und Pseudonym, niemals die Kontaktangabe.
          Rechtsgrundlage ist deine Einwilligung (Art. 6 Abs. 1 lit. a DSGVO
          und, soweit der Bericht Gesundheitsdaten enthält, Art. 9 Abs. 2 lit. a
          DSGVO), die du jederzeit widerrufen kannst. Einsendungen und
          Kontaktangaben werden gelöscht, sobald sie für Prüfung und
          Veröffentlichung nicht mehr benötigt werden oder du deine Einwilligung
          widerrufst.
        </p>
      </Section>

      <Section id="admin" title="11. Admin-Zugänge">
        <p>
          Für die Redaktion gibt es einen geschützten Admin-Bereich. Nur für die
          dort angemeldeten Personen werden E-Mail-Adresse, Anmeldedaten (über
          Supabase Auth bzw. Passkeys), Sitzungs-Cookies und ein
          Änderungsprotokoll verarbeitet. Besucher der öffentlichen Seiten sind
          davon nicht betroffen. Rechtsgrundlage: Art. 6 Abs. 1 lit. b und f
          DSGVO.
        </p>
      </Section>

      <Section
        id="schriften"
        title="12. Schriften, Links und eingebettete Inhalte"
      >
        <p>
          Die Schriftarten (Archivo, Manrope) werden{" "}
          <strong>von unserem eigenen Server</strong> geladen; es findet keine
          Verbindung zu Google Fonts statt. Es werden keine Videos, Karten oder
          Social-Media-Plugins eingebettet. Quellenangaben verlinken auf externe
          Seiten (z. B. PsychonautWiki, TripSit, EUDA); erst wenn du einen
          solchen Link anklickst, werden Daten an den jeweiligen Anbieter
          übertragen.
        </p>
      </Section>

      <Section id="drittland" title="13. Übermittlung in Drittländer">
        <p>
          Vercel, Supabase, Groq, ElevenLabs und OpenAI sind (auch) in den USA
          ansässig. Soweit dabei personenbezogene Daten in ein Land außerhalb
          der EU übermittelt werden, geschieht dies auf Grundlage des
          Angemessenheitsbeschlusses der EU-Kommission zum EU-U.S. Data Privacy
          Framework, soweit der Anbieter danach zertifiziert ist, und im Übrigen
          auf Grundlage von EU-Standardvertragsklauseln (Art. 46 Abs. 2 lit. c
          DSGVO).
        </p>
      </Section>

      <Section id="speicherdauer" title="14. Speicherdauer im Überblick">
        <ul>
          <li>
            Server-Protokolle bei Vercel: kurzfristig, gemäß den Vorgaben von
            Vercel
          </li>
          <li>Zähler für den Missbrauchsschutz: höchstens 2 Tage</li>
          <li>
            Eigene Besuchsstatistik: 14 Monate, danach automatische Löschung
          </li>
          <li>KI-Gesprächsinhalte: keine Speicherung bei uns</li>
          <li>
            Erfahrungsberichte: bis sie nicht mehr benötigt werden oder du
            widerrufst (Abschnitt 10)
          </li>
          <li>
            Daten in deinem Browser: bis du sie löschst (Einstellungen oder
            Browserdaten löschen)
          </li>
        </ul>
      </Section>

      <Section id="rechte" title="15. Deine Rechte">
        <p>Du hast gegenüber dem Verantwortlichen folgende Rechte:</p>
        <ul>
          <li>Auskunft über die zu dir gespeicherten Daten (Art. 15 DSGVO)</li>
          <li>Berichtigung unrichtiger Daten (Art. 16 DSGVO)</li>
          <li>
            Löschung (Art. 17 DSGVO) und Einschränkung der Verarbeitung (Art. 18
            DSGVO)
          </li>
          <li>Datenübertragbarkeit (Art. 20 DSGVO)</li>
          <li>
            <strong>Widerspruch</strong> gegen Verarbeitungen auf Grundlage
            berechtigter Interessen (Art. 21 DSGVO)
          </li>
          <li>
            Widerruf erteilter Einwilligungen mit Wirkung für die Zukunft (Art.
            7 Abs. 3 DSGVO)
          </li>
        </ul>
        <p>
          Da wir keine Konten führen und die Statistik keine dauerhaften
          Kennungen enthält, können wir dir gespeicherte Statistikdaten in der
          Regel nicht zuordnen. Daten in deinem Browser kannst du jederzeit
          selbst einsehen, exportieren und löschen.
        </p>
      </Section>

      <Section
        id="beschwerde"
        title="16. Beschwerderecht bei einer Aufsichtsbehörde"
      >
        <p>
          Du hast das Recht, dich bei einer Datenschutz-Aufsichtsbehörde zu
          beschweren (Art. 77 DSGVO), insbesondere in dem Mitgliedstaat deines
          Aufenthaltsorts, deines Arbeitsplatzes oder des mutmaßlichen
          Verstoßes.
        </p>
        <p>
          Eine Übersicht aller Aufsichtsbehörden in Deutschland findest du bei
          der{" "}
          <Ext href="https://www.bfdi.bund.de/DE/Service/Anschriften/Laender/Laender-node.html">
            Bundesbeauftragten für den Datenschutz und die Informationsfreiheit
          </Ext>
          .
        </p>
      </Section>

      <Section id="sicherheit" title="17. Datensicherheit">
        <p>
          Alle Verbindungen sind per HTTPS (TLS) verschlüsselt; die Seite
          erzwingt verschlüsselte Verbindungen (HSTS) und setzt eine restriktive
          Content-Security-Policy. Der Zugriff auf die Datenbank ist über
          Zugriffsregeln (Row Level Security) so beschränkt, dass Besucher nur
          öffentliche Inhalte lesen und nur Admins Inhalte ändern können.
        </p>
      </Section>

      <Section id="aenderungen" title="18. Änderungen">
        <p>
          Wir passen diese Erklärung an, wenn sich die Website oder die
          Rechtslage ändert. Es gilt die jeweils hier veröffentlichte Fassung.
        </p>
      </Section>
    </article>
  );
}
