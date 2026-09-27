import { FileText, Bot, Wrench, ShieldCheck } from "lucide-react";
import { AdminRecentChanges } from "@/components/admin/AdminStatusStrip";

type Dest =
  | "pages"
  | "substances"
  | "mix"
  | "texts"
  | "ai"
  | "stats"
  | "keys"
  | "quality"
  | "autofix"
  | "copilot";

export function AdminHomeTab({ onSelect }: { onSelect: (tab: Dest) => void }) {
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Drei Schubladen. Ops und AutoFix liegen unter Betrieb — nicht neben den
        Besucherinhalten.
      </p>
      <div className="grid gap-3 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => onSelect("pages")}
          className="border border-border p-4 text-left hover:border-primary/50"
        >
          <FileText className="mb-2 h-5 w-5 text-primary" />
          <span className="block text-sm font-semibold">Inhalte</span>
          <span className="mt-1 block text-xs text-muted-foreground">
            Seiten, Stoffe, Mix, Texte, Beiträge
          </span>
          <span className="mt-3 flex flex-wrap gap-1 text-[11px]">
            <span
              className="border border-border px-2 py-0.5"
              onClick={(e) => {
                e.stopPropagation();
                onSelect("substances");
              }}
            >
              Stoffe
            </span>
            <span
              className="border border-border px-2 py-0.5"
              onClick={(e) => {
                e.stopPropagation();
                onSelect("mix");
              }}
            >
              Mix
            </span>
            <span
              className="border border-border px-2 py-0.5"
              onClick={(e) => {
                e.stopPropagation();
                onSelect("texts");
              }}
            >
              Texte
            </span>
          </span>
        </button>
        <button
          type="button"
          onClick={() => onSelect("ai")}
          className="border border-border p-4 text-left hover:border-primary/50"
        >
          <Bot className="mb-2 h-5 w-5 text-primary" />
          <span className="block text-sm font-semibold">Marleen</span>
          <span className="mt-1 block text-xs text-muted-foreground">
            Öffentliche KI. Änderungen hier brauchen Freigabe.
          </span>
        </button>
        <button
          type="button"
          onClick={() => onSelect("stats")}
          className="border border-border p-4 text-left hover:border-primary/50"
        >
          <Wrench className="mb-2 h-5 w-5 text-primary" />
          <span className="block text-sm font-semibold">Betrieb</span>
          <span className="mt-1 block text-xs text-muted-foreground">
            Zahlen, Keys, Qualität, Ops, AutoFix
          </span>
          <span className="mt-3 flex flex-wrap gap-1 text-[11px]">
            <span
              className="border border-border px-2 py-0.5"
              onClick={(e) => {
                e.stopPropagation();
                onSelect("keys");
              }}
            >
              Keys
            </span>
            <span
              className="border border-border px-2 py-0.5"
              onClick={(e) => {
                e.stopPropagation();
                onSelect("quality");
              }}
            >
              Qualität
            </span>
            <span
              className="border border-border px-2 py-0.5"
              onClick={(e) => {
                e.stopPropagation();
                onSelect("autofix");
              }}
            >
              AutoFix
            </span>
            <span
              className="border border-border px-2 py-0.5"
              onClick={(e) => {
                e.stopPropagation();
                onSelect("copilot");
              }}
            >
              Ops
            </span>
          </span>
        </button>
      </div>
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <ShieldCheck className="h-4 w-4" />
        Notfall / 112 bleibt vom Agenten gesperrt.
      </div>
      <AdminRecentChanges />
    </div>
  );
}
