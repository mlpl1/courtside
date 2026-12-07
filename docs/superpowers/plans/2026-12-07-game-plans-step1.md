# Game plans, step 1: room for several plans — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The board keeps several named game plans; each holds its own defence spots and attack lanes, the rest of the setup stays team-wide, and a saved board or an old link upgrades without changing anything on the court.

**Architecture:** The saved object becomes `v: 2` with `plans` and `plan` (the open one). The core keeps answering the same questions (`VB.anchor`, `VB.lanes`, `VB.setAnchor`, …) but routes defence keys and lanes to the open plan, so the rally scripts don't change. The setup code becomes `vrb2` (team + all plans), `vrb1` still decodes as one plan. All setup edits in the app go through one `editSetup` helper.

**Tech Stack:** SolidJS 2, plain-JS core with JSDoc types checked against `src/core.d.ts`, node:test, Playwright browser suite, Biome.

**Spec:** `docs/superpowers/specs/2026-12-07-game-plans-design.md` (section "Step 1"). Read it before starting.

## Global Constraints

- Work on a branch `feat/48-keep-several-game-plans` linked to a GitHub issue (assignee mlpl1; Problem / Proposal / Acceptance criteria; area labels); open a draft PR with "Closes #48". Creating the issue and pushing the branch need the owner's go-ahead: ask before the first push. Commit email mikee.lapo@gmail.com. No Co-Authored-By or "Generated with" lines.
- Every text in English and Italian; use the `add-text` skill for any change under `src/app/i18n/` (it updates `test/fixtures/texts.json`).
- Every browser check added or renamed goes through the `add-browser-check` skill (`test/browser-checks.json`).
- `vrb1` codes keep decoding: `test/fixtures/setup-v1.json` is never regenerated.
- `ANCHOR_KEYS` in `src/core/setup.js`: append only, never reorder or rename.
- Nothing the owner set up changes on the court after the upgrade.
- Done for each task means: `npm test` and `npm run lint` pass; for tasks that touch the page also `npm run build && npm run render` then `node test/check-results.mjs` prints "all listed and passing".

## Review Focus

1. A board saved before this change, with moved defence spots, moved base spots and changed lanes, must look exactly the same after loading. → Task 1, test "a board saved before plans upgrades to one plan and every spot and lane reads the same".
2. Storage holding a damaged v2 object (no plans, duplicate ids, `plan` pointing nowhere, defence keys in the team `pat`, junk names) must load into a working board. → Task 1, test "sanitising repairs damaged plans".
3. Deleting the open plan must open a neighbour and redraw; deleting the last plan must be impossible from the core, not only from a disabled button. → Task 1 test "removePlan opens a neighbour and refuses the last plan"; Task 5 browser check.
4. The same setup shared on two different days, or reopened after the teammate switched to another plan, must count as "already loaded" (no banner, their open plan stays). → Task 4, test "neither the share day nor the open plan makes the same setup look different".
5. An old `vrb1` link opened on the new board must give one plan and split the spots between team and plan. → Task 4, test "a version 1 code made by an earlier build still decodes, as one plan".

---

### Task 1: Store v2 with plans, upgrade step, core routes defence and lanes to the open plan

**Files:**

- Create: `src/core/plans.js`
- Modify: `src/core.js` (add the `plans` part after `play`, before `setup`), `src/core.d.ts` (`Plan`, `Store`, `CoreInternal`), `src/core/play.js:119-130` (`anchor`, `setAnchor`, `resetAnchors`) and `:207-234` (`lanes`, `setLane`, `resetLanes`), `src/core/setup.js` (`defaultStore`, `sanitizeStore`, new `cleanPlans`), `src/app/actions.ts:178-188` (`resetAll` keeps compiling: clears `s.pat`, and the open plan's `def` and `lanes`)
- Modify: `src/core/setup.js` `encodeSetup`/`applySetup` (interim, see below)
- Modify tests: `test/core.test.js`, `test/state.test.js`, `test/browser/phone-light.mjs:217-218,383` (read the defence spot from the open plan: `VB.openPlan(st).def['defR.BL']`, or the same lookup written inline in the page script)

**Interfaces:**

- Produces (types in `src/core.d.ts`):
  - `interface Plan { id: string; name: string; at: number; def: Record<string, Pt>; lanes: Store['lanes'] }`. `id` matches `/^p\d{1,4}$/`; `name` `''` means "show the default name"; `at` is a day number (`Math.floor(ms / 86400000)`), `0` = unknown; `def` holds only `defR.*`, `defC.*`, `defL.*` keys.
  - `Store`: `v: 2`, `pat` (never holds `def*` keys), `plans: Plan[]` (at least one), `plan: string` (an id in `plans`).
  - `VB.PLAN_NAME_MAX = 24` (a deliberate deviation from the 14 of player names: "training: tip coverage" must fit); `VB.cleanPlanName(v: unknown): string` (same trimming as `cleanName`, this cap).
  - `VB.isPlanKey(key: string): boolean`: true for `defR.`, `defC.`, `defL.` keys.
  - `VB.openPlan(store: Pick<Store, 'plans' | 'plan'>): Plan`: the plan with id `store.plan`, else `plans[0]`.
  - `VB.addPlan(store: Store, name: string, day: number): Plan`: a copy of the open plan's `def` and `lanes` (deep copy), new id = smallest unused `p<n>` from `p1`, cleaned name, `at = day`; appended and opened.
  - `VB.removePlan(store: Store, id: string): boolean`: false if it is the last plan or the id is unknown; if it was open, opens the plan now at the same index (or the last one).
  - `VB.choosePlan(store: Store, id: string): boolean`; `VB.renamePlan(store: Store, id: string, raw: string): boolean`.
  - `VB.clampAnchor(key: string, p: Pt): Pt | null`: the clamping `setAnchor` does today (null for an unknown key). `setAnchor` and `cleanPat` both use it, so cleaning never needs a store with plans.
  - `VB.setAnchor(store: Pick<Store, 'pat' | 'plans' | 'plan'>, key: string, p: Pt): boolean` (type updated in `core.d.ts`).
  - `VB.anchor(store: Partial<Pick<Store, 'pat' | 'plans' | 'plan'>> | null | undefined, key: string): Pt`: plan keys read the open plan's `def` when `plans` is present, otherwise defaults; other keys read `pat` as today.
  - `VB.setAnchor` writes plan keys into the open plan's `def`; `VB.resetAnchors(store, prefix?)` clears matching keys in the team `pat` **and** the open plan's `def` (other plans untouched).
  - `VB.lanes` / `VB.setLane` / `VB.resetLanes` read and write `VB.openPlan(store).lanes` instead of `store.lanes`. `store.lanes` no longer exists.
  - **Interim setup code (until Task 4):** the `Setup` type and the `vrb1` format stay as they are. `encodeSetup` writes the team `pat` merged with the open plan's `def` as `pat`, and the open plan's `lanes` as `lanes`; `applySetup` splits `setup.pat` back (plan keys into the open plan's `def`, the rest into the team `pat`) and puts `setup.lanes` into the open plan. Other plans are untouched. In the tests, `setupOf(s)` becomes `{ names, set (3 fields), wf, pat: { ...s.pat, ...VB.openPlan(s).def }, lanes: VB.openPlan(s).lanes }`, and `state.test.js` counts `VB.setupSummary(VB.decodeSetup(VB.encodeSetup(store)).setup)` instead of `VB.setupSummary(store)`.
  - `VB.defaultStore()` returns `v: 2`, `pat: {}`, `plans: [{ id: 'p1', name: '', at: 0, def: {}, lanes: {} }]`, `plan: 'p1'`.

- [ ] **Step 1: Write the failing tests** in `test/core.test.js` (Task 5 section), using the v1 shape of `test/fixtures/legacy-store.json` plus moved `defR.BL`, `defC.FM` and a lane set:

```js
test('a board saved before plans upgrades to one plan and every spot and lane reads the same', () => {
  const raw = {
    v: 1,
    names: { S: 'Marta' },
    pat: { 'base.BL': [2, 7.2], 'defR.BL': [2.6, 7.0], 'defC.FM': [4.1, 0.5] },
    lanes: { '0t': { OH: 'C', MB: 'L', OPP: 'R', OHb: '-' }, '3r': { OH: 'R', MB: 'C', OPP: '-', OHb: 'BR' } }
  };
  const s = VB.sanitizeStore(raw);
  assert.equal(s.v, 2);
  assert.equal(s.plans.length, 1);
  assert.deepEqual(s.plans[0], { id: 'p1', name: '', at: 0, def: { 'defR.BL': [2.6, 7.0], 'defC.FM': [4.1, 0.5] }, lanes: raw.lanes });
  assert.equal(s.plan, 'p1');
  assert.deepEqual(s.pat, { 'base.BL': [2, 7.2] });
  for (const key of Object.keys(VB.ANCHORS)) assert.deepEqual(VB.anchor(s, key), raw.pat[key] ?? VB.ANCHORS[key], key);
  assert.deepEqual(VB.lanes(s, VB.lineup(3, false, s.set), 'r'), { OH: 'R', MB: 'C', OPP: '-', OHb: 'BR' });
});
test('sanitising repairs damaged plans', () => {
  const s = VB.sanitizeStore({
    v: 2,
    pat: { 'defR.BL': [1, 1], 'base.BL': [2, 7.2] },
    plan: 'p9',
    plans: [
      { id: 'p2', name: '  vs Team A  ', at: 20500, def: { 'defL.FM': [1.7, 0.5], 'base.FL': [1, 1] }, lanes: { zz: 1 } },
      { id: 'p2', name: 'dup' },
      { id: 'x', name: 'bad id' },
      7,
      { id: 'p3', name: '🏐'.repeat(40), at: -1 }
    ]
  });
  assert.deepEqual(s.pat, { 'base.BL': [2, 7.2] }, 'defence keys never stay in the team spots of a v2 store');
  assert.deepEqual(
    s.plans.map(p => p.id),
    ['p2', 'p3']
  );
  assert.deepEqual(s.plans[0], { id: 'p2', name: 'vs Team A', at: 20500, def: { 'defL.FM': [1.7, 0.5] }, lanes: {} });
  assert.equal(s.plans[1].name, '🏐'.repeat(24));
  assert.equal(s.plans[1].at, 0);
  assert.equal(s.plan, 'p2', 'a plan pointing nowhere opens the first one');
  assert.deepEqual(VB.sanitizeStore({ v: 2, plans: [] }).plans, VB.defaultStore().plans);
});
test('defence spots and lanes belong to the open plan; the other spots to the team', () => {
  const s = VB.defaultStore();
  VB.setAnchor(s, 'defR.BL', [2.6, 7.0]);
  VB.setAnchor(s, 'base.BL', [2, 7.2]);
  const L = VB.lineup(0, false, s.set);
  VB.setLane(s, L, 'r', 'OHb', 'BC');
  const b = VB.addPlan(s, 'vs Team A', 20500);
  assert.equal(s.plan, b.id);
  assert.deepEqual(VB.anchor(s, 'defR.BL'), [2.6, 7.0], 'a new plan starts as a copy');
  VB.setAnchor(s, 'defR.BL', [5, 5]);
  VB.setLane(s, L, 'r', 'OHb', '-');
  VB.choosePlan(s, 'p1');
  assert.deepEqual(VB.anchor(s, 'defR.BL'), [2.6, 7.0], 'the first plan keeps its own spot');
  assert.equal(VB.lanes(s, L, 'r').OHb, 'BC');
  assert.deepEqual(s.pat, { 'base.BL': [2, 7.2] });
  VB.resetAnchors(s);
  assert.deepEqual(s.pat, {});
  assert.deepEqual(VB.openPlan(s).def, {});
  assert.deepEqual(s.plans[1].def, { 'defR.BL': [5, 5] }, 'a reset touches the open plan only');
});
test('removePlan opens a neighbour and refuses the last plan', () => {
  const s = VB.defaultStore();
  VB.addPlan(s, 'B', 1);
  VB.addPlan(s, 'C', 1);
  VB.choosePlan(s, 'p2');
  assert.equal(VB.removePlan(s, 'p2'), true);
  assert.equal(s.plan, 'p3');
  assert.equal(VB.removePlan(s, 'nope'), false);
  VB.removePlan(s, 'p3');
  assert.equal(VB.removePlan(s, 'p1'), false);
  assert.equal(s.plans.length, 1);
  assert.equal(VB.addPlan(s, 'D', 1).id, 'p2', 'ids reuse the smallest free number');
});
```

Also update the existing tests that read `store.lanes` or `s.lanes` / `s.pat` with defence keys (`sanitising keeps valid saved data…`, `randomSetup`/`setupOf`, the lane tests around line 413-447) to the new shape, and in `test/state.test.js` "loads a store saved by the legacy app": `snapshot().pat` equals the fixture's `pat` without `def*` keys, and `VB.openPlan(snapshot()).def` holds the `def*` ones.

- [ ] **Step 2: Run** `node --conditions=browser --test test/core.test.js test/state.test.js`. Expected: the new tests FAIL (`VB.openPlan is not a function` / `s.v` is 1).

- [ ] **Step 3: Implement** `src/core/plans.js` (the functions above), the routing in `play.js`, `defaultStore` and the upgrade in `sanitizeStore` (`cleanPlans(raw.plans)` for an array; otherwise one `p1` plan built from the `def*` keys of `cleanPat(raw.pat)` and `cleanLanes(raw.lanes)`; with a plans array, `def*` keys in `raw.pat` are dropped). Make the interim codec change. Update `src/core.d.ts`; `npm test` runs the core type check. Keep `resetAll` in `actions.ts` compiling (clear `s.pat`, open plan's `def` and `lanes`; Task 3 finalises it).

- [ ] **Step 4: Run** `npm test && npm run lint`. Expected: all pass.

- [ ] **Step 5: Run the browser suite** `npm run build && npm run render && node test/check-results.mjs`. Expected: "all listed and passing" (the phone-light checks now read the plan's `def`).

- [ ] **Step 6: Commit** `feat(core): keep defence spots and lanes in game plans, upgrading saved boards to one plan` with `Refs #48`.

### Task 2: One helper for "the setup changed"

**Files:**

- Create: `src/app/edit.ts`
- Modify: `src/app/sheets/Rally.tsx` (lane picks, resetW, resetP, resetL, the lines toggle), `src/app/sheets/Team.tsx` (libero, libero zone, serve mode), `src/app/actions.ts` (`setName`, `resetAll`), `src/app/hash.ts` (`doImport`), `src/app/court/drag.ts:150-156` (the `save()` at the end of a moved drag)
- Test: `test/state.test.js`

**Interfaces:**

- Consumes: `VB.openPlan`, `VB.isPlanKey` (Task 1).
- Produces:
  - `today(): number` — `Math.floor(Date.now() / 86400000)`.
  - `editSetup(fn: (d: Store) => void, how: 'rally' | 'details' | 'quiet', plan?: boolean): void` — runs `fn` through `mutate`; if `plan`, sets the open plan's `at = today()` in the same mutation; then `how` decides the follow-up: `'rally'` → `changeScript()`, `'details'` → `refreshScript()`, `'quiet'` → `save(); kick()`.
  - Which call passes `plan = true`: lane picks, resetP, resetL, resetAll, and a drag end whose key `VB.isPlanKey`. View changes in the Rally sheet (attack side, serve to, set to) are not setup edits and keep `mutate` + `refreshScript`.

- [ ] **Step 1: Write the failing tests** in `test/state.test.js`:

```js
test('editSetup stamps the open plan only for plan edits and saves', async () => {
  globalThis.requestAnimationFrame ??= () => 0;
  const { editSetup, today } = await import('../src/app/edit.ts');
  globalThis.localStorage = memory();
  loadStore();
  editSetup(d => {
    d.names.S = 'Marta';
  }, 'quiet');
  assert.equal(VB.openPlan(snapshot()).at, 0, 'a team edit leaves the plan date alone');
  editSetup(d => VB.setLane(d, VB.lineup(0, false, d.set), 'r', 'OHb', 'BC'), 'details', true);
  assert.equal(VB.openPlan(snapshot()).at, today());
  saveNow();
  assert.equal(JSON.parse(localStorage.getItem('vrb3')).names.S, 'Marta');
});
```

- [ ] **Step 2: Run** `node --conditions=browser --test test/state.test.js`. Expected: FAIL, cannot find `../src/app/edit.ts`.
- [ ] **Step 3: Implement** `src/app/edit.ts` and replace the listed call sites; each site keeps the follow-up it has today (`changeScript` → `'rally'`, `refreshScript` → `'details'`, `save(); kick()` → `'quiet'`). The drag end replaces `save()` with `editSetup(() => {}, 'quiet', VB.isPlanKey(d.key))` (for `'w'` drags: `false`).
- [ ] **Step 4: Run** `npm test && npm run lint`, then `npm run build && npm run render && node test/check-results.mjs`. Expected: all pass, no behaviour change on the page.
- [ ] **Step 5: Commit** `refactor(ui): send every setup edit through one helper` with `Refs #48`.

### Task 3: Resets per plan and the neutral defence sentence

**Files:**

- Modify: `src/core/plans.js` (helpers below), `src/core.d.ts`, `src/app/sheets/Rally.tsx:124-153` (disabled states), `src/app/actions.ts` (`resetAll`), `src/app/text.ts:50` (block sentence), `src/app/i18n/en/rally.ts`, `src/app/i18n/it/rally.ts`, `src/app/i18n/en/team.ts`, `src/app/i18n/it/team.ts`
- Test: `test/core.test.js`, `test/browser/phone-light.mjs` (new check), `test/browser/laptop.mjs:220-230` (reset check also asserts the open plan's `def` and `lanes` are empty)

**Interfaces:**

- Consumes: Task 1 core, `editSetup` (Task 2).
- Produces:
  - `VB.hasOwnSpots(store: Store): boolean` — team `pat` or the open plan's `def` has any key (the resetP button's enabled state).
  - `VB.hasOwnLanes(store: Store, L: Lineup, ctx: Ctx): boolean` — the open plan has saved lanes for `L.step + ctx` (resetL's enabled state).
  - `VB.hasOwnDefence(store: Store, side: Side): boolean` — the open plan's `def` has a key starting with `'def' + side + '.'`.
  - `resetAll()`: names, `set`, `wf`, `pat` and the **open** plan's `def` and `lanes`; other plans stay, `plans`/`plan` unchanged.
  - In `stageText`, `st === 'block'`: `VB.hasOwnDefence(store, cur.side)` → `t('rally.explain.blockOwn.' + cur.side)`, otherwise the existing sentence. (`text.ts` reads `store` from `state.ts`.)
- Exact copy (via the `add-text` skill):
  - `rally.explain.blockOwn` en: `R: 'They attack from their zone 4, on your right. This plan has its own defence: watch where everyone goes.'`, `L: 'They attack from their zone 2, on your left. This plan has its own defence: watch where everyone goes.'`, `C: 'Their middle hits a quick. This plan has its own defence: watch where everyone goes.'`
  - it: `R: 'Attaccano dal loro posto 4, alla vostra destra. Questo piano ha una difesa propria: guardate dove va ognuno.'`, `L: 'Attaccano dal loro posto 2, alla vostra sinistra. Questo piano ha una difesa propria: guardate dove va ognuno.'`, `C: 'Il loro centrale attacca un primo tempo. Questo piano ha una difesa propria: guardate dove va ognuno.'`
  - `team.resetAll` en `'Reset names, formations, settings and this plan'`, it `'Ripristina nomi, formazioni, impostazioni e questo piano'`. `rally.resetP` and `rally.resetL` keep their wording (they already reset what the sheet shows).

- [ ] **Step 1: Write the failing tests** in `test/core.test.js`:

```js
test('own defence, own spots and own lanes are read from the open plan', () => {
  const s = VB.defaultStore();
  const L = VB.lineup(2, false, s.set);
  assert.equal(VB.hasOwnSpots(s), false);
  VB.setAnchor(s, 'defL.FM', [1.7, 0.5]);
  assert.equal(VB.hasOwnDefence(s, 'L'), true);
  assert.equal(VB.hasOwnDefence(s, 'R'), false);
  assert.equal(VB.hasOwnSpots(s), true);
  VB.setLane(s, L, 't', 'OHb', 'BC');
  assert.equal(VB.hasOwnLanes(s, L, 't'), true);
  VB.addPlan(s, 'B', 1);
  VB.resetAnchors(s);
  VB.resetLanes(s, L, 't');
  assert.equal(VB.hasOwnDefence(s, 'L'), false);
  VB.choosePlan(s, 'p1');
  assert.equal(VB.hasOwnDefence(s, 'L'), true, 'the reset in plan B left plan A alone');
  assert.equal(VB.hasOwnLanes(s, L, 't'), true);
});
```

and in `test/browser/phone-light.mjs`, right after the "a dragged defender is saved by role" check, a new check (`add-browser-check` skill): `'edit after the whistle: once the plan has its own defence, the text stops saying who does what'`. It reads `#rallyText` or the stage text on screen and expects `/its own defence/` and no `/drops inside the 3 m line/`.

- [ ] **Step 2: Run** `node --conditions=browser --test test/core.test.js`. Expected: FAIL (`VB.hasOwnSpots is not a function`).
- [ ] **Step 3: Implement** the helpers, the disabled states in `Rally.tsx` (`!VB.hasOwnSpots(store)`, `!VB.hasOwnLanes(store, cur().L, cur().ctx)`), `resetAll`, the `stageText` branch and the texts.
- [ ] **Step 4: Run** `npm test && npm run lint`, then `npm run build && npm run render && node test/check-results.mjs`. Expected: all pass, including the new phone-light check and the extended laptop reset check.
- [ ] **Step 5: Commit** `feat: resets act on the open plan; a plan's own defence gets a neutral explanation` with `Refs #48`.

### Task 4: Setup code `vrb2`: the team and every plan

**Files:**

- Modify: `src/core/setup.js` (`encodeSetup`, `decodeSetup`, `applySetup`, `setupSummary`), `src/core.d.ts` (`Setup`), `src/app/hash.ts:27-28`, `src/app/sheets/Team.tsx:25` (share code passes `today()`), `src/app/i18n/{en,it}/team.ts` (`shareText`, `preview`)
- Test: `test/core.test.js` (setup-code tests at 726-800), `test/state.test.js:62-95`, `test/browser/phone-light.mjs:343` (`/^vrb2…/`)

**Interfaces:**

- Consumes: Task 1 (`Plan`, `openPlan`), `today()` (Task 2).
- Produces:
  - `interface Setup { names; set; wf; pat; plans: Plan[]; plan: string; day: number }` (`pat` = team spots only; `day` = the share day, `0` = none).
  - `VB.encodeSetup(store: Store, day = 0): string` → `'vrb2' + base62(...)`, same byte framing and Fletcher checksum as v1. Payload JSON array, in this order: `[names | 0, flags, wf | 0, teamPat | 0, plans, openIndex, day]`; each plan `[name, at, def | 0, lanes | 0]` with `def` as `{ ANCHOR_KEYS index: [cm, cm] }` and lanes as the v1 four-letter strings. Ids do not travel: decoding numbers the plans `p1…pn` in order, and the open plan travels as its index.
  - `VB.decodeSetup(text)`: version `'1'` → the v1 payload, returned in the v2 shape (team `pat` without `def*`, one plan `{ id: 'p1', name: '', at: 0, def: <the def* spots>, lanes }`, `plan: 'p1'`, `day: 0`); version `'2'` → the v2 payload, where elements after `day` are ignored so step 2 can append a field; any other version → `{ ok: false, error: 'version' }`. Every part goes through the same cleaners as `sanitizeStore`.
  - `VB.applySetup(store, setup)`: assigns `names`, `set` (the three shared fields), `wf`, `pat`, `plans`, `plan`; leaves `match`, `view`, `lang`, `set.lines`.
  - `VB.setupSummary(setup)`: `{ names, formations, spots, plans }` where `spots` counts team spots plus every plan's `def`.
  - `VB.sameSetup(store: Store, setup: Setup): boolean`: true when loading `setup` would change nothing shared; compares the two encoded with `day = 0` and with which plan is open ignored. `hash.ts` uses it in place of its encode-and-compare. If it is true, the banner is not shown and the teammate's open plan stays.
- Exact copy: `team.shareText` en `'This code carries the names, settings, formations, spots and every game plan. Paste it in the team chat.'`, it `'Questo codice contiene nomi, impostazioni, formazioni, posti e tutti i piani di gioco. Incollalo nella chat di squadra.'`; `team.preview` en `'{names} names, {formations} formations, {spots} spots, {plans} game plans. Loading it replaces your setup.'`, it `'{names} nomi, {formations} formazioni, {spots} posti, {plans} piani di gioco. Caricandolo sostituisci la tua impostazione.'`

- [ ] **Step 1: Write the failing tests** (replace the v1-shaped round trip; keep the damaged-code test, changing its version probe to `'vrb3'`):

```js
test('a setup code round-trips the team and several plans, and the open one', () => {
  const rnd = rng(7);
  for (let i = 0; i < 60; i++) {
    const store = randomSetup(rnd); // now also adds 0-3 plans with random def spots and lanes, and opens a random one
    const code = VB.encodeSetup(store, 20500);
    assert.match(code, /^vrb2[0-9A-Za-z]+$/);
    const res = VB.decodeSetup(code);
    assert.equal(res.ok, true, res.error);
    assert.deepEqual(res.setup, { ...setupOf(store), day: 20500 }); // setupOf: names, the 3 set fields, wf, pat, plans, plan
    const target = VB.defaultStore();
    target.match.us = 5;
    VB.applySetup(target, res.setup);
    assert.deepEqual(setupOf(target), setupOf(store));
    assert.equal(target.match.us, 5);
  }
});
test('a version 1 code made by an earlier build still decodes, as one plan', () => {
  const s = V1.setup,
    def = Object.fromEntries(Object.entries(s.pat).filter(([k]) => VB.isPlanKey(k))),
    pat = Object.fromEntries(Object.entries(s.pat).filter(([k]) => !VB.isPlanKey(k)));
  assert.ok(Object.keys(def).length, 'the fixture has a defence spot');
  assert.deepEqual(VB.decodeSetup(V1.code), {
    ok: true,
    setup: { names: s.names, set: s.set, wf: s.wf, pat, plans: [{ id: 'p1', name: '', at: 0, def, lanes: s.lanes }], plan: 'p1', day: 0 }
  });
});
test('neither the share day nor the open plan makes the same setup look different', () => {
  const store = randomSetup(rng(5));
  VB.addPlan(store, 'B', 1);
  const setup = VB.decodeSetup(VB.encodeSetup(store, 20500)).setup;
  assert.equal(VB.sameSetup(store, setup), true);
  VB.choosePlan(store, 'p1');
  assert.equal(VB.sameSetup(store, setup), true, 'the teammate switched plans since');
  VB.setAnchor(store, 'defR.BL', [1, 9]);
  assert.equal(VB.sameSetup(store, setup), false);
});
test('a version 2 code with fields from a later step still decodes', () => {
  const store = randomSetup(rng(9));
  const payload = JSON.parse(unframe(VB.encodeSetup(store, 3))); // the payload array, read back with the test's own helper
  assert.deepEqual(VB.decodeSetup(frame([...payload, 1, 'later'])), VB.decodeSetup(VB.encodeSetup(store, 3)));
});
test('three full plans still make a link a chat app takes', () => {
  const code = VB.encodeSetup(fullStore(), 20500);
  console.log('three full plans:', code.length, 'characters');
  assert.ok(code.length < 8000, String(code.length));
});
```

Test helpers, in the test file (the core exposes nothing new for them): `frame(payloadArray): string` copies `encodeSetup`'s framing (UTF-8 bytes, Fletcher checksum, `0x01` prefix, base62, `'vrb2'`) and `unframe(code): string` reverses it; `fullStore()` builds the worst realistic case: every `def*` spot moved and all 12 lane sets changed in each of 3 plans, all 18 receive and serve formations moved (`'r'` and the serve mode's key for each step), and every team spot moved. `randomSetup` gains 0-3 extra plans via `VB.addPlan` with random `def` spots and lanes, then opens a random one. If the three-plan code is over 4000 characters, report the number to the owner in the PR description (the spec asks for it before step 3); do not compress.

Update `test/state.test.js` "an import copies the setup": `counts.plans` instead of `counts.lanes`, and the mutation loop clears `wf`, `pat` and the plans' `def`/`lanes`.

- [ ] **Step 2: Run** `node --conditions=browser --test test/core.test.js test/state.test.js`. Expected: the new tests FAIL (code starts with `vrb1`).
- [ ] **Step 3: Implement** the codec, `applySetup`, `setupSummary`, the `hash.ts` comparison, the Team share code with `today()`, and the two texts.
- [ ] **Step 4: Run** `npm test && npm run lint`, then `npm run build && npm run render && node test/check-results.mjs`. Expected: all pass (phone-light's share-code check now expects `vrb2`).
- [ ] **Step 5: Commit** `feat(core): setup code version 2 carries every game plan; version 1 codes load as one plan` with `Refs #48`.

### Task 5: Game plans in the Team sheet, and the open plan's name on the board

**Files:**

- Modify: `src/app/sheets/Team.tsx` (a "Game plans" block above Share), `src/app/text.ts` (`planName`, `dayText`), `src/app/i18n/{en,it}/team.ts`, the component that shows the plan name on the board (see below)
- Create: `test/browser/plans.mjs`, and add `'plans'` to `SECTIONS` in `test/render.mjs` (`add-browser-check` skill)

**Interfaces:**

- Consumes: `VB.openPlan`, `addPlan`, `removePlan`, `choosePlan`, `renamePlan`, `PLAN_NAME_MAX` (Task 1); `editSetup`, `today` (Task 2); `armed` (actions.ts).
- Produces:
  - `planName(p: Plan): string` — `p.name || t('team.plans.unnamed')`.
  - `dayText(day: number): string` — the day as a short date in the board's language (`Intl.DateTimeFormat(lang(), { day: 'numeric', month: 'short', timeZone: 'UTC' })` of `day * 86400000`; `today()` counts UTC days, so the formatter must too).
  - Controls (ids and `data-act` are what the browser checks use):
    - `<select id="planPick">` listing `planName` of every plan; change → `editSetup(d => VB.choosePlan(d, id), 'details')`.
    - `<input id="planNameInput" maxlength={VB.PLAN_NAME_MAX}>` for the open plan's name, placeholder `t('team.plans.unnamed')`, synced with `syncValue`; input → `editSetup(d => VB.renamePlan(d, id, v), 'quiet', true)`.
    - `Btn act="addPlan"` → `editSetup(d => VB.addPlan(d, t('team.plans.copyName', { name: planName(open) }), today()), 'details')`.
    - `Btn act="removePlan"`, two taps through `armed('removePlan')` like resetAll, disabled when only one plan is left → `editSetup(d => VB.removePlan(d, open.id), 'details')`.
    - A muted line `t('team.plans.changed', { date: dayText(open.at) })`, shown only when `at > 0`.
  - On the board: an element `id="planName"` showing `planName(VB.openPlan(store))`, visible without opening a sheet at phone and laptop sizes, not overlapping anything (the existing `text fits` and `sizes` sections must still pass). Its placement and look are the builder's call (spec: "Left to the builder").
- Exact copy (`team.plans`): en `{ title: 'Game plans', pick: 'Open plan', name: 'Plan name', unnamed: 'My plan', copyName: 'Copy of {name}', add: 'New plan (a copy)', remove: 'Delete this plan', changed: 'Changed {date}' }`; it `{ title: 'Piani di gioco', pick: 'Piano aperto', name: 'Nome del piano', unnamed: 'Il mio piano', copyName: 'Copia di {name}', add: 'Nuovo piano (una copia)', remove: 'Elimina questo piano', changed: 'Modificato il {date}' }`.

- [ ] **Step 1: Write the failing browser checks** in `test/browser/plans.mjs` (default export `async function`, helpers from `./lib.mjs`; list them in `test/browser-checks.json`):
  1. `'plans: a board saved before plans opens as one plan, "My plan", with its moved defence spot'`: seed `localStorage.vrb3` with a v1 object that has `pat['defR.BL'] = [2.6, 7.0]`, open, go to "They attack" → block stage; expect `#planName` text `My plan`, one option in `#planPick`, puck `L` near `[2.6, 7.0]`.
  2. `'plans: a new plan starts as a copy; a defender moved in it stays put in the first plan'`: tap `addPlan`, drag the zone-5 defender at the block stage, choose the first plan in `#planPick`; expect the puck back near `[2.6, 7.0]` and `#planName` `My plan`.
  3. `'plans: renaming shows on the board; delete needs a second tap and is off for the last plan'`.
  4. `'plans: the share link carries every plan into a fresh browser'`: read `#shareCode`, open the page with `#<code>` in a new context, press `#bannerLoad`; expect two options in `#planPick` with the right names.
- [ ] **Step 2: Run** `npm run build && node test/render.mjs plans`. Expected: the four checks FAIL (no `#planPick`).
- [ ] **Step 3: Implement** the Team sheet block, `planName`/`dayText`, the board label and the texts.
- [ ] **Step 4: Run** `npm test && npm run lint`, then `npm run build && npm run render && node test/check-results.mjs`. Expected: "all listed and passing".
- [ ] **Step 5: Commit** `feat(ui): game plans in the Team sheet and the open plan's name on the board` with `Refs #48`.

### After the last task

- [ ] Update `README.md` if it describes the setup code or what the Team sheet does (search for "setup code" and "vrb1").
- [ ] Put the three-plan link length from Task 4 in the PR description.
- [ ] Mark the draft PR ready; the owner merges.
