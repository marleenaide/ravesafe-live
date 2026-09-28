# Admin-Panel: Standard- und Profi-Modus

## Ziel

Der RaveSafe-Admin soll für einen CEO ohne klassische Coding-Erfahrung im Alltag einfach bedienbar sein, ohne fortgeschrittene Funktionen zu verlieren. Beide Modi verwenden dieselben Daten, dieselben Server-Funktionen und dieselben Sicherheitsregeln. Der Modus ist eine Bedien- und Sichtbarkeitsebene, keine zusätzliche Berechtigung.

## Standardmodus

Der Standardmodus ist die voreingestellte Ansicht. Er zeigt Aufgaben statt technische Strukturen.

### Primäre Wege

1. **Seite ändern**
   - redaktionelle Inhalte bearbeiten
   - Vorschau vor Veröffentlichung
   - klare Live-Wirkung anzeigen
   - letzte Änderung zurücknehmen

2. **Marleen**
   - öffentliche KI in verständlicher Sprache konfigurieren
   - Ton, Verhalten und freigegebene Optionen bearbeiten
   - technische Providerdetails ausblenden

3. **Fehler beheben + Auftrag**
   - Problem oder Wunsch in natürlicher Sprache beschreiben
   - Diagnose und Änderungsvorschlag erzeugen
   - Preview/Prüfung vor Freigabe
   - Verlauf und Rückgängig weiterverwenden

### Weitere Standardaufgaben

- Seiten ein-/ausblenden
- Beiträge verwalten
- Einsendungen prüfen
- Statistik ansehen
- Live-Sessions ansehen

### UX-Regeln

- kurze, handlungsorientierte Bezeichnungen
- progressive Offenlegung statt langer Formulare
- nur relevante Optionen pro Aufgabe
- technische IDs, Providerdetails, Tokens und interne Diagnosedaten nicht standardmäßig anzeigen
- jede Änderung beantwortet: **Was ändert sich? Wo? Muss ich noch etwas tun?**

## Profi-Modus

Der Profi-Modus erweitert dieselbe Oberfläche um vollständige Kontrolle.

### Erweiterte Inhalte und Daten

- alle UI-Texte
- Substanzdaten
- Mischkonsumregeln
- Nutzer- und gespeicherte Daten
- detaillierte Seiten-/Feature-Steuerung

### KI und Automatisierung

- AutoFix
- Qualitätsprüfungen
- Provider-/Modelloptionen
- technische Diagnose
- Design-/Coding-Werkzeuge
- detaillierter Ops-Verlauf

### Betrieb und Sicherheit

- Keys und Zugänge
- Recovery-/Gerätezugänge
- Entwickler-/App-Werkzeuge
- technische Exporte und Diagnoseansichten
- später: Deployment-, Runtime- und Kostenübersicht

## Übergang zwischen den Modi

1. Standard ist die Voreinstellung.
2. Der gewählte Modus wird nur lokal für das Gerät gespeichert.
3. Das Aktivieren von Profi zeigt vorab, dass technische und sensible Verwaltungsbereiche eingeblendet werden.
4. Der Wechsel des Modus verändert keine Berechtigungen und umgeht keine bestehenden Freigaben.
5. Beim Zurückschalten auf Standard wird ein aktuell geöffneter reiner Profi-Bereich verlassen und ein sicherer Standardbereich geöffnet.
6. Der aktive Modus bleibt jederzeit sichtbar.
7. Suche und Navigation respektieren den Modus; Standard findet keine ausgeblendeten Profi-Werkzeuge.

## Gemeinsame Safety-Gates

Diese Regeln gelten in beiden Modi:

- Authentifizierung bleibt unverändert.
- Kein Moduswechsel erlaubt Direkt-Push auf main.
- Änderungen über Ops bleiben Preview-/Freigabe-gebunden.
- Rollback und Änderungsverlauf bleiben erhalten.
- 112-, Akut- und Notfalllogik bleibt geschützt.
- Mischkonsum-Sicherheitslogik wird nicht durch reine UI-Modi gelockert.
- Secrets und Zugangsdaten werden nicht durch den Standardmodus offengelegt.

## Ausbauplan

### Phase 1 — Zwei Modi und klare Navigation
Status: **umgesetzt in PR #53**

- Standard/Profi-Schalter
- Standard als Default
- reduzierte Standardnavigation
- vollständige Profi-Navigation
- vollständige Suche im Profi-Modus; Standard arbeitet über aufgabenorientierte Schnellwege
- sichere Rückkehr aus Profi-Tabs

### Phase 2 — Standard-Dashboard
Status: **umgesetzt im Standardmodus**

Eine Startseite mit maximal fünf Karten:

- Inhalt ändern
- Marleen anpassen
- App prüfen oder Problem lösen
- Einsendungen prüfen
- Zahlen ansehen
- darunter: weitere Alltagsaufgaben progressiv aufgeklappt
- darunter: letzte KI-Änderung + Rückgängig

Ziel: Der Betreiber muss keine interne Modulstruktur kennen.

### Phase 3 — Geführte Workflows
Status: **im Standardmodus vereinheitlicht**

Assistenten für häufige Aufgaben:

- Text ändern
- Seite veröffentlichen
- Marleen anpassen
- Fehler prüfen und beheben
- Design ändern

Jeder Workflow folgt: **Ziel → Vorschlag → Vorschau → Freigabe → Ergebnis → Rückgängig**.

Der Standardmodus nutzt dafür dieselben serverseitigen Copilot-Gates wie der Profi-Modus:
- Inhalt, Marleen, Seitenschaltung, Design und Problembehebung starten alle im selben geführten Ablauf.
- Planung schreibt nichts.
- Vorschläge zeigen Vorher/Nachher und Risiko.
- Blockierte Vorschläge sind nicht auswählbar.
- Vorschläge mit hohem Risiko sind im Standardmodus ebenfalls nicht veröffentlichbar und werden zur Profi-Prüfung weitergeleitet.
- Veröffentlichung verlangt eine bewusste Freigabe.
- Der Server prüft die Auswahl beim Anwenden erneut.
- Änderungen landen im bestehenden Verlauf und können über „Letzte KI-Änderung“ zurückgenommen werden.
- Die bisherigen manuellen Detail-Editoren bleiben vollständig im Profi-Modus erhalten.
- Für Diagnose-/Code-Aufträge ohne sicheren Standardpfad wird in den Profi-Modus weitergeleitet.

### Phase 4 — Profi-Control-Center
Status: **Teil 2 teilweise umgesetzt — read-only CEO-/Systemlage erweitert**

Umgesetzt:
- kompaktes CEO-Lagebild im Standardmodus
- ausführliche „Systemlage“ im Profi-Modus
- Release-Metadaten aus der laufenden Vercel-Umgebung (Branch/Commit/Environment, keine Secrets)
- interner Datenbank-Erreichbarkeitscheck
- Marleen-Status inkl. verfügbarer Provider
- neue / in Prüfung befindliche Einsendungen
- 7-Tage-Nutzungskennzahlen
- 7-Tage-Änderungs-/Rollback-Zusammenfassung
- Feature-Flag-Übersicht mit aktiven/deaktivierten Funktionen
- vertiefter 7-Tage-Audit-Verlauf mit Risiko- und Rollback-Status
- handlungsorientierte Hinweise ohne automatische Veröffentlichung

Noch offen für Teil 2:
- Vercel Deployment-Historie direkt im Admin
- Runtime-Fehler direkt im Admin
- Kosten-/Tokenübersicht
- explizite Code-Rollback-Punkte

Die bisherige Ausbaustufe ist bewusst read-only. Sie sammelt vorhandene Daten, führt aber keine Änderung oder Deployment-Aktion automatisch aus. Feature-Flags und Audit-Details werden aus bereits vorhandenen Admin-Daten gelesen; dafür sind keine zusätzlichen Secrets nötig.

### Phase 5 — Rollen statt nur Ansichten
Status: später

Falls mehrere Betreiber hinzukommen:

- CEO
- Redaktion
- Technik
- Read-only

Die Rolle steuert Berechtigung; Standard/Profi bleibt weiterhin nur die Darstellungsstufe.
