import assert from "node:assert/strict";
import { renderToString } from "react-dom/server";
import { createElement } from "react";
import { LanguageSwitch } from "../src/components/LanguageSwitch";
import {
  getLocale,
  initLocale,
  localize,
  LOCALE_STORAGE_KEY,
  normalizeLocale,
  setLocale,
  subscribeLocale,
} from "../src/lib/locale";

assert.equal(getLocale(), "de", "SSR defaults to German");
assert.equal(localize("Hallo", "Hello", "en"), "Hello");
assert.equal(normalizeLocale("fr"), "de");
const serverMarkup = renderToString(createElement(LanguageSwitch));
assert.match(serverMarkup, /Deutsch/);
assert.match(serverMarkup, /English/);
assert.match(serverMarkup, /aria-pressed="true"/);

const values = new Map<string, string>([[LOCALE_STORAGE_KEY, "en"]]);
let storageListener: ((event: { key: string | null; newValue: string | null }) => void) | undefined;
Object.defineProperty(globalThis, "window", {
  configurable: true,
  value: {
    location: { href: "https://ravesafe.app/settings" },
    addEventListener: (name: string, listener: typeof storageListener) => {
      if (name === "storage") storageListener = listener;
    },
  },
});
Object.defineProperty(globalThis, "document", {
  configurable: true,
  value: { documentElement: { lang: "de" } },
});
Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
  },
});
initLocale();
assert.equal(getLocale(), "en", "saved explicit preference restored after hydration");
assert.equal(document.documentElement.lang, "en");

let changes = 0;
const unsubscribe = subscribeLocale(() => {
  changes++;
});
setLocale("de");
assert.equal(values.get(LOCALE_STORAGE_KEY), "de");
assert.equal(document.documentElement.lang, "de");
setLocale("de");
assert.equal(changes, 1, "unchanged choices do not notify subscribers");
storageListener?.({ key: LOCALE_STORAGE_KEY, newValue: "en" });
assert.equal(getLocale(), "en", "another tab's preference reaches this tab");
storageListener?.({ key: LOCALE_STORAGE_KEY, newValue: null });
assert.equal(getLocale(), "de", "removed preference restores the German default");
unsubscribe();
Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: {
    getItem: () => {
      throw new Error("storage blocked");
    },
    setItem: () => {
      throw new Error("storage blocked");
    },
  },
});
setLocale("en");
assert.equal(getLocale(), "en", "language choice works when persistent storage is unavailable");
delete (globalThis as { window?: unknown }).window;
delete (globalThis as { document?: unknown }).document;
delete (globalThis as { localStorage?: unknown }).localStorage;
assert.equal(getLocale(), "de", "server snapshots never leak a client preference");
console.log("Language preference, SSR and cross-tab smoke checks passed.");
