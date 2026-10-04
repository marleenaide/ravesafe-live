import { useSyncExternalStore } from "react";

export type Locale = "de" | "en";
export const LOCALE_STORAGE_KEY = "rs_language_v1";
let locale: Locale = "de";
const listeners = new Set<() => void>();
let initialized = false;

export function normalizeLocale(value: unknown): Locale {
  return value === "en" ? "en" : "de";
}

export function getLocale(): Locale {
  return typeof window === "undefined" ? "de" : locale;
}

export function subscribeLocale(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function updateLocale(next: Locale): void {
  const changed = locale !== next;
  locale = next;
  if (typeof document !== "undefined") document.documentElement.lang = next;
  if (changed) listeners.forEach((listener) => listener());
}

/** Explicit selection only: German remains the default. */
export function setLocale(value: Locale): void {
  if (typeof window === "undefined") return;
  const next = normalizeLocale(value);
  try {
    localStorage.setItem(LOCALE_STORAGE_KEY, next);
  } catch {
    /* private browsing */
  }
  updateLocale(next);
  const url = new URL(window.location.href);
  if (url.searchParams.has("lang") && window.history?.replaceState) {
    url.searchParams.set("lang", next);
    window.history.replaceState(window.history.state, "", url);
  }
}

/** Read after hydration so the first client render matches the server. */
export function initLocale(): void {
  if (typeof window === "undefined" || initialized) return;
  initialized = true;
  let saved: unknown = null;
  try {
    saved = localStorage.getItem(LOCALE_STORAGE_KEY);
  } catch {
    /* private browsing */
  }
  const requested = new URL(window.location.href).searchParams.get("lang");
  if (requested === "de" || requested === "en") setLocale(requested);
  else updateLocale(normalizeLocale(saved));
  window.addEventListener("storage", (event) => {
    if (event.key === LOCALE_STORAGE_KEY || event.key === null) {
      updateLocale(normalizeLocale(event.newValue));
    }
  });
}

export function useLocale(): Locale {
  return useSyncExternalStore(subscribeLocale, getLocale, () => "de");
}

export function localize(de: string, en: string, selected: Locale = getLocale()): string {
  return selected === "en" ? en : de;
}

/** Subscribe once per component; every translated label follows the selection. */
export function useTranslation(): (de: string, en: string) => string {
  const selected = useLocale();
  return (de, en) => localize(de, en, selected);
}
