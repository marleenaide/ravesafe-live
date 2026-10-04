# German and English

German is the default. Visitors explicitly choose English using the DE/EN control in the navigation, onboarding or Settings. The preference is saved in `rs_language_v1` on the device. A `?lang=en` or `?lang=de` link also selects and saves a language. Choosing another language updates that query parameter if present.

The app restores the preference after hydration, with a German server snapshot. It updates `html.lang`, and language changes propagate to open tabs. Profile data, notes, histories, doses, route identifiers and source URLs keep their existing storage format. User-authored text stays in its original language.

## Adding translated UI text

Use `const tx = useTranslation()` inside components and `tx("Deutsch", "English")` for text. Use `localize(de, en, locale)` for explicit language selection outside a component. Avoid evaluating translated arrays at module scope: resolve them in a component or data getter.

Published text overrides are separated by language. Existing German keys keep their names; English keys append `.en`, for example `home.hero.lead.en`. Pass the English default as the third argument to `useText(key, germanDefault, englishDefault)` or `useSiteText(...)`. Missing English overrides use the English default.

## Verification

- `bun scripts/language-smoke.ts`: server defaults, saved choice, cross-tab updates and unavailable storage.
- `npx playwright test tests/e2e/language.spec.mjs`: desktop/mobile selection, navigation, reload and offline first aid.
- Existing typecheck, lint, Marleen safety checks and production smoke remain required.

Canonical routes and their URLs remain stable. English is an optional client preference rather than a separate set of indexed URLs.
