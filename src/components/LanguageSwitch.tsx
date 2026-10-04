import { setLocale, useLocale, useTranslation } from "@/lib/locale";

export function LanguageSwitch({ compact = false }: { compact?: boolean }) {
  const locale = useLocale();
  const tx = useTranslation();
  return (
    <div
      className="inline-flex items-center gap-1 rounded-full border border-border p-1"
      role="group"
      aria-label={tx("Sprache wählen", "Choose language")}
    >
      {(["de", "en"] as const).map((language) => (
        <button
          key={language}
          type="button"
          lang={language}
          aria-pressed={locale === language}
          aria-label={language === "de" ? "Deutsch" : "English"}
          onClick={() => setLocale(language)}
          className={`min-h-9 rounded-full px-3 text-xs font-semibold transition-colors ${locale === language ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
        >
          {compact ? language.toUpperCase() : language === "de" ? "Deutsch" : "English"}
        </button>
      ))}
    </div>
  );
}
