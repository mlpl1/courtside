# SolidJS port: notes

Tracking issue #1. Plan: `docs/superpowers/plans/2026-12-03-solid-port.md`.

## Baseline

Legacy build (`node build.js`, commit 1d3843e), Playwright 1.65.2 with its bundled Chromium
(`~/.cache/ms-playwright/chromium-1255`), on this machine (WSL2). Full run: **180/181 checks pass**
(178 original + 3 added in Task 1: `focus`, `reduced motion`, `rapid`). Results: `docs/superpowers/baseline-results.json`.

Failing on legacy:

| Check | Kind | Notes |
|---|---|---|
| `360 px, it: every sentence and title under the court fits with the longest names` | app | The Italian fault sentence `v.fault.row` with 14-character names (163 characters) overflows the strip under the court at 360 px on this Chromium. The ledger recorded 178/178 on system Chrome elsewhere, so it depends on the browser's text layout, but the text really is clipped here. Left as is; same result expected on the new build. |

## Found during the port

_Behaviour that looks like a bug in the legacy app. Not fixed in the port; offered for issue #1 at the end._

- `v.fault.row` (Italian) overflows at 360 px with the longest names (see Baseline).

## Test mechanics changes

- `test/render.mjs`: loads Playwright from the project (`playwright` devDependency) instead of `/opt/npm-tools`; uses Playwright's Chromium unless `CHROME_PATH` is set; `PAGE` and `LABEL` env select the page and the output folder `shots/<LABEL>/`; writes `results.json`.
- `test/render.mjs`: each section runs inside `section()`. A crash records `<section>: section crashed` as a failed check instead of stopping the run, contexts get a 4 s default timeout and are always closed. Repeated check names get ` #2`, ` #3` suffixes.
- `test/render.mjs`: three checks added (all pass on legacy): `focus`, `reduced motion`, `rapid`.
- `test/core.test.js`, `test/sim.test.js`, `test/build.test.js`, `test/render.mjs`: `import` instead of `require` (the core is an ES module now); `build.test.js` runs `build-legacy.cjs`.
- `test/build.test.js`: the three build checks run for both builds (`legacy` → `dist/index.html`, `solid` → `dist/solid/index.html`). The inline script is found with a regex (Vite writes `<script type="module" crossorigin>`), and its syntax is checked with `node --check` on a temporary `.mjs` file instead of `new Function` (module code). The checks themselves are unchanged.
- Fonts under Vite: `src/app/fonts.css` points at the three woff2 files in `@fontsource/titillium-web`; Vite inlines them as data URLs (`assetsInlineLimit` 1 MB). Written without quotes inside `url(…)` so the build output matches `url(data:font/woff2;base64,`.
