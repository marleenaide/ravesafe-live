# Clean build, polish and finish

## Ziel
RaveSafe in einen stabilen, konsistenten und release-fertigen Zustand bringen, ohne neue Funktionsbereiche zu eröffnen.

## Umsetzung
1. **Qualitätsfehler bereinigen**
   - Alle aktuellen Format- und Lint-Fehler beheben.
   - TypeScript-Fehler und fehlerhafte Importe korrigieren.
   - Release- und Sicherheitsprüfungen erneut ausführen.

2. **Kritische Nutzerwege prüfen**
   - Startseite, Navigation, Chat, Live-Sprechen, Risiko-Übersicht, Mix-Check und Admin-Zugang auf Laufzeitfehler prüfen.
   - Marleens Browser-Sprachmodus inklusive vollständiger Antwortwiedergabe und Echo-Schutz testen.
   - Risiko-Auswahl auf Mobilgerät, Tablet und Desktop auf Überläufe, leere Flächen und Bedienbarkeit prüfen.

3. **Gezielter visueller Feinschliff**
   - Nur sichtbare Inkonsistenzen beheben: Abstände, abgeschnittene Texte, Touch-Flächen und Zustandsanzeigen.
   - Bestehenden Dark-Club-/Neon-Chrome-Stil und alle aktuellen Inhalte beibehalten.
   - Fehlerseiten sprachlich und visuell an die deutsche App angleichen.

4. **Release-Abschluss**
   - Offenen Prüfpunkt in der Roadmap abschließen.
   - Sauberen Release-Check mit Lint, Typprüfung, Sicherheitsprüfung und Produktions-Build durchführen.
   - Verbleibende externe Abhängigkeiten klar benennen; keine Zugangsdaten oder Integrationen vortäuschen.

## Technische Details
- Formatkorrekturen werden auf bestehende Dateien begrenzt; keine ungefragten Paket-Major-Upgrades.
- Keine Änderungen an Datenmodell, Authentifizierung oder fachlichen Risikobewertungen, außer ein bestätigter Release-Fehler verlangt es.
- Veröffentlichung erfolgt nicht automatisch; nach erfolgreichem Abschluss ist die App bereit für „Update“ im Veröffentlichungsdialog.
