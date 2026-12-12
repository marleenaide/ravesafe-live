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

Zusätzlich vorbereitet:
- serverseitige Vercel-Deployment-Historie, sobald ein optionaler Vercel-API-Token vorhanden ist
- Runtime-Signal-Auswertung aus Vercel-Logs
- AI-Token- und Latenz-Telemetrie aus bereits strukturierten Runtime-Events
- explizite read-only Code-Rollback-Kandidaten aus früheren READY-Deployments

Noch bewusst nicht automatisiert:
- Production-Rollback per Knopfdruck
- Euro-Kostenrechnung über Providergrenzen hinweg

Die Operations-Erweiterung ist read-only. Ohne Vercel-Token fällt nur die externe Telemetrie weg; der übrige Admin bleibt vollständig nutzbar.

### Phase 5 — Rollen statt nur Ansichten
Status: **Serverseitige Prüfung**

- Gerätelinks tragen eine explizite Rolle. Sitzungen und Links ohne Rolle erhalten nur Leserechte. Bei einem Rollenwechsel neu anmelden.
- CEO verwaltet Zugänge. Technik darf Ops und Releases ausführen, Redaktion redaktionelle Inhalte bearbeiten. Standard/Profi beeinflusst keine Berechtigung.
- Sensible Aktionen erfordern eine erneute Codeprüfung (5 Minuten). Der globale Admin-Code ist ein CEO-Zugang und darf nicht an Technik weitergegeben werden. Für geschützte Releases daher CEO-Freigabe in eigener Sitzung nutzen.
- Vor der Freigabe beide Migrationen 20261212 im Testprojekt und dann im zugeordneten Supabase-Projekt anwenden. Vorher unabhängigen CEO-Zugang prüfen. Keine alten Links automatisch aufwerten.
- Import: Vorschau und Sicherung sind an die Sitzung gebunden, nach 5 Minuten ungültig. Leere/fehlende Tabellen werden ignoriert. Alte Pläne werden bei späteren Vorschauen aufgeräumt (unbestätigt nach 15 Minuten, angewandt nach 7 Tagen). Vor einem Rollback auf alten Anwendungscode alle neuen Links widerrufen: alte Versionen ignorieren die Rolle.

### Phase 6 — Admin-E2E

Der Workflow „Admin browser E2E“ nutzt ausschließlich lokale, pro Test widerrufene Gerätelinks mit drei Minuten Laufzeit. Chromium und mobile Ansicht prüfen die echten Serverfunktionen mit einem isolierten Supabase-Testdienst. Keine Produktionsdaten oder persönlichen Links verwenden.

### Phase 7 — Autonomer Ops-Agent
Status: **bestehender AutoFix als sichere Basis aktiv**

- Self-Check → Plan → Risikoanalyse → Apply → Retest → Change-Log
- nur Low-Risk darf im Auto-Modus automatisch angewendet werden
- Gelb/Rot benötigt weiterhin Freigabe
- CEO-Automation routet Diagnoseaufträge in denselben kontrollierten Pfad
- Notfall-/Akut-Leitplanken bleiben unverändert

### Phase 8 — Observability & Incident Center
Status: **Operations-Lagebild umgesetzt, externe Telemetrie optional**

- Deployment-Zustand und Historie
- Runtime-Fehler-Signale aus Vercel-Events
- AI-Antworten, Provider-Fehler, Tokenmenge und mittlere Latenz
- bestehende interne System-, DB-, Marleen-, Feature-Flag- und Änderungsdaten bleiben Teil derselben Lage
- Vercel-Zugriff bleibt ausschließlich serverseitig

### Phase 9 — Release & Rollback
Status: **read-only Release- und Rollback-Punkte umgesetzt**

- aktuelle Production-Version und Commit
- letzte Production-Deployments
- frühere READY-Deployments werden ausdrücklich als Rollback-Kandidaten gezeigt
- keine automatische Rückschaltung ohne separate explizite Freigabe
- Content-/Konfigurations-Rollback bleibt weiterhin über `admin_change_log`

### Phase 10 — CEO-Automation
Status: **im Standardmodus umgesetzt**

Der Standardmodus bietet jetzt aufgabenorientierte CEO-Rezepte:

- RaveSafe prüfen
- Problem beheben
- Release prüfen
- Marleen prüfen
- Inhalt ändern
- Verbesserung planen

Ein Rezept startet keinen unkontrollierten Schreibvorgang. Es öffnet den vorhandenen geführten Ablauf bereits mit Ziel und Kontext: **Auftrag → Plan → Vorschlag → Risiko → Freigabe → Ergebnis → Rückgängig**.
