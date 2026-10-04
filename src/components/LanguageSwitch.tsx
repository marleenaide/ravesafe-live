import type { MouseEvent } from "react";
import { setLocale, useLocale, useTranslation } from "@/lib/locale";

export function LanguageSwitch({ compact = false }: { compact?: boolean }) {
  const locale = useLocale();
  const tx = useTranslation();

  function chooseLanguage(event: MouseEvent<HTMLButtonElement>, language: "de" | "en") {
    // Keep the native GET submit as a pre-hydration fallback. Once React is active,
    // switch in place without a reload.
    event.preventDefault();
    setLocale(language);
  }

  return (
    <form
      method="get"
      className="inline-flex items-center gap-1 rounded-full border border-border p-1"
      role="group"
      aria-label={tx("Sprache wählen", "Choose language")}
    >
      {(["de", "en"] as const).map((language) => (
        <button
          key={language}
          type="submit"
          name="lang"
          value={language}
          lang={language}
          aria-pressed={locale === language}
          aria-label={language === "de" ? "Deutsch" : "English"}
          onClick={(event) => chooseLanguage(event, language)}
          className={`min-h-9 rounded-full px-3 text-xs font-semibold transition-colors ${locale === language ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
        >
          {compact ? language.toUpperCase() : language === "de" ? "Deutsch" : "English"}
        </button>
      ))}
    </form>
  );
}
