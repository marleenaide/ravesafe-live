import { getLocale, type Locale } from "@/lib/locale";
import ENGLISH from "@/lib/substanceEnglish";

/** Exact translations preserve source identifiers, numbers and clinical classifications. */
const GERMAN_TEXT =
  /[äöüß]|\b(?:und|der|die|das|mit|nicht|bei|von|für|wird|nach|oder|nur|keine|kein|kann|zum|zur|über|unter|durch|ohne|gegen|mehrere|lange|kurze|schwere|hohe|gering|stark|unbekannt)\b|(?:Wirkung|Hemmung|Wiederaufnahme|Nachwirkung|Atemdepression|Krampf|Leber|Blase|Kreislauf|Bewusstsein|Halbwert|Untereinheit)/i;
export function contentText(
  text: string,
  locale: Locale = getLocale(),
  markOriginal = false,
): string {
  if (locale === "de") return text;
  const translated = ENGLISH[text] ?? ENGLISH[text.replace(/\s+/g, " ").trim()];
  if (translated) return translated;
  return markOriginal && GERMAN_TEXT.test(text) ? `[German original] ${text}` : text;
}
export function translateContent<T>(
  value: T,
  locale: Locale = getLocale(),
  markOriginal = false,
): T {
  if (typeof value === "string") return contentText(value, locale, markOriginal) as T;
  if (Array.isArray(value))
    return value.map((item) => translateContent(item, locale, markOriginal)) as T;
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        translateContent(item, locale, markOriginal),
      ]),
    ) as T;
  return value;
}
export function localeProxy<T extends object>(value: T): T {
  return new Proxy(value, {
    get(target, key, receiver) {
      const item = Reflect.get(target, key, receiver);
      if (typeof item === "string") return contentText(item);
      if (item && typeof item === "object") return localeProxy(item);
      return item;
    },
  });
}
export function hasOriginalContent(value: unknown): boolean {
  if (typeof value === "string") return value.startsWith("[German original]");
  if (Array.isArray(value)) return value.some(hasOriginalContent);
  return !!value && typeof value === "object" && Object.values(value).some(hasOriginalContent);
}
