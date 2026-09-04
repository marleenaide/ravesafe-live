# Glossy-Redesign: "Neon Chrome" für die gesamte App

Rein optisches Update der Farb- und Materialsprache. Layout, Routing, Komponentenstruktur, Texte und Funktionen bleiben unverändert.

## Look

- Basis bleibt sehr dunkel: Anthrazit/Schwarz `#08080C`, Flächen in Aubergine-Anthrazit `#211A2E`.
- Primärakzent Magenta `#C026D3`, zweiter Reflex-Akzent Cyan `#22D3EE` (nur als Kanten-/Glanzlicht, nie als Textfarbe für Fließtext).
- Glanzstärke 3 von 5: sichtbarer Lack-Look, aber ruhig genug für eine Gesundheitsplattform.
  - Karten und Panels: leichter Verlauf von oben hell nach unten dunkel, feine helle Oberkante (1px Innen-Highlight), weicher farbiger Schatten.
  - Buttons, Chips, Tabs, Badges: glänzender Verlauf plus Chrome-Kante, sanfter Glow im aktiven/hover-Zustand.
  - Hero-Bild: dezenter Chrome-Sweep über dem bestehenden Foto, Filmkorn bleibt.
- Notfall-Rot und Sicher-Grün behalten ihre Signalwirkung, bekommen nur denselben Glanzgrad — keine Umfärbung.
- Kontraste bleiben WCAG-tauglich; Text bleibt hell auf dunkel, keine Neonschrift auf Fließtext.

## Umfang

Alle Seiten, da Farben zentral über Tokens laufen: Übersicht, Substanzen, Mix-Check, Drug-Checking, Wissen, Chat/Marleen, Notfall, Info-Seiten, Admin.

## Technische Umsetzung

- `src/styles.css`: bestehende Tokens auf die Neon-Chrome-Werte umstellen (`--background`, `--card`, `--primary`, `--accent`, Kategorie-Farben) und neue Gloss-Tokens ergänzen: `--gradient-gloss`, `--gradient-chrome-edge`, `--shadow-gloss`, `--ring-chrome`.
- Neue `@utility`-Klassen (Tailwind v4): `gloss-surface`, `gloss-chip`, `gloss-edge`, `gloss-sweep` — jeweils mit `&::after` für Highlight/Sweep innerhalb des Utility-Bodys.
- Bestehende Karten-/Chip-/Button-Klassen in den geteilten Komponenten (Layout, Navigation, Tab-Bar, Kachelraster, Akkordeon, Detail-Level-Schalter, Notfall-Karten) auf die neuen Utilities umstellen — keine harten Farbklassen in Komponenten.
- Motion dezent: Glanz-Sweep nur bei Hover/Aktivierung, `prefers-reduced-motion` respektiert.
- Prüfung: Typecheck, Build sowie Screenshots auf 430px (mobil) und Desktop für Übersicht, Mix-Check, Notfall und Admin.

## Nicht Teil dieser Änderung

Keine neuen Sektionen, keine Textänderungen, keine Datenbank-, KI- oder Logikänderungen.
