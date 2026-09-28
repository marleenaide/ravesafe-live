import { useEffect } from "react";

const LABELS: Record<string, { label: string; desc: string }> = {
  "RaveSafe Ops": { label: "Interne KI", desc: "Erklären und planen — ändert nichts allein" },
  "Ops AutoFix": { label: "Fehler beheben", desc: "Prüfen, sichere Fixes, Risiko" },
  "Public Marleen": { label: "Marleen (öffentlich)", desc: "Ton für Besucher auf /chat" },
  "Info-Texte": { label: "Lange Texte", desc: "Studio: schreiben und live schalten" },
  "Alle Texte": { label: "Kurze Texte", desc: "Buttons und Überschriften" },
  Statistik: { label: "Zahlen", desc: "Besuche" },
  "Live-Sessions": { label: "Gerade online", desc: "Aktive Nutzung" },
  "Nutzer & Daten": { label: "Konten", desc: "Daten und Löschen" },
  "Keys & Zugänge": { label: "Zugang", desc: "Gerätelinks und Code" },
  "Entwickler & App": { label: "Technik", desc: "Export" },
};

const GROUPS: Record<string, string> = {
  "Inhalt & Seiten": "Redaktion",
  "KI & Design": "KI",
};

function renameNav(root: ParentNode) {
  root.querySelectorAll("span.tag-label").forEach((el) => {
    const raw = el.childNodes[0]?.textContent?.trim() ?? "";
    const next = GROUPS[raw];
    if (next && el.childNodes[0]) el.childNodes[0].textContent = `${next} `;
  });
  root.querySelectorAll("button").forEach((btn) => {
    const title = btn.querySelector("span.block.text-sm");
    const desc = btn.querySelector("span.block.text-xs");
    const key = title?.textContent?.trim() ?? "";
    const mapped = LABELS[key];
    if (!mapped || !title || !desc) return;
    title.textContent = mapped.label;
    desc.textContent = mapped.desc;
  });
}

/** Tauscht interne Hub-Namen gegen CEO-Sprache, ohne admin.index anzufassen. */
export function AdminHubRelabel() {
  useEffect(() => {
    const nav = document.querySelector('nav[aria-label="Admin-Bereiche"]');
    if (!nav) return;
    renameNav(nav);
    const mo = new MutationObserver(() => renameNav(nav));
    mo.observe(nav, { childList: true, subtree: true });
    return () => mo.disconnect();
  }, []);
  return null;
}
