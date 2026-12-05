---
name: add-text
description: Use when adding, renaming, rewording or removing any text the board shows (labels, toasts, aria-labels, counted texts like "3 more") in either language, i.e. anything in src/app/i18n/, or when test/fixtures/texts.json or the golden-file test fails.
---

# Adding a text

Every text exists in English and Italian. `src/app/i18n/en/<scope>.ts` defines the keys and their types; `it/<scope>.ts` must have the same keys (tsc fails otherwise). Components call `t('scope.key')` or `t('scope.key', { n })`.

## Steps

1. **Pick the scope file** by where the text appears: `app`, `player`, `court`, `rally`, `verdict`, `score`, `team`, `quiz`, `rules`. Put the key next to its neighbours in both files.
2. **Plain text:** a string, same `{placeholders}` in both languages (a test compares them).
3. **Counted text** ("1 name" / "4 names"): a function calling `plural()` from `../fill.ts`, like `verdict.more`:
   ```ts
   // en
   namesCleared: (p: { n: number }) => plural('en', p.n, { one: 'Cleared {n} name.', other: 'Cleared {n} names.' }, p),
   // it (types come from en)
   namesCleared: p => plural('it', p.n, { one: 'Cancellato {n} nome.', other: 'Cancellati {n} nomi.' }, p),
   ```
   Name the count `n` (or `right`/`total`/`us`/`them`/`z`): the golden-file test fills only those names with numbers.
4. **Keys built from parts** (`t(\`rally.scenario.${s}\`)`): every value of `s` needs its key, in both languages. tsc checks this only if `s` has a union type, not `string`.
5. **Italian:** use the volleyball terms the board already uses (palleggiatore, schiacciatore, centrale, opposto, libero, cambio palla, P1–P6 for rotations). Toasts and sentences end with a full stop, as the existing ones do.
6. **Golden file** (`test/fixtures/texts.json`): never edit it by hand. Run
   ```
   node .claude/skills/add-text/update-golden.mjs
   ```
   It prints every key it added, removed or changed. The list must be exactly the texts you meant to touch; anything else is an unintended change to fix in the catalogs.
7. **Counted texts only:** the golden file renders counts at 9, so add the singular and plural to `test/i18n.test.js` → "counted texts read right for one and for many, in both languages", and optionally a line in `test/types/i18n.ts` (see `verdict.more`).
8. **Check:** `npm test`, `npm run lint`, then `npm run build && node test/render.mjs placeholders` (no `{placeholder}` left on screen in either language). If the text is visible on a phone, also run `node test/render.mjs phone` (Italian labels that get cut off).
