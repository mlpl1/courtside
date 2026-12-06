# SolidJS Port Implementation Plan

> **History.** Done in #1 and merged as #2 (2026-12-03); kept as the record of the port. File names and steps below may no longer exist. Current state: README.md, CONTRIBUTING.md and the code.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the hand-written DOM UI in `src/ui/` with an idiomatic SolidJS UI that looks and behaves exactly the same, shipped as the same single offline `index.html`.

**Architecture:** A fresh Solid app in `src/app/` is built next to the legacy UI and imports the unchanged rules core (`src/core/`, converted to ES modules). Persisted data lives in a Solid store mutated through the existing core functions inside Solid 2's draft setter. The 60 fps timeline and court drawing stay plain JavaScript writing SVG attributes through refs, exposing a few low-frequency signals to components. The legacy build keeps producing `dist/index.html` until the new build (`dist/solid/index.html`) matches its browser-suite results. At that point the new build takes over and the legacy files are deleted.

**Tech Stack:** solid-js 2.0.4 + @solidjs/web 2.0.4 (Michele's choice: learning project, latest major), @solidjs/vite-plugin 3.0.1 (+ its peers @babel/core, @solidjs/babel-plugin), vite 8.4.x, vite-plugin-singlefile 2.3.4, playwright 1.65.x (test only), Node 22.12+ built-in test runner.

**Spec:** `docs/superpowers/specs/2026-12-03-solid-port-design.md`

## Global Constraints

- Exact port: no visual or behavioural change. Anything that looks like a bug is appended to `docs/superpowers/port-notes.md` under "Found during the port", not fixed. At the end that list is offered to Michele for posting on issue #1 (posting is Michele's call).
- Output: one self-contained `index.html`, exactly one inline `<script>`, no `src=`/`href=` to scripts or stylesheets, no `fetch(`/`XMLHttpRequest`/`WebSocket`/`@import`, under 600 KB, works from `file://`.
- Font: Titillium Web 400/600/700, latin, **woff2 only**, inlined as `url(data:font/woff2;base64,…)`, with the licence note kept as a `/*! … */` comment.
- Persisted data stays compatible: localStorage key `vrb3`, store shape `v: 1` from `VB.defaultStore()`, setup codes `vrb…`, `#hash` links.
- DOM contract (ids, classes, attributes) as listed under "Constraints" in the spec. `data-act`/`data-v` stay on sheet buttons as plain attributes.
- Vite config pins `build.cssMinify: false` (the build tests match `@media (prefers-color-scheme: dark)` and `[data-theme="light"]` literally; the CSS is small).
- Build target `['es2020', 'safari14']`.
- **Solid 2 rules** (from the official 1.x→2 migration guide; differences from 1.x that matter here):
  - imports: `createSignal, createMemo, createStore, createEffect, snapshot, flush, onSettled, onCleanup, Show, For` from `solid-js`; `render` from `@solidjs/web`. There is no `solid-js/web` or `solid-js/store`.
  - store setter takes a draft callback (`setStore(d => { … })`); `produce` and path setters are gone. **If the callback returns a value, that value replaces the store**, so wrap calls to core functions in a block that returns nothing.
  - writes are staged until a microtask; a read right after a write sees the old value. `flush(fn)` applies writes synchronously. The legacy code always reads right after writing (for example `VB.rally` then `changeScript()`), so `mutate()` must flush.
  - `createEffect(compute, apply)` takes two functions; `onMount` → `onSettled`; `classList` → `class={{ … }}`; `unwrap` → `snapshot`; `Index` → `<For keyed={false}>`; no `batch`.
  - writes inside component bodies or memo computations are rejected in dev; write only from event handlers, the rAF loop and `mutate()`. Keep the `Intl.ListFormat` and `ResizeObserver` guards; `MediaQueryList.addListener` fallback may go.
- Keep the `window.claude.hot` snapshot/ready hooks (one browser check tests them).
- Tests may change only for mechanics (how a file is loaded, located or parsed), never for what the user sees or can do. Every such edit is listed in `docs/superpowers/port-notes.md` under "Test mechanics changes".
- Git: commit after each task on `chore/1-port-the-ui-to-solidjs-exact-port`. **Never push.** No `Co-Authored-By` trailers, no "Generated with" lines. End commit bodies with `Refs #1`.

## Review Focus

1. **Data saved by the live (legacy) app**: a returning user's names, formations, lanes and score load unchanged in the new build. Task 1 captures a real legacy store as a fixture; Task 4 tests loading it.
2. **Keyboard focus after using a sheet control**: legacy rebuilt the sheet and put focus back on the control just used. The new build must also keep focus on it, so keyboard users don't lose their place. Task 1 adds a browser check (passing on legacy); it gates Task 10.
3. **Reduced motion** (`prefers-reduced-motion: reduce`): steps are instant (1 ms segments, 800 ms hold) and there is no glide between rallies. Task 1 adds a browser check (passing on legacy); it gates Task 8.
4. **Rapid input during a glide**: tapping rotations quickly while pucks are still gliding must end with every puck at the new rally's whistle spots, with no puck stuck mid-way. Task 1 adds a browser check; it gates Task 8.
5. **Dragging cost on a phone**: every pointer move rewrites the store. Only the dragged puck's position and the overlays may update, with no sheet re-render per move. Task 10 adds a browser check that the Rally sheet's buttons are the same DOM nodes during a drag.

---

## File Structure

```
package.json                     "type": "module"; scripts below; devDependencies
vite.config.js                   root src/app, outDir dist/solid (dist at cutover), singlefile, target
build-legacy.cjs                 renamed build.js (deleted at cutover)
src/core.js                      ESM: installs parts in order, exports VB
src/core/*.js                    `export default function (VB) { … }` (only line 1 changes)
src/app/index.html               <head> identical to src/index.template.html; empty <body>; module entry
src/app/main.jsx                 boot: hot-reload hooks, loadStore, render(<App/>, document.body)
src/app/fonts.css                @font-face ×3 (woff2) + licence note
src/app/state.js                 persisted store, mutate(), load/save, storage flag
src/app/text.js                  lang(), t(), code(), nameOf(), rotName(), phaseName(), listOf(), metres()
src/app/uiState.js               UI-only store (sheet, quiz, newSet, imp, armed, pending, hint) + isWide()
src/app/engine.js                timeline, rAF loop, script (cur), changeScript/refreshScript, signals
src/app/court/Court.jsx          static SVG + <Puck> per id + layer refs + ball
src/app/court/draw.js            per-frame draw: pucks, overlays, ball, verdict model
src/app/court/geometry.js        ease, lerp, dist, clamp01, el() for overlay nodes, applyScale()
src/app/court/drag.js            pointer handlers (ported logic)
src/app/App.jsx                  the #app layout (header, banner, stage, side, scrim, toast)
src/app/Transport.jsx            prev/play/next, stage title, badge, scrub
src/app/Verdict.jsx              #verdict strip
src/app/Controls.jsx             #scen, #rots, #score
src/app/Nav.jsx                  tabs + language button
src/app/keyboard.js              document keydown shortcuts
src/app/actions.js               user actions shared by controls and sheets (rally, undo, sheets, quiz, share, reset)
src/app/hash.js                  checkHash(), banner actions
src/app/sheets/Sheets.jsx        five <section class="sheet">, mount policy + shared bits (Field, Seg, Chips, Btn, Toggle, SheetHead)
src/app/sheets/{Rally,Score,Team,Quiz,Rules}.jsx
test/render.mjs                  PAGE/LABEL env, playwright from devDeps, results JSON
test/diff-results.mjs            compares two results JSON files
test/fixtures/legacy-store.json  a store saved by the legacy app
test/state.test.js               state.js unit tests
docs/superpowers/port-notes.md   baseline results, bugs found, test-mechanics changes
```

npm scripts (final names, introduced in Tasks 2–3):

```json
"test": "node --conditions=browser --test test/*.test.js",
"build": "vite build",
"build:legacy": "node build-legacy.cjs",
"render": "node test/render.mjs"
```

---

### Task 1: Browser-suite baseline on this machine

**Files:**

- Modify: `test/render.mjs` (header, `open()`, the section blocks, the end of the file) and add three checks
- Create: `test/diff-results.mjs`, `test/fixtures/legacy-store.json`, `docs/superpowers/port-notes.md`
- Modify: `package.json` (devDependency `playwright@1.65.2`)

**Interfaces:**

- Produces: `PAGE=<path> LABEL=<name> node test/render.mjs [section]` → screenshots in `shots/<LABEL>/`, results in `shots/<LABEL>/results.json` as `[{ name, ok, detail }]`. Defaults: `PAGE=dist/index.html`, `LABEL=legacy`. `CHROME_PATH` env overrides the browser executable; default is Playwright's bundled Chromium.
- Produces: `node test/diff-results.mjs <old.json> <new.json>` prints `NEW FAILURE <name>` for each check that passes in old and fails or is missing in new, then exits 1 if there are any, else prints `no new failures` and exits 0.

- [ ] **Step 1:** `npm install -D playwright@1.65.2`. If `npx playwright install chromium` is needed and the network blocks it, set `CHROME_PATH` to the cached `~/.cache/ms-playwright/chromium-*/chrome-linux*/chrome` and note it in port-notes.
- [ ] **Step 2:** In `render.mjs`, import `chromium` from `'playwright'`, launch with `executablePath: process.env.CHROME_PATH || undefined` (keep the existing `args`), read `PAGE`/`LABEL`, write screenshots under `shots/<LABEL>/`, and write `results.json` before exiting.
- [ ] **Step 3:** Add three checks to `render.mjs`. Each must pass on the legacy build.
  - Section `focus`, phone 390×740, check `focus: a sheet control keeps keyboard focus after it is used`. Open the Rally sheet in the attack scenario, `focus()` the first `[data-act="lane"]` button, press Enter, wait 350 ms, and assert `document.activeElement` has the same `data-act` and `data-v`.
  - Section `reduced motion`, a context with `reducedMotion: 'reduce'`, check `reduced motion: next stage lands at once`. Press `#btnNext`, wait 120 ms, and assert `#scrub` value is `1`.
  - Section `rapid`, phone, check `rapid: pucks settle on the last rotation tapped during a glide`. Tap `#rots button[data-step="1"]`, then `2`, `3`, `4`, 60 ms apart, and wait 1200 ms. Assert every puck shown is within 0.05 m of its position after a fresh load with `store.match.step = 4`, which you get by opening a second page and tapping step 4 once.
- [ ] **Step 3b:** Make partial runs report instead of crash: set `ctx.setDefaultTimeout(4000)` in `open()` (and on the other contexts), and wrap each `if (want(...)) { … }` section body in `try { … } catch (e) { check(`<section>: section crashed`, false, String(e).slice(0, 200)); }` closing any open context in `finally`. Make check names unique: if `check()` sees a name it already recorded, it appends ` #2`, ` #3`, … in order.
- [ ] **Step 4 (👤 Michele writes):** `test/diff-results.mjs`. Claude prepares the file with argument parsing, JSON loading and output; Michele writes the 5–10 line comparison `compare(oldResults, newResults) -> { failures: string[], missing: string[] }`. Michele's rule: a check that passed before and fails now is a failure. A check that is missing from the new run is **not** an automatic failure. It is listed under `missing` for review, and it counts as a failure only if the check still makes sense. The script exits 1 on failures only and prints `missing` as warnings.
- [ ] **Step 5:** `npm run build:legacy` (or `node build.js` until Task 2 renames it), then `LABEL=legacy node test/render.mjs`. Expected: it finishes and writes `shots/legacy/results.json`. Record the totals and every failing check in `port-notes.md` under "Baseline". Classify each failure as **machine** (browser or fonts; fix it in the tooling now and re-run) or **app** (list it, leave it).
- [ ] **Step 6:** Capture the fixture. In a scratch Playwright script against the legacy build: set names `S=Marta`, `OH1=Gio`, score 3 rallies won and 1 lost, switch to attack scenario side L, change one lane, drag one whistle puck. Then save `JSON.parse(localStorage.vrb3)` to `test/fixtures/legacy-store.json`.
- [ ] **Step 7:** Copy `shots/legacy/results.json` to `docs/superpowers/baseline-results.json` so the baseline is versioned (`shots/` is gitignored). Commit: `test: run the browser suite locally and record the legacy baseline`.

### Task 2: Core as ES modules

**Files:**

- Modify: `src/core/{rules,play,match,setup,i18n}.js` line 1 → `export default function (VB) {`
- Modify: `src/core.js` → ES module: static imports in the order `rules, play, match, setup, i18n`; `VB.PARTS = [...]`; `export default VB`
- Rename: `build.js` → `build-legacy.cjs`, which turns each part's leading `export default function` into `module.exports = function` before wrapping (one `.replace(/^export default /m, 'module.exports = ')`)
- Modify: `package.json` (`"type": "module"`, scripts `test`, `build:legacy`, `render`)
- Modify: `test/render.mjs` (`require('../src/core.js')` → `import VB from '../src/core.js'`; drop `createRequire` if unused)
- Modify: `test/core.test.js`, `test/sim.test.js`, `test/build.test.js` → `import` syntax; `build.test.js` uses `fileURLToPath(new URL('..', import.meta.url))` and runs `build-legacy.cjs`

- [ ] **Step 1:** Convert the three test files to ESM imports. Run `npm test`. Expected: FAIL, because `src/core.js` is still CommonJS.
- [ ] **Step 2:** Convert `src/core.js` and the five core parts; rename and adapt the legacy build.
- [ ] **Step 3:** `npm test`. Expected: 70 pass, the same count as before.
- [ ] **Step 4:** `npm run build:legacy && LABEL=legacy-esm node test/render.mjs && node test/diff-results.mjs docs/superpowers/baseline-results.json shots/legacy-esm/results.json`. Expected: `no new failures`, and every `missing` line explained in port-notes.
- [ ] **Step 5:** Note the test-mechanics changes in port-notes. Commit: `refactor: load the rules core as ES modules`.

### Task 3: Vite + Solid single-file toolchain

**Files:**

- Modify: `package.json`: devDependencies `vite@^8.4.1`, `@solidjs/vite-plugin@3.0.1`, `@babel/core`, `@solidjs/babel-plugin@^2`, `vite-plugin-singlefile@2.3.4`; dependencies `solid-js@2.0.4`, `@solidjs/web@2.0.4`; script `build`. Check the plugin's README for its default export and options before writing the config.
- Create: `vite.config.js`, `src/app/index.html`, `src/app/fonts.css`, `src/app/main.jsx` (imports `VB` from `../core.js` and renders `<div class="app" id="app"><h1 id="appTitle">{VB.t('en', 'title')}</h1></div>` for now, so the bundle includes the core and passes the `js.length > 20000` check)
- Modify: `test/build.test.js` → run the three existing tests once per build (`dist/index.html` from `build:legacy`, `dist/solid/index.html` from `build`)

**Interfaces:**

- Produces: `npm run build` → `dist/solid/index.html`. `vite.config.js` settings: `root: 'src/app'`, `build.outDir: '../../dist/solid'`, `emptyOutDir: true`, `build.target: ['es2020', 'safari14']`, `build.modulePreload: { polyfill: false }` (the polyfill contains `fetch(`), `build.cssMinify: false`, plugins `[solid(), viteSingleFile()]`.

- [ ] **Step 1:** Make `build.test.js` loop over both builds. Change the mechanics: find the script with `/<script\b[^>]*>([\s\S]*)<\/script>/`, and check validity by writing it to a temporary `.mjs` file and running `node --check` on it, instead of `new Function`. Run `npm test`. Expected: the `dist/solid` cases FAIL (no build yet).
- [ ] **Step 2:** Add the dependencies, `vite.config.js`, `index.html` (copy the `<head>` of `src/index.template.html` minus the CSS/JS placeholders; `main.jsx` imports `./fonts.css` then `../styles.css`), and `fonts.css`. Its `@font-face` rules point at `@fontsource/titillium-web/files/titillium-web-latin-{400,600,700}-normal.woff2`. Set `font-display: swap` and keep the licence comment as `/*! … */`.
- [ ] **Step 3:** `npm run build && npm test`. Expected: all build tests pass for both outputs. The size assertion holds, and the output contains `url(data:font/woff2;base64,` three times and no `.woff"`/`format("woff")`. If singlefile does not inline the fonts, add a minimal plugin that base64-inlines `.woff2` imports. Say which in port-notes.
- [ ] **Step 4:** Commit: `build: add the Vite + Solid single-file build next to the legacy one`.

### Task 4: State layer

**Files:**

- Create: `src/app/state.js`, `src/app/text.js`, `src/app/uiState.js`, `test/state.test.js`

**Interfaces:**

- Produces (`state.js`):
  - `store`: Solid store proxy, shape `VB.defaultStore()`
  - `mutate(fn: (draft) => T): T`, which runs `flush(() => setStore(d => { r = fn(d); }))` and returns `r`. It never lets `fn`'s result reach the setter, and the new state can be read as soon as it returns.
  - `replaceStore(data: object): void` (whole-store reset, used by load and reset-all)
  - `loadStore(snapshot?: object): void`, same rules as legacy `loadStore` in `src/ui/00-base.js`
  - `save(): void` (200 ms debounce) and `saveNow(): void`
  - `storageOk(): boolean`
  - `snapshot(): object` (plain JSON copy via Solid's `snapshot`)
- Produces (`text.js`): `lang()`, `t(key, params)`, `code(id)`, `nameOf(id)`, `rotName(step)`, `phaseName(weServe)`, `listOf(items)`, `metres(v)`. Same behaviour as the functions of the same names in `src/ui/00-base.js`, but reactive because they read `store`.
- Produces (`uiState.js`): `ui` store `{ sheet: null|'rally'|'score'|'team'|'quiz'|'rules', quiz: {on, who, q, p, res, right, total}, newSet: {step:0, weServe:true, target:25}, imp: {text:'', res:null, done:false}, armed: null, pending: null }`, `setUi`, and `isWide()` (signal from the `wide` `matchMedia` query in `src/ui/00-base.js`).

- [ ] **Step 1:** Write `test/state.test.js`. It sets a `globalThis.localStorage` stub, imports `state.js`, and runs these tests:
  - `loads a store saved by the legacy app`: put `legacy-store.json` under `vrb3`, call `loadStore()`, and expect `snapshot()` to deep-equal `VB.sanitizeStore(fixture)`.
  - `mutate runs core functions unchanged`: `const e = mutate(d => VB.rally(d.match, true, d.set))`. Then, synchronously, `store.match.us === fixture.match.us + 1`, `e.us === store.match.us`, and `store.v === 1` (the returned entry did not replace the store).
  - `saveNow writes vrb3`: after a mutation, `JSON.parse(localStorage.getItem('vrb3'))` deep-equals `snapshot()`.
  - `storage denied`: a stub whose `getItem` throws gives `storageOk() === false` and `loadStore()` returns defaults.
- [ ] **Step 2:** `npm test`. Expected: FAIL (module missing).
- [ ] **Step 3:** Implement the three modules.
- [ ] **Step 4:** `npm test`. Expected: all pass.
- [ ] **Step 5:** Commit: `feat(app): persisted store, texts and UI state`.

### Task 5: App shell and static court

**Files:**

- Create: `src/app/App.jsx`, `src/app/court/Court.jsx`, `src/app/court/geometry.js`, `src/app/hash.js`
- Modify: `src/app/main.jsx` (boot as in `src/ui/50-boot.js`: hot hooks, `loadStore`, render, `checkHash`, `pagehide`/`visibilitychange` → `saveNow`, the "store.off" toast)

**Interfaces:**

- Consumes: Task 4 modules.
- Produces: `App` renders the full `#app` tree of `src/index.template.html` with the same ids, classes and nesting. Elements that later tasks fill in render as empty placeholders with their final ids.
- Produces: `Court` props `{ onReady(refs) }`. `refs = { svg, layers: {region, lines, routes, ghost, pucks, ball}, nodes: {[id]: {g, ring, shadow, disc, footL, footR, label, name, zb, zt}}, ballG, ballShadow, courtText: {them, zone, bench} }`. The static drawing and attributes are as in `buildCourt` in `src/ui/10-court.js`. Puck code, name, zone text and `aria-label` are reactive JSX. Zone text and the bench label read `script()` from Task 6, so until then they render empty.
- Produces: `applyScale(refs, wrapEl)` in `geometry.js`, returning `{ scale, R, hitR, ballR }`. Same sizing as `applyScale` in `src/ui/10-court.js`.
- Produces: `toast(text, ms?)` and `showToast` state in `App`.

- [ ] **Step 1:** Build the shell and the static court. `npm run build`.
- [ ] **Step 2:** `PAGE=dist/solid/index.html LABEL=solid node test/render.mjs hot`. Expected: the page loads (`#court g.puck` found, no page errors). The hot-reload check's snapshot part passes. Any score or rotation parts may still fail.
- [ ] **Step 3:** Commit: `feat(app): layout shell, static court and boot`.

### Task 6: Engine and per-frame drawing

**Files:**

- Create: `src/app/engine.js`, `src/app/court/draw.js`
- Modify: `src/app/court/Court.jsx` (start the engine in `onSettled`; `ResizeObserver` + `resize` → `applyScale`)

**Interfaces:**

- Consumes: `refs` and `applyScale` (Task 5), `store`/`mutate` (Task 4).
- Produces (`engine.js`), with behaviour and constants as in `src/ui/20-engine.js`:
  - signals: `script()` (the current `VB.buildScript` result), `stage()` (rounded stage index), `playing()`, `info()` (`{state, badge, title, text}` with an equality check on all four fields), `version()`
  - actions: `changeScript(glide = true)` (700 ms glide), `refreshScript()` (450 ms, keeps stage), `setPlaying(on)`, `goStage(i)`, `showHint(text, ms = 2400)`, `scrubTo(t)`, `kick()`
  - for drag: `timeline` (plain object `{t, play, tween, morph, drag}`), `drawn` (current puck positions), `rebuild()`
- Produces (`draw.js`): `draw(now, refs, ctx)`, which ports `draw`, `drawPairs`, `drawRegion`, `drawRoutes`, the ghost and the ball from `src/ui/10-court.js`. It returns the overlap result so the engine can compute `info()` with `infoModel` (also ported into `draw.js`).

- [ ] **Step 1:** Implement the engine and draw. Text that depends on the stage (`stageTitle`, `stageText`) goes in `text.js` as functions of `(script, stageId)`.
- [ ] **Step 2:** Add browser check `load: pucks start on the same spots as legacy` (section `load`, phone 390×740 and laptop 1280×800, passing on legacy). After `open()` with a fresh store, compute the expected spots in the test with `const S = VB.defaultStore(); const cur = VB.buildScript(S, { step: 0, weServe: true, ...S.view })`, and assert that every court puck is within 0.01 m of `cur.poses[0][id].p` and every benched puck is within 0.01 m of `cur.bench[id]`. Run it on legacy first, then: `npm run build && PAGE=dist/solid/index.html LABEL=solid node test/render.mjs load`. Expected: PASS.
- [ ] **Step 3:** Commit: `feat(app): timeline engine and court drawing`.

### Task 7: Dragging

**Files:**

- Create: `src/app/court/drag.js` (port of `src/ui/30-drag.js`, attached in `Court`'s `onSettled`, removed by the cleanup `onSettled` returns)

**Interfaces:**

- Consumes: `timeline`, `drawn`, `rebuild`, `showHint`, `setPlaying` (Task 6); `mutate` with `VB.setWhistle` / `VB.setAnchor` / `VB.clampWhistle`.

- [ ] **Step 1:** Implement `drag.js`.
- [ ] **Step 2:** Add browser check `drag: a whistle puck can be moved and stays where it is dropped` (section `drag`, phone, passing on legacy): `dragPuckTo(page, 'OH1', [p[0] + 1, p[1]])` from its load position, then assert `puck(page, 'OH1').p` is within 0.05 m of the target and `saved(page).wf` has one entry. Run it on legacy, then `npm run build && PAGE=dist/solid/index.html LABEL=solid node test/render.mjs drag`. Expected: PASS.
- [ ] **Step 3:** Commit: `feat(app): drag pucks on the court`.

### Task 8: Controls, transport, verdict, tabs, shortcuts

**Files:**

- Create: `src/app/Transport.jsx`, `src/app/Verdict.jsx`, `src/app/Controls.jsx`, `src/app/Nav.jsx`, `src/app/keyboard.js`
- Modify: `src/app/App.jsx` (use them)

**Interfaces:**

- Consumes: engine signals and actions (Task 6), `ui`/`setUi`/`isWide` (Task 4).
- Produces: `recordRally(weWin)`, `undoRally()`, `showSheet(name|null)`, `closeSheet()` in `src/app/actions.js`, with behaviour from the functions of the same names in `src/ui/40-panels.js`. Later sheets use these.
- Behaviour to port exactly:
  - tapping the attack scenario again cycles the side R→C→L
  - the verdict strip opens and closes Rally on a phone only
  - `onWide` and `syncSheets` behaviour (`40-panels.js`)
  - shortcut keys: ←/→ stage, ↑/↓ rotation, space play, w/l/u, Esc. They are ignored in text inputs and with modifier keys, and only Esc works during the quiz.

- [ ] **Step 1:** Implement.
- [ ] **Step 2:** `npm run build`, then with `PAGE=dist/solid/index.html LABEL=solid` run `node test/render.mjs "reduced motion"`, `… rapid`, `… "hot reload"`. Expected: all PASS. Then `… "phone light"` and `… laptop`: the checks that touch only these controls pass, and checks that need sheet content may still fail.
- [ ] **Step 3:** Commit: `feat(app): transport, verdict strip, scenario/rotation/score controls and shortcuts`.

### Task 9: Sheets frame, Rules and Quiz

**Files:**

- Create: `src/app/sheets/Sheets.jsx` (five sections with the `open` class from `ui.sheet`, `#scrim` logic, the shared bits `SheetHead, Field, Seg, Chips, Btn, Toggle`, each emitting the same markup as `sheetHead`, `field`, `seg`, `chips`, `btn`, `toggle` in `40-panels.js`, including `data-act`/`data-v`/`aria-pressed`), `src/app/sheets/Rules.jsx` (with the feet figure), `src/app/sheets/Quiz.jsx`
- Modify: `src/app/court/drag.js` only if the quiz tap-to-place path needs it

**Mount policy (decided):** the five `<section>` elements are always in the DOM. Inside them, only the **last opened** sheet's content is mounted (`shownSheet()` = last non-null `ui.sheet`). So a closing sheet keeps its content while it slides away, and closed sheets do no work, which means no share-code recompute while dragging. Legacy keeps stale HTML in every sheet opened before; no check depends on that.

- `shownSheet` is a `createMemo` that keeps the previous name when `ui.sheet` becomes `null` (Claude's call, since Michele was unsure).

**Interfaces:**

- Consumes: `actions.js` (Task 8), `VB.quizQuestion`, `VB.quizCheck`.
- Produces: `quizNext()`, `quizCheck()`, `leaveQuiz()` in `actions.js`.

- [ ] **Step 1:** Implement.
- [ ] **Step 2:** `npm run build && PAGE=dist/solid/index.html LABEL=solid node test/render.mjs quiz`. Expected: all PASS.
- [ ] **Step 3:** Commit: `feat(app): sheets frame, Rules and Quiz`.

### Task 10: Score and Rally sheets

**Files:**

- Create: `src/app/sheets/Score.jsx`, `src/app/sheets/Rally.jsx`

**Interfaces:**

- Consumes: `Field/Seg/Chips/Btn/Toggle` (Task 9); `changeScript`, `refreshScript`, `stage`, `script` (Task 6); `armed(name)` two-step confirm (4 s), which goes into `actions.js`.
- Behaviour to port exactly:
  - every `onSheetClick` case for `side, passer, setTo, lane, lines, resetW, resetP, resetL, nsStep, nsServe, nsTarget, newSet, resetMatch` (`40-panels.js`)
  - the log in reverse order, with set-end rows marked `class="end"`
  - the Rally title and text follow the stage on screen

- [ ] **Step 1:** Add browser check `drag: the Rally sheet is not rebuilt while a puck is dragged` (section `laptop`, Rally open beside the court). Tag the first `#sheet-rally button` with `el.__probe = 1`, drag `OH1` at the whistle, and in `touchDrag`'s `during` callback (before the finger lifts) assert that the element is still connected and has the property. Run it on legacy. Expected: PASS (legacy rebuilds the sheet only on lift).
- [ ] **Step 2:** Implement.
- [ ] **Step 3:** `npm run build`, then with `PAGE=dist/solid/index.html LABEL=solid` run `node test/render.mjs focus`, `… "phone light"`, `… laptop`. Expected: `focus` and the probe PASS; everything else passes except checks that need the Team sheet.
- [ ] **Step 4:** Commit: `feat(app): Score and Rally sheets`.

### Task 11: Team sheet, sharing and import

**Files:**

- Create: `src/app/sheets/Team.jsx`
- Modify: `src/app/actions.js` (`copyCode`, `linkCode`, `doImport`, `resetAll`), `src/app/hash.js` (banner load and ignore)

**Behaviour to port exactly:**

- names update the pucks and the share code as you type, using `VB.cleanName`
- libero toggle and zone, the serve-mode radios
- copy falls back to selecting the code; link sets `location.hash`
- the import preview and its error texts
- reset-all is a two-step confirm
- the storage-off note

- [ ] **Step 1:** Implement.
- [ ] **Step 2:** `npm run build && PAGE=dist/solid/index.html LABEL=solid node test/render.mjs`, the whole suite. Expected: finishes.
- [ ] **Step 3:** Commit: `feat(app): Team sheet, setup sharing and import`.

### Task 12: Parity gate

- [ ] **Step 1:** `npm test`. Expected: all pass.
- [ ] **Step 2:** `npm run build:legacy && LABEL=legacy node test/render.mjs; npm run build && PAGE=dist/solid/index.html LABEL=solid node test/render.mjs; node test/diff-results.mjs shots/legacy/results.json shots/solid/results.json`. Expected: `no new failures`, and every `missing` line explained in port-notes. Fix any difference in `src/app/`, never in the tests.
- [ ] **Step 3:** Put `shots/legacy/` and `shots/solid/` (phone and laptop, light and dark) side by side, and ask Michele to compare them. **Stop until Michele approves the screenshots.**
- [ ] **Step 4:** Commit any fixes: `fix(app): parity with the legacy board`.

### Task 13: Cutover

**Files:**

- Modify: `vite.config.js` (`outDir: '../../dist'`, plus a `closeBundle` hook that copies `dist/index.html` to the repository root `index.html`)
- Delete: `build-legacy.cjs`, `src/index.template.html`, `src/ui/`, script `build:legacy`
- Modify: `test/build.test.js` (single build `dist/index.html`), `test/render.mjs` (default `LABEL=board`), `README.md` "Develop" section (`npm run build`, `npm test`, `npm run render`, Playwright note), `docs/superpowers/port-notes.md` (final results)

- [ ] **Step 1:** Make the changes. `npm run build && npm test && npm run render && node test/diff-results.mjs docs/superpowers/baseline-results.json shots/board/results.json`. Expected: all pass and `no new failures`.
- [ ] **Step 2:** `git status`. Expected: root `index.html` rebuilt, `src/ui/` gone.
- [ ] **Step 3:** Commit: `chore: switch the board to the Solid build and remove the legacy UI`. Then **stop**: tell Michele the branch is ready, and that pushing, marking PR #2 ready, and the tag `v-vanilla` on `main` are waiting for Michele's go-ahead.
