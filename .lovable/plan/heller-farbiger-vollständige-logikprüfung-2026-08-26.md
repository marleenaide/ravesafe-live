# Heller & farbiger + vollständige Logikprüfung

Zwei Teile: erst ein Farb-/Helligkeits-Upgrade des Designs, dann ein Durchlauf durch die gesamte App-Logik.

## Teil 1 — Design: heller und farbiger

Der Grundcharakter (Dark Club, Violett als Leitfarbe) bleibt. Geändert wird:

- **Flächen heller:** Hintergrund von Fast-Schwarz auf ein tieferes Anthrazit, Karten und Panels deutlich abgesetzt darüber. Ränder werden sichtbarer, damit Karten als Karten lesbar sind statt zu verschwimmen.
- **Mehr Farbe:** Violett bleibt die Leitfarbe, wird aber leuchtender. Dazu kommt eine abgestimmte Sekundärpalette (Magenta, Cyan-Türkis, Bernstein), die konsequent für Kategorien eingesetzt wird — Navigations-Pills, Themenbereiche auf der Startseite, Substanzklassen.
- **Farbige Akzentflächen:** Sektionen und Karten bekommen dezente farbige Tönungen statt durchgehend gleichem Grau, so entsteht Rhythmus beim Scrollen.
- **Risiko-Farben nachschärfen:** Sicher/Vorsicht/Unsicher/Gefahr werden auf dem helleren Hintergrund neu abgestimmt und bleiben eindeutig unterscheidbar.
- **Hintergrundlicht statt Grau-Nebel:** Das Filmkorn wird reduziert, die farbigen Lichtflächen im Hintergrund werden etwas präsenter.
- **Kontrast prüfen:** Alle Textfarben werden gegen die neuen Flächen geprüft, damit nichts blass wird — besonders die kleinen Labels und Muted-Texte.

Umgesetzt wird das über die zentralen Design-Tokens, nicht durch Einzelfarben in Komponenten — dadurch zieht die Änderung durch die ganze App inklusive Admin-Panel. Danach gehe ich die sichtbar wichtigsten Seiten durch (Start, Akute Hilfe, Substanzen, Mix, Wissen/Guides, Chat, Onboarding, Settings, Admin) und korrigiere Stellen, an denen fest verdrahtete Farben oder Glas-Effekte nach der Aufhellung nicht mehr passen.

## Teil 2 — Logikprüfung (alles)

**Navigation & Routing**
Alle 38 Routen aufrufen, prüfen: kein toter Link, jede Nav-/Footer-/Karten-Verlinkung führt irgendwohin, keine doppelten Einstiege, Zurück-Verhalten sinnvoll, Bottom-Nav-Zustände korrekt.

**UI-Zustände**
Ladezustände, Leerzustände, Fehlerzustände; Formulare mit ungültigen Eingaben; Detailstufen (Kurz/Erweitert/Experte) schalten überall wirklich um; Feature-Flags sperren Seiten korrekt und zeigen eine verständliche Meldung; Mobile-Ansicht (430px) auf Überläufe und abgeschnittene Elemente.

**Fachliche Logik**
Dosisrechner, Toleranz-Berechnung, Mischkonsum-Check, Reagenztest-Zuordnung, Aftercare- und Safety-Plan-Logik, Session-Tracking: Rechenwege gegen die hinterlegten Daten prüfen, Grenzfälle (0, sehr große Werte, unbekannte Substanz, leere Auswahl) testen. Falsche oder irreführende Ausgaben sind hier sicherheitsrelevant und werden korrigiert.

**Chat & KI**
Marleen-Chat, Akut-Coach, Sprachausgabe: Verhalten bei Provider-Ausfall, bei Rate-Limit, bei leerer Antwort — überall eine verständliche Meldung statt Absturz.

**Admin & Backend**
Admin-Login (Passcode, Face/Touch ID, Recovery-Code, Magic Link), alle Admin-Tabs auf Funktion und Fehlerbehandlung, Server-Funktionen auf konsistente Admin-Prüfung, Datenbank-Zugriffsregeln und Rechte auf Lücken.

**Konsistenz & Offline**
Texte/Beschriftungen einheitlich, Offline-Cache und Installationsseite, Seiten-Metadaten (Titel/Beschreibung) je Route eindeutig.

Ergebnis: Ich behebe gefundene Probleme direkt und liste am Ende auf, was geändert wurde und was ich bewusst offen gelassen habe.

## Technische Umsetzung

- Farb-Tokens in `src/styles.css` (`:root`, `@theme inline`): `--background`, `--card`, `--muted`, `--border`, `--primary`, `--accent`, `--aurora-*`, `--risk-*` neu in OKLCH gesetzt; zusätzliche Kategorie-Tokens ergänzen.
- `.glass` / `.glass-strong` / Korn-Overlay in `body::after` an die hellere Basis anpassen.
- Hartkodierte `oklch(...)`-Werte in Komponenten (v. a. `Nav.tsx`, `BottomNav.tsx`, `index.tsx`, `SplashGreeting.tsx`) auf Tokens umstellen.
- Kompatibilität mit der Live-Theme-Runtime (`src/lib/theme.ts` / Admin-Copilot) erhalten: neue Standardwerte bleiben durch veröffentlichte Tokens überschreibbar.
- Prüfung per Playwright-Durchlauf über alle Routen (Konsolenfehler, Screenshots mobil + desktop) plus Lint/Typecheck/Build.
