# Marleen-Sprachsteuerung und mobile Risiko-Übersicht

## Ziel
Marleen erhält eine klar zugängliche Sprachsteuerung für ein fortlaufendes Gespräch. Die Risiko-Übersicht wird auf Handy und Tablet so umgebaut, dass Auswahl, Suche und Ergebnisse ohne schmale Spalten direkt lesbar sind.

## Umsetzung
- Marleens bestehenden Sprachdialog vereinheitlichen: Mikrofonzustand, Zuhören, Antworten, Abbrechen und verständliche Fehler-/Fallback-Zustände mobil zugänglich machen.
- Den Sprachmodus direkt im Marleen-Chat sichtbar anbieten und vorhandene Sprachausgabe sowie Spracheingabe wiederverwenden, statt eine zweite konkurrierende Lösung einzuführen.
- Die Risiko-Auswahl unterhalb der Desktop-Breite aus der festen Seitenleiste lösen.
- Auf Handy und Tablet ein kompaktes Auswahlfeld mit dauerhaft sichtbarer Suche und horizontal wechselbaren Kategorien bereitstellen.
- Nach Auswahl einer Substanz direkt zu deren Ergebnissen führen; Risikofilter horizontal scrollbar und touchfreundlich darstellen.
- Risikogruppen und einzelne Paarungskarten bis einschließlich Tablet einspaltig und in voller Breite anzeigen; erst auf breiten Desktop-Ansichten zweispaltig werden.
- Leere Such- und Filterzustände verständlich halten und bestehende Detailstufen, Risikologik und Inhalte unverändert bewahren.

## Prüfung
- TypeScript-Prüfung für die geänderten Dateien.
- Browserprüfung der Risiko-Übersicht bei 430 px, Tabletbreite und Desktopbreite.
- Sprachsteuerung auf unterstützte/nicht unterstützte Browserzustände sowie Start/Stopp ohne Seitenblockade prüfen.

## Technische Details
- Bestehende Chat-, TTS- und Speech-Recognition-Funktionen werden weiterverwendet.
- Keine Änderungen an Substanzdaten, Mischkonsum-Bewertungen oder Admin-Funktionen.
- Semantische Designfarben und vorhandene Oberflächenstile bleiben erhalten.
