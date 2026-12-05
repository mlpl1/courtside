# Courtside Rotation Board

An interactive volleyball rotation board for a 5-1 team: a top-down half court with draggable players, a live overlap check judged by the feet, rally animations, score and rotation tracking, an Italian/English switch and a quiz. It is one self-contained HTML page that works offline on a phone or a laptop.

## Use it

**Live:** https://mlpl1.github.io/courtside/

To use it offline, save the page from the live site (or build it, see below) and open the file in a browser. Names, formations and the score are kept in that browser only. To move a setup to another phone, use **Team → Share this setup** and paste the code on the other device.

## Rules it follows

- FIPAV / FIVB Regole di Gioco 2025-2028: rule 7.4 (only the receiving team must be in rotational order at the service hit; positions judged by the feet, level is legal), 7.5, 7.6 and 19.3.2.
- Team house rule: a middle blocker who rotates to zone 1 serves, stays on court and defends zone 5 while the team holds serve; the libero replaces him only after the serve is lost.

The tactical defaults (four passers, setter target, attack lanes, defence) are listed in the Rules tab and in `docs/design.md`. Every formation, spot and lane can be changed on the board.

## Develop

Requires Node 22 or newer. Issues, labels, branches and pull requests: see [CONTRIBUTING.md](CONTRIBUTING.md).

```bash
npm install          # also fetches the Titillium Web font that gets inlined
npm run dev          # dev server at http://localhost:5173/, reloads on save (`npm run dev -- --host` to open it from a phone)
npm run build        # Vite writes the whole site to dist/index.html
npm test             # type check, then the unit tests: rules, rotation, libero, simulated sets, setup codes, store, build
npm run render       # browser checks and screenshots in shots/board/ (Playwright)
```

`npm run render` uses Playwright's own Chromium; run `npx playwright install chromium` once, or set `CHROME_PATH`
to another Chrome. `PAGE` picks the HTML file to check and `LABEL` the output folder. To compare a run with the CI
baseline: `node test/diff-results.mjs test/browser-baseline.json shots/board/results.json`.
`node test/screens.mjs shoot <dir>` and `compare <dirA> <dirB>` check that a styling change leaves every view
looking the same (see [Styles](CONTRIBUTING.md#styles)).

Source: `src/core/` holds the rules, rally scripts, match logic and setup codes (plain JavaScript, typed by
`src/core.d.ts`); `src/app/` the board, in SolidJS and TypeScript, with its texts in `src/app/i18n/`;
Tailwind utilities on the components and `src/styles.css` the look (tokens, reset, court, sheet text). The built page is not committed: GitHub builds it (see below).

### Texts and languages

The texts live in one folder per language, `src/app/i18n/en/` (the source) and `src/app/i18n/it/`, with one file
per part of the board: `app` (title, tabs, shared buttons), `player` (codes and roles), `court`, `rally` (scenarios,
the moments of a rally and the sentence that explains each, attack lanes, the Rally sheet), `verdict` (badges, the
verdict on positions, drag hints), `score`, `team`, `quiz` and `rules`. Each file holds one group named like the
file, so every key starts with it. Components read the texts with `t()` from `src/app/text.ts`
([`@solid-primitives/i18n`](https://github.com/solidjs-community/solid-primitives/tree/main/packages/i18n)), which
follows the language in the store.

- **Add a text:** put it in its group in `en/<part>.ts`, then in `it/<part>.ts`; `npm test` fails until every
  language has it. Groups are nested objects and the key is the path: `stage: { pass: 'Pass' }` in `rally.ts` is
  `t('rally.stage.pass')`. A name is a text or a group, never both: next to `rally.explain.over.mb`, the plain text
  is `rally.explain.over.base`, not `rally.explain.over`. Screen-reader labels go in the part's `aria` group. Use a
  text as `t('my.key')`, or `t('my.key', { name })` with `{name}` in the text. Keys built from parts are template
  literals over typed values, e.g. ``t(`rally.stage.${st}`)`` with `st: StageId`, so they are checked too; a
  group on its own, like `t('rally.stage')`, does not compile.
- **Add a part:** add the file to both folders and to both `index.ts` files.
- **A text with a count:** make the entry a function that calls `plural()` from `src/app/i18n/fill.ts`, as
  `verdict.more` does; its parameters are then typed. Give the language's plural forms (`one`, `other`).
- **Add a language:** copy `src/app/i18n/it/` to `src/app/i18n/<code>/` and translate it (each file is typed
  against the English one); register it in `src/app/i18n/catalogs.ts` (flattened in `catalogs`, and its Intl locale
  in `LOCALES`); add the code to `Lang` in `src/core.d.ts` and to the saved-language check in `src/core/setup.js`;
  list it in the language choice in `src/app/sheets/Rules.tsx`. The type check lists every text still missing. The
  language button cycles through `LANGS`, and a browser set to the new language picks it up on its own.

`test/i18n.test.js` checks both catalogs, the plural forms and every text against `test/fixtures/texts.json`; the
browser suite checks that no `{placeholder}` is left on screen in either language.

## Publish on GitHub Pages

`.github/workflows/pages.yml` runs two jobs on every pull request and every push to `main`:

- `test`: `npm ci`, `npm test` and `npm run build`.
- `browser`: the browser suite (`npm run render`) in Playwright's Chromium, compared with
  `test/browser-baseline.json`. A check that passes in the baseline and fails now fails the job. Screenshots and
  `results.json` are attached to the run as the `browser-suite` artifact.

On `main`, once both pass, it publishes `dist/` to GitHub Pages. Pages source: Settings → Pages → Source →
**GitHub Actions**.

The baseline is recorded on CI, not locally, because text layout depends on the machine's fonts. To refresh it
after a change that adds, renames or fixes checks: open the latest green run on `main`, download its
`browser-suite` artifact, copy its `results.json` over `test/browser-baseline.json`, and commit it.

## Credits

Font: Titillium Web, Accademia di Belle Arti di Urbino, SIL Open Font License 1.1.
Icons: [Lucide](https://lucide.dev), Lucide Contributors, ISC License.
