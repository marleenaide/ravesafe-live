import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Search, X } from "lucide-react";
import { buildIndex, search, type SpotlightItem } from "@/lib/spotlight";

export function Spotlight({ defaultOpen = false }: { defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const navigate = useNavigate();
  const index = useMemo(() => buildIndex(), []);
  const results = useMemo(() => search(index, q), [index, q]);
  useEffect(() => setActive(0), [q]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("ravesave:open-spotlight", onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("ravesave:open-spotlight", onOpen);
    };
  }, []);

  if (!open) return null;

  function pick(item: SpotlightItem) {
    setOpen(false);
    setQ("");
    if (item.kind === "action") {
      if (item.id === "a-emergency")
        window.dispatchEvent(new CustomEvent("ravesave:open-emergency"));
      else if (item.id === "a-marleen")
        window.dispatchEvent(new CustomEvent("ravesave:open-marlene"));
      else if (item.to && item.search) window.location.assign(`${item.to}?s=${item.search}`);
      else if (item.to) navigate({ to: item.to as string, hash: item.hash });
      return;
    }
    if (item.to) navigate({ to: item.to as string, hash: item.hash });
  }

  function onInputKey(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" && results[active]) {
      e.preventDefault();
      pick(results[active]);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Suche"
      className="fixed inset-0 z-50 bg-background/70 backdrop-blur-sm flex items-start justify-center p-3 pt-[8vh] sm:p-4 sm:pt-[12vh]"
      onClick={() => setOpen(false)}
    >
      <div
        className="w-full max-w-xl rounded-2xl glass border border-border/60 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 px-4 py-3 border-b border-border/40">
          <Search className="h-4 w-4 text-muted-foreground" />
          <input
            autoFocus
            type="search"
            enterKeyHint="go"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={onInputKey}
            aria-label="Substanz, Seite oder Aktion suchen"
            aria-controls="spotlight-results"
            placeholder='Substanz, Seite, Kombi … (z. B. "Pep" oder "GHB Alkohol")'
            className="flex-1 min-h-10 bg-transparent outline-none text-base sm:text-sm"
          />
          <button
            onClick={() => setOpen(false)}
            className="grid h-10 w-10 place-items-center text-muted-foreground hover:text-foreground"
            aria-label="Schließen"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <ul id="spotlight-results" className="max-h-[60vh] overflow-y-auto py-1">
          {results.length === 0 && (
            <li className="px-4 py-6 text-center text-sm text-muted-foreground">
              Nichts gefunden. Tipp: Szene-Namen wie „Teile“ oder „Keta“ gehen auch.
            </li>
          )}
          {results.map((item, i) => (
            <li key={item.id}>
              <button
                onClick={() => pick(item)}
                onMouseEnter={() => setActive(i)}
                className={`w-full min-h-12 flex items-center gap-3 px-4 py-2.5 hover:bg-muted/40 text-left transition ${
                  i === active ? "bg-muted/40" : ""
                } ${item.id === "a-emergency" ? "text-destructive" : ""}`}
              >
                <span className="text-[10px] uppercase tracking-wider text-muted-foreground w-16 shrink-0">
                  {item.kind === "substance"
                    ? "Stoff"
                    : item.kind === "action"
                      ? "Aktion"
                      : "Seite"}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium truncate">{item.title}</div>
                  {item.subtitle && (
                    <div className="text-[11px] text-muted-foreground truncate">
                      {item.subtitle}
                    </div>
                  )}
                </div>
              </button>
            </li>
          ))}
        </ul>
        <div className="px-4 py-2 border-t border-border/40 text-[10px] text-muted-foreground flex justify-between">
          <span>↵ öffnen · Esc schließen</span>
          <span>⌘K / Strg+K</span>
        </div>
      </div>
    </div>
  );
}
