import { useEffect, useMemo, useState } from "react";
import { Save, RefreshCw, Trash2, ExternalLink, Eye } from "lucide-react";
import {
  adminListSiteContent,
  adminUpsertSiteContent,
  adminDeleteSiteContent,
} from "@/lib/adminContent.functions";

type Row = { key: string; content: string; updated_at: string };

const PAGES: { id: string; label: string; href: string; blurb: string }[] = [
  { id: "home", label: "Startseite", href: "/", blurb: "Erster Eindruck für alle Besucher" },
  { id: "about", label: "Über uns", href: "/about", blurb: "Justins Text und Warnkasten" },
  { id: "chat", label: "Marleen-Chat", href: "/chat", blurb: "Hinweis über der KI" },
  { id: "knigge", label: "Knigge", href: "/knigge", blurb: "Einleitung zum Verhaltenskodex" },
  { id: "aftercare", label: "Aftercare", href: "/aftercare", blurb: "Einleitung Tag danach" },
];

const KNOWN: {
  key: string;
  page: string;
  label: string;
  hint: string;
  placeholder: string;
}[] = [
  {
    key: "home_hero_lead",
    page: "home",
    label: "Lead unter dem Bild",
    hint: "Kurzer Absatz direkt unter dem Hero. Speichern gilt live.",
    placeholder: "Safer-Use-Wissen, akute Hilfe und Substanzprofile an einem Ort.",
  },
  {
    key: "about_lead",
    page: "about",
    label: "Untertitel",
    hint: "Satz unter „Hi, ich bin Justin.“",
    placeholder:
      "RaveSafe ist aus persönlicher Erfahrung entstanden — und aus dem Wunsch, dass andere möglichst sicher durch ihre eigene reisen.",
  },
  {
    key: "about_intro",
    page: "about",
    label: "Haupttext",
    hint: "Der lange persönliche Text. **fett**, Absätze durch Leerzeile.",
    placeholder: "Ich habe selbst Erfahrungen mit über **84 psychoaktiven Substanzen** gemacht …",
  },
  {
    key: "about_honesty",
    page: "about",
    label: "Warnkasten „Ehrlich bleiben“",
    hint: "Roter Kasten auf der About-Seite.",
    placeholder: "Auch wenn dieses Tool Risiken minimiert — Drogenkonsum bleibt nie risikofrei.",
  },
  {
    key: "ai_info",
    page: "chat",
    label: "KI-Hinweis",
    hint: "Text liegt bereit. Anzeige im Chat folgt, sobald der Chat-Block verdrahtet ist.",
    placeholder: "Marleen ist eine KI-Begleiterin … kein Ersatz für medizinische Hilfe.",
  },
  {
    key: "knigge_lead",
    page: "knigge",
    label: "Einleitung",
    hint: "Absatz unter der Überschrift. Regeln bleiben fest.",
    placeholder:
      "Harm Reduction ist nicht nur Pharmakologie — es ist auch eine Frage des Umgangs miteinander.",
  },
  {
    key: "aftercare_lead",
    page: "aftercare",
    label: "Einleitung",
    hint: "Absatz unter „Aftercare & Comedown“. Karten bleiben fest.",
    placeholder:
      "Der Tag danach ist die wichtigste Safer-Use-Phase und bekommt am wenigsten Aufmerksamkeit.",
  },
];

export function AdminSiteContentTab() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [page, setPage] = useState(PAGES[1]!.id);
  const [previewOn, setPreviewOn] = useState(true);
  const [previewTick, setPreviewTick] = useState(0);

  async function load() {
    setLoading(true);
    try {
      const r = await adminListSiteContent();
      setRows(r as Row[]);
      setErr(null);
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Fehler");
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    void load();
  }, []);

  const activePage = PAGES.find((p) => p.id === page) ?? PAGES[0]!;
  const blocks = useMemo(() => {
    return KNOWN.filter((k) => k.page === page).map((k) => {
      const stored = rows.find((r) => r.key === k.key);
      return {
        ...k,
        content: stored?.content ?? "",
        updated_at: stored?.updated_at ?? "",
      };
    });
  }, [rows, page]);

  return (
    <div className="space-y-3">
      <div className="border border-border bg-muted/10 p-3 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-sm font-semibold leading-tight">Studio</p>
            <p className="text-xs text-muted-foreground">
              Seite wählen, Text schreiben, veröffentlichen. Wirkt sofort auf ravesafe.app.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary/15 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-secondary">
            <span className="h-1.5 w-1.5 rounded-full bg-secondary" /> Live
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {PAGES.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPage(p.id)}
              className={`min-h-9 px-3 text-xs font-semibold uppercase tracking-[0.1em] border ${
                page === p.id
                  ? "border-primary bg-primary/15 text-foreground"
                  : "border-border text-muted-foreground hover:border-primary/50"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span>{activePage.blurb}</span>
          <a href={activePage.href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-foreground hover:underline">
            <ExternalLink className="h-3.5 w-3.5" /> In neuem Tab
          </a>
          <button type="button" onClick={() => setPreviewOn((v) => !v)} className="inline-flex items-center gap-1 hover:text-foreground">
            <Eye className="h-3.5 w-3.5" /> {previewOn ? "Vorschau aus" : "Vorschau an"}
          </button>
          <button type="button" onClick={() => void load()} className="inline-flex items-center gap-1 hover:text-foreground">
            <RefreshCw className="h-3.5 w-3.5" /> Neu laden
          </button>
        </div>
      </div>

      {err && (
        <div className="border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{err}</div>
      )}

      <div className={`grid gap-3 ${previewOn ? "lg:grid-cols-2" : ""}`}>
        <div className="space-y-2">
          {loading ? (
            <div className="border border-border p-8 text-center text-sm text-muted-foreground">Lade…</div>
          ) : (
            blocks.map((row) => (
              <StudioBlock
                key={row.key}
                row={row}
                reload={async () => {
                  await load();
                  setPreviewTick((n) => n + 1);
                }}
              />
            ))
          )}
        </div>

        {previewOn && (
          <div className="border border-border bg-background min-h-[28rem] overflow-hidden">
            <div className="flex items-center justify-between border-b border-border px-3 py-2 text-[11px] text-muted-foreground">
              <span className="font-mono">{activePage.href === "/" ? "ravesafe.app" : `ravesafe.app${activePage.href}`}</span>
              <span>nach dem Veröffentlichen neu laden</span>
            </div>
            <iframe key={`${activePage.href}-${previewTick}`} title={`Vorschau ${activePage.label}`} src={activePage.href} className="h-[32rem] w-full bg-background" />
          </div>
        )}
      </div>
    </div>
  );
}

function StudioBlock({
  row,
  reload,
}: {
  row: {
    key: string;
    label: string;
    hint: string;
    placeholder: string;
    content: string;
    updated_at: string;
  };
  reload: () => Promise<void>;
}) {
  const [draft, setDraft] = useState(row.content);
  const [busy, setBusy] = useState(false);
  const [justSaved, setJustSaved] = useState(false);

  useEffect(() => {
    setDraft(row.content);
  }, [row.content]);

  const isStored = row.updated_at.length > 0;
  const dirty = draft !== row.content;

  async function publish() {
    setBusy(true);
    try {
      await adminUpsertSiteContent({ data: { key: row.key, content: draft } });
      setJustSaved(true);
      window.setTimeout(() => setJustSaved(false), 2500);
      await reload();
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : "Speichern fehlgeschlagen");
    } finally {
      setBusy(false);
    }
  }

  async function reset() {
    if (!confirm(`„${row.label}“ zurücksetzen? Es gilt wieder der Standardtext.`)) return;
    try {
      await adminDeleteSiteContent({ data: { key: row.key } });
      await reload();
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : "Fehler");
    }
  }

  return (
    <article className="border border-border p-3 space-y-2">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold leading-tight">{row.label}</h3>
          <p className="text-xs text-muted-foreground mt-0.5">{row.hint}</p>
        </div>
        <span className={`shrink-0 text-[10px] uppercase tracking-wider px-2 py-0.5 ${isStored ? "bg-secondary/20 text-secondary" : "bg-muted/40 text-muted-foreground"}`}>
          {isStored ? "geändert" : "Standard"}
        </span>
      </div>
      <textarea
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        placeholder={row.placeholder}
        rows={Math.min(16, Math.max(4, draft.split("\n").length + 1))}
        className="w-full border border-border bg-background px-3 py-2 text-sm leading-relaxed resize-y outline-none focus:border-primary"
      />
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => void publish()} disabled={busy || !dirty} className="inline-flex items-center gap-1.5 min-h-9 bg-primary px-3 text-xs font-semibold uppercase tracking-[0.1em] text-primary-foreground disabled:opacity-40">
          <Save className="h-3.5 w-3.5" />
          {busy ? "…" : justSaved ? "Live" : "Veröffentlichen"}
        </button>
        {isStored && (
          <button type="button" onClick={() => void reset()} className="inline-flex items-center gap-1.5 min-h-9 px-2 text-xs text-muted-foreground hover:text-destructive">
            <Trash2 className="h-3.5 w-3.5" /> Zurücksetzen
          </button>
        )}
        {row.updated_at && (
          <span className="text-[11px] text-muted-foreground">zuletzt {new Date(row.updated_at).toLocaleString("de-DE")}</span>
        )}
        {dirty && !busy && <span className="text-[11px] text-primary">ungespeichert</span>}
      </div>
    </article>
  );
}
