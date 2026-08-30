# QA-Audit RaveSafe — Befundbericht (keine Änderungen durchgeführt)

Grundlage: Code-Review (alle `src/routes`, `src/lib`, `src/components`) + Live-Crawl des laufenden Stands über 23 Routen in zwei Viewports (430×932 mobil, 1366×1000 Desktop), inkl. Konsolen-/Netzwerk-Mitschnitt und Interaktionstests (Mix-Check, Chat-Absenden, aktive Session, 404).

Gesamteindruck: technisch stabil. Keine Broken Routes, keine toten internen Links, keine Runtime-/Hydration-Fehler in der Konsole (einziger Konsolen-Eintrag: erwarteter 404 auf unbekannter URL). Die Befunde sind überwiegend visuell, inhaltlich-konsistenzbezogen und datenseitig.

---

## P0 — muss vor dem nächsten Release raus

**P0-1 · Hero-Text und Splash-Begrüßung überlagern sich unlesbar**
- Route/Komponente: `/` — `src/components/SplashGreeting.tsx` über `src/routes/index.tsx` (Hero)
- Repro: `/` in neuem Tab/Inkognito öffnen, Sekunde 0–4 beobachten (mobil und Desktop).
- Erwartet: Begrüßung erscheint über abgedunkeltem Hintergrund oder vor dem Hero.
- Tatsächlich: Zwei `h1` liegen exakt übereinander — „Sicher feiern beginnt hier" (Splash) und „Deine Nacht. Deine Entscheidung. Deine Sicherheit." (Hero). Beide Texte sind gleichzeitig sichtbar und dadurch unleserlich; zusätzlich zwei `h1` auf der Seite (SEO).
- Empfehlung: Splash mit deckendem Backdrop unterlegen (oder Hero-Overlay-Text erst nach Splash-Ende einblenden) und den Splash-Text als `div`/`p` statt `h1` auszeichnen, damit `/` genau eine `h1` behält.

**P0-2 · Markenname erscheint dem Nutzer in drei Schreibweisen**
- Betroffen: „Rave Safe, have Fun" (`src/routes/__root.tsx:91,97,104,118,156`), „RaveSave" (`SplashGreeting.tsx:16`, `WelcomeOnboarding.tsx:70,81`, `chat.tsx:55,59,61`, `notfall.tsx:25,136,307`, `akut.tsx:26,32`, `erfahrungen.$slug.tsx:44`, `reset-password.tsx:10`), „RaveSafe" (Kommentare, Domain).
- Repro: Willkommens-Dialog zeigt „Willkommen bei RaveSave", Tab-Titel der Startseite „Rave Safe, have Fun", Domain `ravesafe-live`.
- Empfehlung: eine kanonische Schreibweise festlegen (Vorschlag: **RaveSafe**), zentral als Konstante ablegen und alle Titel/Meta/Copy darauf umstellen.

---

## P1 — funktional/inhaltlich relevant

**P1-1 · Kanonische URLs und Sitemap widersprechen sich**
- `og:url`/Canonical aller Routen: `https://ravesave.fun/...` (30+ Stellen, z. B. `index.tsx:50`, `mix.tsx:48`) vs. `sitemap[.]xml.ts:5` und `public/robots.txt:6`: `https://ravesafe-live.lovable.app`.
- Folge: Sitemap listet URLs, deren Seiten auf eine andere Domain kanonisieren — Indexierung leidet.
- Empfehlung: eine Basis-URL als Konstante, überall verwenden.

**P1-2 · Beschädigter LocalStorage-Key im Detail-Level**
- `src/lib/detailLevel.ts:10`: `const KEY = "ravesave.funtailLevel.v1";` — offensichtlich aus `ravesave.detailLevel.v1` durch ein Domain-Rename-Skript verstümmelt.
- Erwartet: sprechender, konsistenter Key. Tatsächlich: funktioniert zwar, ist aber inkonsistent und ein Indiz für weitere Rename-Schäden.
- Empfehlung: Key korrigieren, mit einmaliger Migration vom alten Key, und Repo nach weiteren `ravesave.fun`-Vorkommen in Nicht-URL-Strings prüfen.

**P1-3 · „Afterglow"-Phase fehlt für fast alle Kern-Substanzen**
- `src/lib/substances.ts`: `afterEffects` existiert nur bei 17 von 158 Einträgen — ausgerechnet **nicht** bei LSD, Psilocybin, MDMA, Kokain, Ketamin, Alkohol, GHB, Cannabis, Heroin, Fentanyl.
- Folge in `src/lib/session.ts:66,78`: `afterglowEndMin` fällt auf `peakEnd` zurück → die Phase „Afterglow" hat für ~89 % der Substanzen die Länge 0 und wird der aktiven Session nie angezeigt.
- Empfehlung: `afterEffects` für die Top-20-Substanzen nachtragen; alternativ einen kategoriebasierten Default (z. B. Stimulanzien/Empathogene: +6–24 h) einziehen.

**P1-4 · Horizontales Overflow auf `/drugchecking` (mobil)**
- Repro: `/drugchecking` bei 430 px Breite; `scrollWidth 475 > clientWidth 430`.
- Ursache: Filter-Chip-Leiste `ul.flex items-center gap-1 w-max` ohne Scroll-Container.
- Empfehlung: Leiste in einen `overflow-x-auto`-Wrapper (wie in `Nav.tsx`, inkl. `.edge-fade-x`) legen, `w-max` behalten.

**P1-5 · 404-Seite ist englisch und ohne App-Kontext**
- Repro: beliebige unbekannte URL, z. B. `/nope-404`.
- Tatsächlich: „404 — Page not found / The page you're looking for doesn't exist or has been moved. / Go home"; Tab-Titel trägt zudem den alten Claim „Der Copilot für Psychonauten".
- Empfehlung: deutschsprachige `notFoundComponent` im `__root` mit Links zu Home/Notfall/Wissen; alten Claim entfernen (`robots: noindex` setzen).

**P1-6 · Detail-Level-Umschalter dreifach auf einer Seite**
- `/mix`: Umschalter in der Nav plus `mix.tsx:117` plus `mix.tsx:300` → drei identische „Kurz/Erweitert/Experte"-Gruppen sichtbar.
- Empfehlung: auf eine Instanz pro Seite reduzieren (Nav-Instanz als globale Quelle, In-Page-Duplikate entfernen).

**P1-7 · KI-Fehlerzustände werden im Chat nicht unterschieden**
- `src/routes/api/chat.ts:77,110` liefert 503 als reinen Text; `src/routes/chat.tsx` (useChat) zeigt daraus keinen erkennbaren Zustand „KI derzeit nicht konfiguriert/deaktiviert" gegenüber einem normalen Netzwerkfehler. `api/akut-coach.ts` macht es vorbildlich (strukturierte Fehlercodes 429/402/500).
- Empfehlung: `chat.ts` auf JSON-Fehlerobjekte umstellen und in `chat.tsx` `error`/`status` sichtbar rendern (mit Retry).

---

## P2 — Politur, Robustheit, Doku

**P2-1 · Sehr viele Touch-Ziele unter 36 px** — insb. `/risks` (337), `/reagenztest` (29), `/notfall` (20), `/aftercare` (19), `/tolerance` (19). Empfehlung: Mindesthöhe `min-h-11` für alle interaktiven Elemente, vor allem in den dichten Tabellen/Listen von `/risks`.

**P2-2 · Verwaiste aktive Sessions** — `session.ts:141` filtert `phase === "done"` nur aus der Anzeige, entfernt die ID aber nie aus `ravesave.active_sessions.v1`. Empfehlung: beim Laden abgelaufene IDs mit `saveActiveIds` bereinigen.

**P2-3 · `CAT()` wirft bei unbekannter ID** — `substances.ts:4228` nutzt `find(...)!`. Ein veralteter Substanz-ID aus dem lokalen Log lässt `assessPair` crashen statt auf `unknown` zurückzufallen. Empfehlung: defensiv auf `unknown` degradieren.

**P2-4 · Peak-Heuristik undokumentiert** — `session.ts:95,106` setzt die Peak/Comedown-Grenze auf `70 % der Gesamtdauer`, weil `dose.peak` bei fast allen Substanzen fehlt. Empfehlung: `peak` für Kern-Substanzen pflegen und die Heuristik im Code kommentieren.

**P2-5 · Fragile Stunden-Erkennung** — `parseRangeToMinutes` (`session.ts:44`) erkennt Stunden über `/\bh\b|stund/i`; ein alleinstehendes „h" in einer Applikations-Angabe würde Minuten fälschlich mit 60 multiplizieren. Aktuell kein Datensatz betroffen; Unit-Test empfohlen.

**P2-6 · `expert`-Pharmakologie nur bei 11 von 158 Substanzen** — der „Experte"-Modus liefert dadurch bei ~93 % der Einträge keinen Mehrwert. Empfehlung: entweder Daten nachtragen oder im Experte-Modus einen ehrlichen Hinweis „keine vertiefte Pharmakologie hinterlegt" zeigen.

**P2-7 · Uneinheitliche Storage-Keys** — `trace_log_v1`, `trace.profile.v1`, `ravesave.safetyplan.index.v1`, `ravesave.active_sessions.v1`. Empfehlung: zentrale Key-Konstanten mit einheitlichem Präfix plus Migration.

**P2-8 · Kein Schema-Migrationspfad** — `profile.ts:54` schreibt `version: 1`, wird aber nirgends ausgewertet. Empfehlung: Load-Funktion mit Versionsweiche versehen.

**P2-9 · Persona-Name intern „marlene", nach außen „Marleen"** — Event `ravesave:open-marlene` (`BottomNav.tsx:9`, `mix.tsx:283`, `AiAskButton.tsx:99`) und `sessionStorage`-Key `ravesave_marlene_prefill`. Funktioniert, ist aber eine Umbenennungsfalle.

**P2-10 · Risiko-Rangfolge fachlich zu bestätigen** — `overallRisk` (`substances.ts:4994`) ordnet `unknown` schwerer als `synergy`, aber leichter als `caution`; bei 3+ Substanzen wird nur das schlechteste Paar gemeldet, ohne Eskalation für Mehrfach-Depressiva. Produktentscheidung, kein Codefehler.

---

## Explizit geprüft und in Ordnung

- Keine toten internen Links: alle `to="/..."`-Ziele haben eine Route.
- Keine Konsolen-/Runtime-Fehler auf 23 Routen in beiden Viewports (außer erwartetem 404).
- Kein Overflow außer `/drugchecking` mobil.
- Leerzustände vorhanden und verständlich (`/session/active`, `/mix`, `/log`).
- Notfall-Inhalte konsistent zwischen `notfall.tsx`, `EmergencyButton.tsx` und `akut.tsx` (112, stabile Seitenlage, Naloxon, Schweigepflicht) — keine Widersprüche.
- Unbekannte Substanz-Kombis werden korrekt als „Keine etablierten Daten – Vorsicht" statt „sicher" gewertet; Paar-Schlüssel sind symmetrisch.
- SSR-Guards und `try/catch` um `JSON.parse` in allen Storage-Modulen vorhanden; Detail-Level hydratisiert ohne Mismatch.
- Alle drei Detail-Level werden tatsächlich verwendet (`DetailGate` in `aftercare`, `akut`, `mix`, `checkliste`).
- PWA-Manifest vollständig (Name, Icons 192/512 maskable, `standalone`, `theme_color`, `lang: de`).
- KI-Chat funktioniert live: Testnachricht wurde beantwortet, Vorlese-Optionen (Browser/ElevenLabs) vorhanden.

---

## Nächster Schritt

Dieser Bericht enthält keine Codeänderungen. Auf Wunsch setze ich die Behebung gestaffelt um — Vorschlag: zuerst P0-1/P0-2, dann P1-1 bis P1-7 in einem Durchgang, P2 danach.
