# SolidJS port: notes

> **History.** Done in #1 and merged as #2 (2026-12-03); kept as the record of the port. File names and steps below may no longer exist. Current state: README.md, CONTRIBUTING.md and the code.

Tracking issue #1. Plan: `docs/superpowers/plans/2026-12-03-solid-port.md`.

## Baseline

Legacy build (`node build.js`, commit b453028), Playwright 1.65.2 with its bundled Chromium
(`~/.cache/ms-playwright/chromium-1255`), on this machine (WSL2). Full run: **180/181 checks pass**
(178 original + 3 added in Task 1: `focus`, `reduced motion`, `rapid`). Results: `docs/superpowers/baseline-results.json` (removed in #43; it stays in git history).

Failing on legacy:

| Check                                                                              | Kind | Notes                                                                                                                                                                                                                                                                                                                                         |
| ---------------------------------------------------------------------------------- | ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `360 px, it: every sentence and title under the court fits with the longest names` | app  | The Italian fault sentence `v.fault.row` with 14-character names (163 characters) overflows the strip under the court at 360 px on this Chromium. The ledger recorded 178/178 on system Chrome elsewhere, so it depends on the browser's text layout, but the text really is clipped here. Left as is; same result expected on the new build. |

Refreshed after the UI port with the three checks added in Tasks 6–10 (`load`, `drag`, `probe`): legacy **184/185**, same single failure.

## Found during the port

_Behaviour that looks like a bug in the legacy app. Not fixed in the port; offered for issue #1 at the end._

- `v.fault.row` (Italian) overflows at 360 px with the longest names (see Baseline). Fixed after the port in #7: the Italian fault sentences drop the repeated subject; the suite now passes 185/185.

## Test mechanics changes

- `test/render.mjs`: loads Playwright from the project (`playwright` devDependency) instead of `/opt/npm-tools`; uses Playwright's Chromium unless `CHROME_PATH` is set; `PAGE` and `LABEL` env select the page and the output folder `shots/<LABEL>/`; writes `results.json`.
- `test/render.mjs`: each section runs inside `section()`. A crash records `<section>: section crashed` as a failed check instead of stopping the run, contexts get a 4 s default timeout and are always closed. Repeated check names get ` #2`, ` #3` suffixes.
- `test/render.mjs`: three checks added (all pass on legacy): `focus`, `reduced motion`, `rapid`.
- `test/core.test.js`, `test/sim.test.js`, `test/build.test.js`, `test/render.mjs`: `import` instead of `require` (the core is an ES module now); `build.test.js` runs `build-legacy.cjs`.
- `test/build.test.js`: the three build checks run for both builds (`legacy` → `dist/index.html`, `solid` → `dist/solid/index.html`). The inline script is found with a regex (Vite writes `<script type="module" crossorigin>`), and its syntax is checked with `node --check` on a temporary `.mjs` file instead of `new Function` (module code). The checks themselves are unchanged.
- Fonts under Vite: `src/app/fonts.css` points at the three woff2 files in `@fontsource/titillium-web`; Vite inlines them as data URLs (`assetsInlineLimit` 1 MB). Written without quotes inside `url(…)` so the build output matches `url(data:font/woff2;base64,`.
- `test/render.mjs`: three more checks (pass on legacy): `load` (pucks start on the spots the core computes, phone and laptop), `drag` (a whistle puck moves and is saved), `probe` (the Rally sheet's buttons are the same DOM nodes during a drag).
- `test/state.test.js` imports `src/app/state.ts` directly (Node 26 strips TypeScript types).

## TypeScript

Michele asked for TypeScript during Task 5. The app (`src/app/`) is strict TypeScript (`.ts`/`.tsx`), checked by `tsc --noEmit` as the first step of `npm test`. The core stays JavaScript; `src/core.d.ts` types the parts the UI uses.

## Cutover

- The Solid build replaces the legacy one: `vite build` writes `dist/index.html` and copies it to the root
  `index.html`. `build-legacy.cjs`, `src/index.template.html`, `src/ui/` and the `build:legacy` script are gone.
- `test/build.test.js`: one build (`board` → `dist/index.html`). The first check deletes `dist/index.html` before
  building, so a stale file cannot pass; a new check asserts the root `index.html` equals the build output (the
  legacy build wrote that copy too, it was just not tested).
- `test/render.mjs`: default `LABEL` is `board`.
- Parity before cutover: legacy 184/185 and Solid 184/185 on the same Chromium, `diff-results` reports no new
  failures. 28 of 30 screenshots are pixel-identical; `phone-quiz` and `phone-quiz-result` differ only because
  the quiz picks a random question.
