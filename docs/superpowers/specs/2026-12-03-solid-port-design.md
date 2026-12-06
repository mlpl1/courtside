# Courtside on SolidJS: design

> **History.** Done in #1 and merged as #2 (2026-12-03); kept as the record of the port. File names and steps below may no longer exist. Current state: README.md, CONTRIBUTING.md and the code.

Status: approved by Michele, 2026-12-03. Tracking issue: #1. Branch: `chore/1-port-the-ui-to-solidjs-exact-port`.

## Intent and why

Michele wants to keep improving the Courtside rotation board. The UI layer (`src/ui/`, about 1,000 lines) is
hand-written DOM code: HTML built from strings, `$('id')` lookups, clicks routed through `data-act`, and manual
`renderAll()` / `renderSheet()` calls after every change. Each new feature means remembering what to re-render.
Moving the UI to SolidJS, where the screen follows the state on its own, should make later improvements faster
and less error-prone.

This is an **exact port**: the app must look and behave as it does today. Improvements come after, on the new base.

## Goals

- The UI is rewritten from scratch as idiomatic Solid components, not a line-by-line translation of the old code.
- Same app for the user: same layout, texts (IT/EN), animations, drag behaviour, keyboard shortcuts, saved data,
  setup codes and `#hash` links, quiz, themes, phone and laptop layouts.
- Same delivery: one self-contained offline `index.html`, served by GitHub Pages from the `main` branch root.
  _Since #16 a service worker (`sw.js`), the web app manifest and the icons sit next to it, for offline loading and
  installing; `index.html` itself stays self-contained and still works from `file://`._
- The existing tests are the proof: 70 unit tests, `test/build.test.js` and every result `test/render.mjs`
  prints (178 on the last recorded run; several sections loop, so this is more than the 109 `check(` calls).

**Acceptance gate (Claude's call).** The reference browser is Playwright's bundled Chromium on this machine. The
new build must give the same browser-suite results as the old build on that browser, with no new failures. A check
that fails on the old build only because of the browser or the machine (not the app) is fixed in the test tooling
as a mechanics change. A check that fails on the old build because of the app is listed and left for after the port.
It is not fixed during the port and not counted against the new build.

## Non-goals

- Visual or behavioural changes, new features, bug fixes that change behaviour (note them for later instead).
- TypeScript (can be added after the port).
- Rewriting `src/core/` logic, `styles.css` or the i18n texts.
- A GitHub Actions deploy (possible later; the port keeps today's "commit the built `index.html`").
- Routing, a component library, a CSS framework.

## Anti-goals (failure even if it "works")

- The live site changes before the new build passes the full suite.
- Any network request at run time, an external script or stylesheet, or a page over 600 KB.
- Tests weakened to make the port pass. A test may change only for build mechanics (for example how the inline
  script is located or parsed), never for what the user sees or can do; each such change is listed in the PR.
- Users lose their saved data: localStorage key `vrb3`, store shape `v: 1` and setup codes `vrb…` stay compatible.

## Constraints

- Node 22+ (this machine runs 26). Solid 2.0 (Michele's choice; this is a learning project) with `@solidjs/web`, Vite + `@solidjs/vite-plugin` + `vite-plugin-singlefile`.
- The output still works from `file://` (the browser suite opens `dist/index.html` that way) and on GitHub Pages
  under `/courtside/`.
- Titillium Web 400/600/700 (latin, woff2) is inlined as data URLs with the licence note, as today.
- GitHub Pages is the only deployment that matters (Michele). The old Claude-artifact copy is not maintained and is
  not republished at cutover. The viewer hot-reload hooks (`window.claude.hot.snapshot` / `ready`) are kept for the
  port only because `render.mjs` checks them and they cost a few lines (Claude's call); they and that check can be
  removed together after the port.
- Browsers (Michele): no one needs iOS older than 14. _Raised to iOS 15.4 in #17: Tailwind's utilities live in cascade
  layers, which Safari reads from 15.4; every device that ran iOS 14 can update to 15.8._ Build target `es2020` + `safari14` (Claude's call; Vite's
  default is newer). No WebKit test run; the suite stays on Chromium. Fallbacks for pre-14 Safari
  (`MediaQueryList.addListener`) may be dropped; the `Intl.ListFormat` and `ResizeObserver` guards stay.
- The DOM contract the browser suite relies on is kept exactly: ids (`#court`, `#verdict`, `#stageText`,
  `#stageTitle`, `#badge`, `#scoreUs`, `#scoreThem`, `#rots`, `#scen`, `#serveSwitch`, `#scrub`, `#btnPlay/Prev/Next`,
  `#btnUs/Them/Undo`, `#nav`, `#tab-*`, `#langBtn`, `#sheet-*`, `#log`, `#name-*`, `#serve-free/order/old`,
  `#shareCode`, `#importText`, `#importPreview`, `#banner*`, `#toast`, …), classes (`.puck`, `.disc`, `.code`,
  `.name`, `.foot`, `.reg-clear`, `.reg-level`, `.ghost`, `.sheet.open`, `.c-*`, …), and attributes
  (`data-id`, `data-step`, `data-scen`, `data-act` + `data-v` on sheet buttons, `aria-pressed`, `aria-checked`,
  `data-state` on `#verdict`, `transform="translate(x y)"` and `opacity` / `display` on pucks).
  `data-act` stays on buttons as a plain attribute even though Solid handlers replace the delegation.

## Approaches considered

- **A. Big-bang rewrite**, run the tests at the end. Fewest steps, but every failure lands at once in ~1,000 new lines.
- **B. Staged migration**: first move the vanilla code onto Vite, then convert one area at a time to Solid.
  Each failure points at the last area, but the result tends to keep the old structure in Solid syntax
  (delegation, id lookups, manual re-renders), which is what this port is meant to remove.
- **C. Fresh UI beside the old one, built area by area, old app live until parity.** _Chosen by Michele._
  Reuses everything that is not UI wiring (core, CSS, texts, tests); the new UI is idiomatic from the start;
  the test suite is the spec; `main` and the live site are untouched until the whole suite passes.

## Decided

- Approach C, exact port, the browser suite as the acceptance test.
- Work happens on a branch; `main` (and Pages) change only at cutover.

## Proposed architecture (Claude's calls; Michele can correct)

**Layout.** New UI in `src/app/` (`main.jsx`, components, `state.js`, `engine.js`). `src/core/` and `src/styles.css`
are shared by old and new until cutover. Vite builds to `dist/index.html`; a small post-build step copies it to the
repository root `index.html`, as `build.js` does today.

**Core as ES modules.** Each `src/core/*.js` keeps its installer shape but becomes `export default function (VB) {…}`
(a one-line change per file, logic untouched). `src/core.js` becomes an ES module that installs the parts in the same
order and exports `VB`. The unit tests switch from `require` to `import`. The old `build.js` gets the minimal tweak
needed to keep building the old app until cutover.

**State.**

- The persisted store becomes a Solid `createStore` with the same shape, loaded through `VB.sanitizeStore` and saved
  (debounced 200 ms, plus on `pagehide` / hidden) exactly as today.
- Core functions that mutate the store (`VB.rally`, `VB.setWhistle`, `VB.setAnchor`, `VB.setLane`, `VB.applySetup`,
  resets, …) run unchanged inside Solid 2's draft setter, flushed at once so the next line reads the new state (Solid 2 otherwise applies writes on the next microtask).
- UI-only state (open sheet, quiz, new-set form, import box, armed confirms, pending hash setup, hint, toast)
  lives in a second store or signals.
- The rally script on screen (`cur`) is rebuilt explicitly by two actions, as today, not by an automatic memo:
  `changeScript` (a different rally: timeline to 0, pucks glide 700 ms) and `refreshScript` (same rally, new details:
  keep the stage, glide 450 ms). The glide depends on which kind of change happened, so this stays explicit.
  A `version` signal tells components the script changed.

**Animation and the court.**

- The timeline position `t`, play / tween / morph state and the `requestAnimationFrame` loop stay plain JavaScript
  in `engine.js`. 60 updates a second must not go through reactive state.
- The engine exposes low-frequency signals the UI needs: current stage index, playing or not, the verdict model.
- `<Court>` renders the static SVG (lines, zones, net, layers) and one `<Puck>` per player in JSX; text on the
  court and pucks (codes, names, zone numbers, labels) is reactive JSX.
- Per-frame attributes (puck `transform`, opacities, rings, feet, ball, and the pair / region / route / ghost overlays)
  are written by the draw loop through refs, as now. Sizing from `ResizeObserver` stays as is.
- Dragging keeps today's pointer logic (nearest puck within the touch radius, 5 px threshold, lift under a finger,
  pointer capture), attached to the SVG in `onSettled`.

**Controls and sheets.** Components for the header, banner, transport, verdict strip, scenario and rotation
buttons, score bar, tab bar, and the five sheets (Rally, Score, Team, Quiz, Rules). Event handlers on the elements
replace `data-act` delegation. Because Solid updates nodes instead of rebuilding a sheet's HTML, the old
focus-restore and scroll-restore code is no longer needed; focus must still stay on the control that was used.
Keyboard shortcuts, the two-step "tap again to confirm" resets, `matchMedia` wide / narrow behaviour and the
scrim stay as they are.

## Build order

0. **Baseline.** Make `test/render.mjs` run on this machine: Playwright as a dev dependency with its bundled
   Chromium (falling back to system Chrome), and an option to point it at a given HTML file so old and new builds
   can be checked with the same suite. Run it against the current app and record the result; any checks that already
   fail are listed before porting starts. Keep a set of reference screenshots.
1. **Toolchain.** Core to ES modules, unit tests green; Vite + Solid + single-file build producing a self-contained
   page; `build.test.js` passing on the new output (mechanics-only edits, listed).
2. **App shell and state.** Layout markup, store load / save, language, hot-reload hooks, `#hash` handling.
3. **Court and engine.** SVG, pucks, ball, animation loop, overlays, dragging, sizing.
4. **Transport, verdict strip, scenario / rotation buttons, score bar, tab bar.**
5. **Sheets**: Rules, Quiz, Score, Rally, Team.
6. **Cutover.** Full suite and unit tests pass on the new build; Michele compares old and new screenshots for
   phone and laptop, light and dark. Then the new build replaces `build.js`, `src/index.template.html` and
   `src/ui/`; README develop section updated; root `index.html` rebuilt; merge to `main`.

Note: the browser suite is grouped by device and scenario (`phone light`, `quiz`, `laptop`, `hot reload`, `sizes`,
`text fits`, `contrast`, `theme`, `storage`), not by UI area, so most sections can only pass once steps 2 to 4 are
done. During steps 2 to 5 the builder runs the sections that apply and may add a finer filter (for example by
check name) to `render.mjs`; that is a mechanics change and is allowed.

## Left to the builder

- Exact file split inside `src/app/`, component names, whether UI state is one store or several signals.
- How the font is inlined under Vite (asset inlining, a tiny plugin, or a generated CSS file), as long as the
  output matches the constraints above.
- How `build.test.js` checks that the inline module script is valid.
- Whether to add a pixel-diff of old vs new screenshots to the baseline tooling.
