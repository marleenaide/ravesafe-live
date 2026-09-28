import { useSiteText } from "@/lib/useSiteText";

const FALLBACK =
  "Marleen ist eine KI-Begleiterin für Safer Use — kein Ersatz für medizinische Hilfe. Bei Notfall 112.";

export function ChatStudioNotice() {
  const text = useSiteText("ai_info", FALLBACK);
  if (!text.trim()) return null;
  return <p className="text-xs text-muted-foreground leading-relaxed">{text}</p>;
}
