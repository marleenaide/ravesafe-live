# Admin-Panel: Substanzen, Mischkonsum und Risiko-Einträge selbst verwalten

Heute kann das Admin-Panel bestehende Substanzen nur über ein rohes JSON-Feld "ergänzen".
Neue Substanzen, das Ausblenden alter Einträge und die Bewertung von Kombinationen sind gar
nicht möglich. Das wird zu einer vollwertigen Redaktionsoberfläche ausgebaut.

## 1. Substanzen-Editor (Formular statt JSON)

Der Tab "Substanzen" bekommt eine echte Bearbeitungsmaske:

- Felder einzeln bearbeitbar: Name, Alias-Liste, Kategorie (Auswahlliste), Kurzbeschreibung,
  Wirkmechanismus, Wirkeintritt, Wirkdauer, Nachwirkungen.
- Warnhinweise und Quellen als Listen mit Hinzufügen/Entfernen pro Zeile.
- Dosierungen als Tabelle: Konsumform, Schwelle, leicht, normal, stark, sehr stark, Hinweise.
- Expertenwissen (Halbwertszeit, Bioverfügbarkeit, Pharmakokinetik, Notizen) in einem
  eigenen aufklappbaren Block.
- Pro Feld sichtbar, ob es vom Original abweicht; "Auf Original zurücksetzen" je Feld
  und für den ganzen Eintrag.
- **Neue Substanz anlegen** (eigener Eintrag mit Kürzel/Slug) und **Eintrag ausblenden**,
  sodass er in der App nicht mehr erscheint.
- Suche, Kategoriefilter und Kennzeichnung "bearbeitet" / "neu" / "ausgeblendet".
- Für Fortgeschrittene bleibt eine JSON-Ansicht als Umschalter erhalten.

## 2. Mischkonsum-Editor (neuer Tab)

Neuer Admin-Tab "Mischkonsum":

- Zwei Substanzen auswählen; die aktuelle Bewertung wird sofort angezeigt, inklusive
  Herkunft (fester Paar-Eintrag, Kategorie-Regel oder "keine Daten").
- Bewertung überschreiben: Risikostufe (sicher / Vorsicht / riskant / gefährlich /
  unbekannt), Kurzbegründung, verständliche Erklärung, Experten-Text.
- Liste aller selbst gesetzten Paar-Bewertungen mit Suche, Bearbeiten und Zurücksetzen.
- Änderungen wirken direkt in Mix-Check und Risiko-Übersicht.

## 3. Risiko-Einträge

Die Risiko-Übersicht speist sich aus denselben Daten: Substanzeinträge plus
Paar-Bewertungen. Beide Editoren schreiben in dieselbe Quelle, damit die Risiko-Seite
ohne zusätzliche Pflege aktuell bleibt. Zusätzlich:

- Warnhinweise und Risiko-Begründungen sind direkt aus dem Substanzen-Editor pflegbar.
- Jede Änderung landet im bestehenden Änderungsprotokoll des Admin-Panels.

## Technische Umsetzung

- Bestehende Tabelle `substance_overrides` bleibt Ablage für Substanz-Patches; das
  Patch-Objekt unterstützt zusätzlich `__new` (eigener Eintrag) und `__hidden`.
- Neue Tabelle `interaction_overrides` (slug_a, slug_b normalisiert sortiert, level,
  reason, mechanism, expert, Zeitstempel), RLS an, Zugriff nur über `service_role`,
  Lesen öffentlich über eine Server-Funktion analog zu `getPublicSubstanceOverrides`.
- `src/lib/substances.ts` erhält eine Laufzeit-Map für Paar-Überschreibungen, die
  `assessPairBasis` vor `SPECIFIC_OVERRIDES` prüft (Basis `pair`).
- `src/lib/substancesRuntime.ts` wird erweitert: Patches mergen, neue Einträge anfügen,
  ausgeblendete entfernen, Paar-Overrides laden und in localStorage cachen (offline-fest).
- Server-Funktionen in `src/lib/adminContent.functions.ts`: Auflisten, Speichern und
  Löschen von Interaktions-Overrides mit Zod-Validierung und Admin-Session-Prüfung wie
  bei den bestehenden Substanz-Funktionen.
- UI: `AdminSubstancesTab.tsx` neu als Formular-Editor, neuer
  `AdminMixTab.tsx`, Registrierung im Tab-Verzeichnis von `src/routes/admin.index.tsx`.
