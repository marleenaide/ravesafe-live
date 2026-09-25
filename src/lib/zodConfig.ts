import { z } from "zod";

// Zod v4 prüft per `new Function("")`, ob es Parser per JIT kompilieren darf.
// Unsere CSP erlaubt kein `unsafe-eval`; die Prüfung würde daher bei jedem
// Seitenaufruf eine CSP-Verletzung in der Konsole erzeugen. Ohne JIT ist Zod
// minimal langsamer, funktioniert aber identisch.
z.config({ jitless: true });
