# Marleen Admin Studio: KI-Coding-Assistentin für RaveSafe

## Ziel

Marleen wird die zentrale KI im Adminbereich und unterstützt das Projekt ähnlich wie ein Coding-Tool: Sie versteht den aktuellen RaveSafe-Stand, beantwortet Fragen, plant mehrteilige Änderungen, erstellt sichere Code- und Inhaltsvorschläge, zeigt Auswirkungen und Vorschauen und führt Änderungen erst nach deiner Freigabe aus.

Gewählte Arbeitsweise:
- ein fortlaufender Arbeitschat
- sicherer, geräteübergreifender Verlauf im Backend
- Codeänderungen immer als Vorschlag mit Prüfung und Freigabe
- Unterstützung für Code, Fehler, Design, Inhalte, Daten, Qualität und Releases

## Neue Admin-Oberfläche

### 1. Ein gemeinsames „Marleen Studio“
Die bisherigen Bereiche Copilot, KI-Konfiguration, Training und Design Studio werden in einer klaren Arbeitsoberfläche zusammengeführt. Bestehende Funktionen bleiben erhalten, werden aber nicht mehr als voneinander getrennte Werkzeuge präsentiert.

```text
Marleen Studio
├─ Arbeitschat und Prompt-Vorschläge
├─ Projektkontext und betroffene Bereiche
├─ Änderungsplan
├─ Datei-/Inhaltsänderungen mit Vorher–Nachher
├─ Designvorschau für Mobil und Desktop
├─ Prüfungen und Freigabe
├─ Verlauf und Rückgängig
└─ Einstellungen, Wissen und Diagnose
```

Die Hauptansicht besteht aus:
- einem großen, dauerhaft fokussierten Chatfeld
- verständlichen Schnellaufträgen wie „Fehler prüfen“, „Seite verbessern“, „Designvarianten erstellen“ und „Release vorbereiten“
- einem seitlichen oder mobilen Arbeitsbereich für Plan, Dateien, Vorschau, Prüfungen und Verlauf
- klaren Zuständen: Verstehen, Planen, Bearbeiten, Prüfen, Freigabe nötig, Übernommen, Fehlgeschlagen

### 2. Ein fortlaufender, gespeicherter Arbeitschat
- Ein einzelner Admin-Arbeitschat wird serverseitig gespeichert und nach erneutem Login wieder geladen.
- Nachrichten, strukturierte Tool-Aktivitäten, Änderungsvorschläge und Ergebnisse bleiben nachvollziehbar.
- Ein „Neuer Arbeitskontext“-Befehl leert nicht unbemerkt die Historie, sondern archiviert den bisherigen Verlauf.
- Markdown, Codeblöcke, Dateiverweise, Prüfberichte und Tool-Ergebnisse werden sauber dargestellt.
- Für die Oberfläche werden die vorhandenen AI-Elements-Bausteine für Gespräch, Nachrichten, Eingabe, Reasoning und Tool-Aktivitäten genutzt.

## Fähigkeiten von Marleen

### 3. Projekt verstehen und untersuchen
Marleen erhält ausschließlich den für die Aufgabe nötigen Projektkontext und kann:
- Projektdateien und zusammengehörige Aufrufketten durchsuchen
- vorhandene Routen, Komponenten, Inhalte, Theme-Werte und Einstellungen erklären
- Fehlerursachen anhand von Code, bekannten Prüfresultaten und Laufzeitmeldungen eingrenzen
- offene Aufgaben, Risiken und Abhängigkeiten als ausführbaren Plan zusammenfassen
- bei Mehrdeutigkeit konkrete Auswahlfragen stellen, statt zu raten

### 4. Vollwertige, mehrteilige Änderungsvorschläge
Das heutige Design Studio wird von einer Ein-Datei-Bearbeitung zu sicheren Änderungspaketen ausgebaut:
- mehrere bestehende Dateien gemeinsam ändern
- innerhalb freigegebener Projektbereiche neue Dateien anlegen
- nicht mehr benötigte Dateien nur als besonders gekennzeichneten Löschvorschlag aufnehmen
- Inhalte, Theme-Tokens, Seitenfreigaben, Substanz-Overrides und Marleen-Einstellungen über vorhandene strukturierte Werkzeuge ändern
- für jede Datei und jeden Datenwert Grund, Risiko und Vorher–Nachher anzeigen
- einen vollständigen Änderungssatz verwerfen, einzelne Teile abwählen oder erneut überarbeiten lassen

Marleen erhält breite Projekt-Rechte, aber keinen freien Zugriff auf Secrets, Nutzerdaten, Admin-Authentifizierung, generierte Dateien oder beliebige Datenbankbefehle.

### 5. Design Studio als KI-Designpartner
- Designaufträge direkt im Chat formulieren
- zwei bis drei visuelle Varianten für Farben, Oberflächen, Typografie oder Seitenwirkung erzeugen
- Änderungen als isolierte Vorschau anwenden, bevor etwas veröffentlicht wird
- Mobil- und Desktopansicht nebeneinander prüfen
- Überläufe, Kontrast, abgeschnittene Texte und Berührungsflächen automatisch bewerten
- gewählte Variante in einen normalen, prüfbaren Änderungssatz überführen
- bestehende Theme-Regler und Presets als manuelle Alternative erhalten

### 6. Inhalte, Daten und Marleen-Wissen
- UI-Texte, redaktionelle Seiten, Beiträge und erlaubte Substanzfelder bearbeiten
- Quellen- und Inhaltslücken erkennen und als Aufgaben kennzeichnen
- gesundheitsbezogene Änderungen mit deutlich erhöhter Risikostufe behandeln
- Training weiterhin rein lesend halten; es aktualisiert nur den Wissensindex
- Trainingsstatus, Datenquellen, letzte Aktualisierung und Retrieval-Test direkt im Studio zeigen
- Antworten sichtbar kennzeichnen, wenn sie aus RaveSafe-Wissen statt allgemeinem Modellwissen stammen

### 7. Qualität, Sicherheit und Release-Unterstützung
Vor jeder Codefreigabe erzeugt Marleen einen Prüfplan und zeigt Ergebnisse für:
- TypeScript, Lint, Build und vorhandene Tests
- betroffene Routen und Links
- Mobile/Desktop-Darstellung
- Sicherheits- und Abhängigkeitsprüfung
- sensible Gesundheitsinhalte und Notfallfunktionen
- Release-Zusammenfassung und bekannte Restpunkte

Da die veröffentlichte App keine beliebigen Systembefehle ausführen darf, werden Codeprüfungen über einen sicheren GitHub-Arbeitsbranch und die vorhandenen CI-Prüfungen ausgeführt. Marleen zeigt deren Status und blockiert die Freigabe bei fehlgeschlagenen Pflichtprüfungen.

## Freigabe- und Sicherheitsmodell

### 8. Sicherer Ablauf für jede Änderung

```text
Auftrag → Kontext lesen → Plan → Vorschlag → Risikoanalyse
       → Vorschau/Diff → automatische Prüfungen → deine Freigabe
       → Arbeitsbranch/gesicherte Datenänderung → Protokoll → Rückgängig
```

- Kein Code wird allein durch eine Chatantwort verändert.
- Jede Codeänderung benötigt eine explizite Freigabe des gesamten Änderungssatzes.
- Hochriskante Änderungen benötigen zusätzlich eine zweite, konkret benannte Bestätigung.
- Inhalts- und Einstellungsänderungen behalten die vorhandene Auswahl-, Diff- und Undo-Logik.
- Notfallfunktionen, Secrets, Rollen, Sessions, Nutzerdaten und Sicherheitsschranken sind für KI-Werkzeuge gesperrt.
- Dateioperationen nutzen eine Positivliste erlaubter Projektbereiche plus eine feste Sperrliste für Secrets, Auth-Kern, generierte Dateien und Infrastruktur.
- Keine freie Shell, kein Freitext-SQL und keine vom Modell erfundenen Werkzeuge.
- Modellargumente werden vor Planung und unmittelbar vor Ausführung serverseitig erneut validiert.

### 9. GitHub- und Release-Ablauf
- Repository, Standardbranch und Arbeitsbranch werden aus einer serverseitig verwalteten Konfiguration gelesen statt fest im Code zu stehen.
- Änderungen landen zunächst auf einem eigenen Marleen-Arbeitsbranch, nicht direkt auf `main`.
- Das Studio zeigt Commit, betroffene Dateien, CI-Status und Vergleichslink.
- Erst nach deiner Freigabe wird der geprüfte Stand zur Übernahme bereitgestellt.
- Direkte Veröffentlichung bleibt ein eigener, bewusst ausgelöster Schritt und wird nicht automatisch aus einem Prompt gestartet.

## KI-Konfiguration

### 10. Verlässliche Modellsteuerung
- Einheitliche Provider-Schicht für Chat, Analyse, Tool-Aufrufe und Codevorschläge statt separater Direktaufrufe.
- Standardmodell entsprechend der aktuellen Lovable-AI-Empfehlung; bestehendes kostenloses Groq-Kontingent kann als wählbare Kostenoption erhalten bleiben.
- Verständliche Profile für „schnell“, „ausgewogen“ und „gründlich“.
- Getrennte Einstellungen für Coding, Design, Inhaltsprüfung und normalen Nutzerchat.
- Versionierte Systemregeln mit Aktivieren, Vergleichen und Zurücksetzen.
- Echte Live-Tests für Hauptmodell und Fallback; Anbieterfehler und Kredit-/Rate-Limit-Zustände werden klar angezeigt.
- Vollständiger Gesprächskontext wird bei jedem Modellaufruf serverseitig zusammengesetzt; Secrets bleiben außerhalb des Prompts.

## Daten und Nachvollziehbarkeit

### 11. Neue gespeicherte Zustände
Eine Migration ergänzt serverseitig geschützte Tabellen für:
- den einen aktiven beziehungsweise archivierten Admin-Arbeitschat
- Chatnachrichten und strukturierte Tool-Ereignisse
- Änderungssätze und zugehörige Dateiänderungen
- Prüfläufe und deren Ergebnisse
- versionierte Marleen-Systemregeln
- konfigurierbare Repository-Metadaten ohne Tokenwerte

Alle neuen Tabellen erhalten im selben Schritt explizite Grants und aktivierte RLS. Browserrollen bekommen keinen direkten Zugriff; Lesen und Schreiben erfolgt nur nach bestätigter Admin-Session über serverseitige Funktionen. Bestehende `admin_change_log`-Einträge werden weiterhin für Undo und Nachweise genutzt.

## Technische Umsetzung

### 12. Architektur und Bereinigung
- Gemeinsame Admin-Session-Helfer verwenden; doppelte Session-Konfiguration entfernen und ein eigenes `ADMIN_SESSION_SECRET` bevorzugen.
- Privilegierte Backend-Clients erst innerhalb autorisierter Handler laden.
- Copilot-Tools in lesende Werkzeuge, Vorschlagswerkzeuge und bestätigungspflichtige Schreibwerkzeuge trennen.
- Bestehende Theme-, Text-, Content-, Substanz-, Training- und Diagnosefunktionen als Tools hinter Marleen wiederverwenden.
- Design Studio und Copilot auf denselben Agenten-, Risiko-, Verlauf- und Provider-Layer umstellen.
- Eine Streaming-Admin-Chatroute mit vollständigem Verlauf, Reasoning-Zusammenfassung und Tool-Status aufbauen.
- Fehlerbehandlung nach Status: nur Rate-Limits und Serverfehler begrenzt erneut versuchen; Konfigurations-, Berechtigungs- und Guthabenfehler direkt anzeigen.
- Bestehende doppelte Einstiege (`/admin-design`, separate KI-/Designflächen) auf das Marleen Studio führen, ohne alte Links abrupt brechen zu lassen.

### 13. Prompt-Vorschläge
Kontextabhängige Vorschläge werden in Gruppen angeboten:
- **Code & Fehler:** „Prüfe diese Seite auf Fehler“, „Erkläre die Ursache“, „Plane einen sicheren Fix“
- **Design:** „Erstelle drei mobile Varianten“, „Prüfe Kontrast und Abstände“, „Zeige eine Vorschau“
- **Inhalte:** „Finde veraltete oder widersprüchliche Texte“, „Prüfe fehlende Quellen“, „Überarbeite diesen Abschnitt“
- **Qualität:** „Prüfe alle betroffenen Seiten“, „Erstelle einen Release-Check“, „Zeige offene Risiken“
- **Betrieb:** „Prüfe KI-Anbieter, Training und Fallbacks“, „Erkläre Warnungen im Adminbereich“

Vorschläge passen sich dem geöffneten Adminbereich, dem letzten Prüfergebnis und noch offenen Änderungssätzen an.

## Umsetzung in Etappen

1. **Fundament:** Datenmodell, einheitliche Admin-Session, Provider-Schicht, sichere Chat-Persistenz und Audit.
2. **Marleen Studio:** AI-Elements-Chat, Projektkontext, Prompt-Vorschläge, Plan-/Tool-Anzeige und gespeicherter Arbeitsverlauf.
3. **Coding-Agent:** Mehrdatei-Änderungssätze, Datei erstellen/löschen als Vorschlag, GitHub-Arbeitsbranch, Diffs und Freigabe.
4. **Design-Unterstützung:** Varianten, isolierte Theme-/Seitenvorschau sowie Mobile/Desktop-Prüfung.
5. **Qualität und Release:** CI-Status, Pflichtchecks, Sicherheitsgrenzen, Release-Bericht und Übernahmeablauf.
6. **Zusammenführung:** Bestehende Copilot-, KI-, Training- und Designfunktionen in das Studio integrieren und redundante Oberflächen als Weiterleitungen erhalten.

## Abnahme

- Admin-Login schützt Chatverlauf, Werkzeuge und jede Schreiboperation.
- Ein gespeicherter Arbeitschat wird auf einem zweiten Gerät korrekt wiederhergestellt.
- Marleen kann eine realistische Änderung über mehrere Dateien planen, als Diff zeigen und vor Freigabe nicht schreiben.
- Abgewählte oder riskante Teile können nicht versehentlich übernommen werden.
- Ein freigegebener Codevorschlag landet auf einem Arbeitsbranch und zeigt die CI-Ergebnisse.
- Fehlgeschlagene Pflichtchecks verhindern die Übernahme.
- Designvarianten funktionieren auf 430 px und 1280 px ohne Überlappungen.
- Inhalte, Theme, KI-Regeln und Substanz-Overrides behalten Undo und Audit.
- Secrets, Rollen, Sessions, Nutzerdaten, Notfallfunktionen und beliebige Datenbank-/Systembefehle bleiben technisch unerreichbar.
- Typecheck, Lint, Produktions-Build, gezielte Tests und die zentralen Adminabläufe werden abschließend geprüft.
