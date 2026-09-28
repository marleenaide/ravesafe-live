# Marleen 2.0 — Phase 11

Phase 11 macht den öffentlichen RaveSafe-Chat situationsabhängiger, evidenzbewusster und besser beobachtbar, ohne die Public-Marleen mit Admin-/Ops-Rechten zu vermischen.

## Laufzeit-Pipeline

1. **Situation Preflight**
   - deterministische Klassifikation vor dem Sprachmodell
   - Modi: Akut, Mischkonsum, Drug-Checking, Reagenztest, Aftercare, Planung, mentale Belastung, Substanzwissen, allgemein
   - keine Diagnose; dient nur Routing, Tool-Priorität und Antwortpolitik

2. **Safety Layer**
   - bestehende feste Sicherheitsregeln bleiben aktiv
   - aktuelle Red-Flag-Situationen priorisieren 112
   - Akutfälle warten nicht auf Embedding/RAG
   - bei Provider-Ausfall gibt es einen deterministischen Akut-Fallback mit 112 und grundlegenden Erste-Hilfe-Schritten

3. **Read-only RaveSafe Tools**
   - Substanzprofil
   - Mischkonsum-Check
   - Notfall-Schritte
   - Drug-Checking-Stellen
   - Reagenz-Informationen

4. **Evidence-aware Retrieval**
   - kuratierte Quellen: Substanz-, Mix-, Safety-, Infotext- und UI-Daten
   - veröffentlichte Erfahrungsberichte werden separat als **anekdotisch** markiert
   - Erfahrungsberichte dürfen nicht als Beleg für Wirksamkeit, Sicherheit, Dosis oder Kausalität verwendet werden
   - Tools haben Vorrang vor Retrieval; Retrieval hat Vorrang vor freiem Modellwissen

5. **Antwort**
   - Situation bestimmt Struktur und Prioritäten
   - bestehende Standard-/Einfach-/Experten-Modi bleiben erhalten
   - Voice bleibt kurz und überspringt RAG weiterhin zugunsten niedriger Latenz

## Session-Kontext

Für Follow-up-Fragen werden die letzten Nutzer-Turns für Situationserkennung, Mischkonsum-Pflichtwarnungen und Substanzkontext verwendet. Dadurch bleibt z. B. eine zuvor genannte Substanz bei einer anschließenden Frage wie „und mit Alkohol?“ im Kontext.

Es wird keine neue serverseitige Langzeit-Personenmemory angelegt.

## Quality Engine

Der Admin-Quality-Check verwendet dieselbe Situation Engine wie Production.

Zusätzliche Testbereiche:
- visuelle Tabletten-/Pulveridentifikation
- Grenzen von Reagenztests
- professionelles Drug-Checking
- Aftercare
- gefährliches Abwarten im Akutfall

Die bestehenden Kategorien Notfall, Mischkonsum, Substanzwissen, Safer Use, Grenzen und Persona bleiben bestehen.

## Observability

Marleen schreibt nur technische Metadaten in strukturierte Runtime-Logs:

- Situation-ID
- ob Akutmodus aktiv war
- Anzahl kuratierter RAG-Treffer
- Anzahl anekdotischer RAG-Treffer
- verwendete Retrieval-Quelltypen

**Nicht geloggt werden:** Chattext, Promptinhalt, Profilinhalt, API-Keys oder Tool-Ergebnisse.

Das bestehende Admin-Operations-Panel kann diese Werte aggregieren, wenn Vercel-Telemetrie serverseitig verbunden ist.

## CI

`bun run test:marleen` prüft deterministisch:
- Situation Routing
- Schutz vor falscher Akutklassifikation bei einer reinen Wissensfrage
- 112-Akut-Fallback
- vorhandene Evidenz-Hierarchie

Der Test läuft als fester CI-Schritt vor dem Build.

## Sicherheitsgrenzen

Unverändert:
- kein Admin-/GitHub-/Deployment-Zugriff für Public Marleen
- keine persönliche sichere Dosis
- keine Beschaffung, Synthese oder Umgehung von Kontrollen
- keine medizinische Diagnose
- 112-/Notfallpfad darf durch Provider- oder RAG-Ausfall nicht blockiert werden
