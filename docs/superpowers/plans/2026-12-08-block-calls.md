# Block calls (game plans step 3) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The team keeps a list of block calls (name, note, where all six stand against each attack side). Each plan picks one call per side. The Rally sheet switches calls, and the sentence under the court is written from the pucks.

**Architecture:**

- Defence spots (`defR.*`, `defC.*`, `defL.*`) move out of the plans into team-wide `store.calls`.
- A plan keeps `use: { R?, C?, L? }`, call ids.
- Which call is on screen is device-only: `store.view.call`, where `null` means the plan's call for the side.
- `VB.anchor` / `setAnchor` / `resetAnchors` route defence keys to the call on screen, so the court, drags and the script need no new paths.
- Store version 3 and code `vrb3`. Step-2 stores and `vrb1`/`vrb2` codes go through one upgrade function, `VB.callsFromPlans`.
- A pure `VB.readDefence` classifies the block pose, and `text.ts` turns it into the sentence.

**Tech Stack:** SolidJS 2, plain-JS core with JSDoc types checked against `src/core.d.ts`, node:test, Playwright browser suite, Biome.

**Spec:** `docs/superpowers/specs/2026-12-08-block-calls-design.md`. Steps 1 and 2 are merged.

## Global Constraints

- **Git:** branch `feat/53-block-calls`, issue #53.
  - Commit email mikee.lapo@gmail.com. Every commit message ends with `Refs #53`. No Co-Authored-By or "Generated with" lines.
  - Never push without the owner's go-ahead.
- **Skills:** every text in English and Italian goes through the `add-text` skill; every browser check through the `add-browser-check` skill.
- **Codes and stores:**
  - Everything that loads today keeps loading: `vrb1`, `vrb2` (with and without the view-only flag), and stores saved with `v: 2` or without `v`.
  - `test/fixtures/setup-v1.json` is never regenerated, and neither is the new `test/fixtures/setup-v2.json` (Task 1) once written.
  - `ANCHOR_KEYS` in `src/core/setup.js` is append-only.
- **Limits:**
  - At most 8 calls can be added (`VB.CALLS_MAX = 8`); the upgrade may exceed it.
  - Call names are cleaned like plan names (`VB.cleanPlanName`, 24 characters).
  - Notes are trimmed to 140 characters (`VB.CALL_NOTE_MAX = 140`).
  - Decoding and sanitizing keep at most 64 calls, as a guard against crafted input.
- **Player view:** calls, their spots and the plans' choices can't change in player view (every write goes through `editSetup`). Switching the call on screen can (a view change).
- **Done for each task:** `npm test` and `npm run lint` pass, and `npm run build && npm run render && node test/check-results.mjs` prints "all listed and passing".

## Review Focus

1. **The upgrade keeps every picture.** After the upgrade, each plan of a step-2 board shows exactly the block-stage spots it showed before, for all three sides, including two plans with different spots and two with identical spots. → Task 1, unit test "upgrade: every plan shows the defence it showed before".
2. **The sentence never contradicts the pucks.** This holds for odd placements too: all three front players at the net, nobody at the net, two players deep, everyone on one side. → Task 2, unit tests on `VB.readDefence`, and a browser check that a drag changes the sentence.
3. **Deleting the call that a plan uses, or that is on screen.**
   - The plan falls back to the first call, and the screen shows the plan's call.
   - Nothing throws, and the deleted id never reaches a code.
   - → Task 1 unit test "removeCall clears it from plans and the view"; Task 4 browser check.
4. **Player view.**
   - A teammate can switch calls and sees the plan mark and note.
   - "Use against…" and the calls section are absent.
   - A drag in the block stage is refused.
   - → Task 3 browser check.
5. **The banner's "older" check counts call edits.** A link dated before a call was edited on this board says so. → Task 1 sets `at` on call edits; Task 4 browser check.

---

### Task 1: Team calls in the store and the code, with the upgrade

**Files:**

- Create: `src/core/calls.js` (the call helpers; register it next to `plans.js` wherever `plans.js` is wired into `VB`), `test/fixtures/setup-v2.json`
- Modify:
  - `src/core/setup.js`: `defaultStore`, `cleanPlans`, `sanitizeStore`, `encode`/`encodeSetup`, `decodeSetup`, `applySetup`, `setupSummary`
  - `src/core/plans.js`: `isPlanKey` → `isCallKey`, `hasOwnSpots`, `addPlan`; remove `hasOwnDefence` only in Task 2
  - `src/core/play.js`: `anchor`, `setAnchor`, `resetAnchors`, `buildScript`
  - `src/core.d.ts`
  - `src/app/edit.ts`, `src/app/court/drag.ts`, `src/app/actions.ts` (`resetAll`, `chooseScenario`)
  - `src/app/sheets/Rally.tsx`: side pick, reset button
  - `src/app/sheets/Team.tsx`: plan pick
  - `src/app/App.tsx`: `bannerText`
  - `src/app/engine.ts`: `view()`
  - `test/browser/plans.mjs`, `test/browser/laptop.mjs`
- Test: `test/core.test.js`, `test/state.test.js`

**Interfaces:**

- **Produces, types:**
  - `Call = { id: string /* 'c1', 'c2', … */, name: string /* '' = default name */, note: string, at: number /* day last changed, 0 = unknown */, def: Record<string, Pt> /* defR.*, defC.*, defL.* only */ }`.
  - `Plan` loses `def` and gains `use: Partial<Record<Side, string>>`.
  - `Store`: `v: 3`, `calls: Call[]` (at least one, default `[{ id: 'c1', name: '', note: '', at: 0, def: {} }]`), and `View` gains `call: string | null` (default `null`).
  - `Setup` gains `calls: Call[]`, with its plans in the new shape.
  - `ScriptView` gains `call?: string | null`. `Script` gains `call: string` (the id on screen) and `planCall: string` (the plan's id for this side).
- **Produces, functions in `src/core/calls.js`:**
  - `VB.CALLS_MAX = 8`, `VB.CALL_NOTE_MAX = 140`.
  - `VB.cleanCallNote(v: unknown): string`: trims and cuts to 140 characters, like `cleanPlanName`.
  - `VB.isCallKey(key: string): boolean`: same regex as today's `isPlanKey`, which it replaces.
  - `VB.planCall(store, side: Side): Call`: the call `openPlan(store).use[side]` names, else `calls[0]`.
  - `VB.shownCall(store, side: Side, pick: string | null): Call`: the call with id `pick` if it exists, else `planCall(store, side)`.
  - `VB.addCall(store, name: string, day: number): Call | null`:
    - returns `null` when `calls.length >= CALLS_MAX`;
    - otherwise copies the def of `shownCall(store, store.view.side, store.view.call)`, uses the first free `c<n>` id, sets `at = day` and an empty note;
    - sets `store.view.call` to the new id.
  - `VB.removeCall(store, id: string): boolean`:
    - returns `false` if the id is unknown or it is the last call;
    - removes the id from every plan's `use`;
    - sets `view.call = null` if the removed call was on screen.
  - `VB.renameCall(store, id, raw): boolean`, `VB.setCallNote(store, id, raw): boolean`.
  - `VB.useCall(store, side: Side, id: string): boolean`: sets `openPlan(store).use[side] = id`.
  - `VB.nextCallName(store, base: string): string`: `base + ' ' + n` with the smallest n ≥ 2 that no call has. Reuse `nextPlanName`'s numbering by extracting a shared helper.
  - `VB.callsFromPlans(plans: LegacyPlan[]): { calls: Call[], plans: Plan[] }`, the one upgrade path. `LegacyPlan` = today's plan with `def`. The algorithm:

```text
calls = [{ id: 'c1', name: '', note: '', at: 0, def: {} }]
for each plan, in order:
  if plan.def is empty: use = {}
  else:
    key = the def with its keys sorted, as JSON
    if an earlier plan had the same key: reuse that call's id
    else: push { id: 'c' + (calls.length + 1), name: plan.name, note: '', at: plan.at, def: plan.def }
    use = { R: id, C: id, L: id }
  output plan = { id, name, at, use, lanes }
```

- **Produces, changed behaviour:**
  - `VB.anchor(store, key)`: for call keys it reads `shownCall(store, store.view.side, store.view.call).def`, and falls back to `VB.ANCHORS` when `store?.calls` is missing. Other keys behave as today.
  - `VB.setAnchor` writes call keys to that same call.
  - `VB.resetAnchors(store, prefix?, withCall = false)`: clears `store.pat`, plus the shown call's `def` when `withCall` is true.
  - `VB.hasOwnSpots(store, withCall = false)`: matches `resetAnchors`.
  - `buildScript`:
    - resolves `call = VB.shownCall(store, side, view.call ?? null)` and reads defence keys from `call.def`;
    - returns `call: call.id` and `planCall: VB.planCall(store, side).id`.
    - `engine.view()` passes `call: v.call`.
  - `VB.addPlan` copies the open plan's `use` and `lanes`.
- **Produces, store and code:**
  - `sanitizeStore`:
    - `v >= 3` with a `calls` array: clean the calls (id `/^c\d{1,4}$/`, unique, at most 64), then clean the plans, keeping only `use` entries whose side is R/C/L and whose id is a kept call.
    - `v === 2` with plans: clean the legacy plans as today, then `callsFromPlans`.
    - No `v`: the one legacy plan as today, then `callsFromPlans`.
    - `view.call` is kept only if it names a kept call.
  - Code `vrb3`, payload `[names|0, flags, wf|0, teamPat|0, plans, openIndex, day, player, calls]`:
    - `plans` is `[[name, at, use, lanes|0]]`, where `use` is `[iR, iC, iL]`: indexes into `calls`, with -1 for "not set".
    - `calls` is `[[name, note, at, def|0]]`, with def encoded by `spotsOf` like plan defs today.
    - Decoded calls get ids `'c' + (i + 1)`.
  - `decodeSetup`:
    - accepts versions 1, 2 and 3; 4 and up give `error: 'version'`;
    - version 1 and 2 plans go through `callsFromPlans`;
    - `player` stays `p[7] === 1` for versions 2 and 3.
  - `applySetup` also sets `store.calls = setup.calls` and `store.view.call = null`.
  - `sameSetup` needs no code change: `encode` now carries calls and choices.
  - `setupSummary.spots` = team spots + the spots of every call.
- **Produces, app:**
  - `editSetup(fn, how, stamp?: 'plan' | 'call')`. `'plan'` stamps `openPlan.at = today()` as `true` does today. `'call'` stamps `shownCall(...).at = today()`. Every existing `true` becomes `'plan'`.
  - `drag.ts` at drag end: `editSetup(() => {}, 'quiet', VB.isCallKey(d.key) ? 'call' : undefined)`.
  - These set `view.call = null`: the Rally side pick, `chooseScenario`, and the Team plan pick.
  - Rally "Reset spots after the whistle" calls `VB.resetAnchors(d, undefined, cur().scenario === 'attack')`; its `disabled` uses `VB.hasOwnSpots(store, cur().scenario === 'attack')`.
  - `resetAll` replaces the calls with the default and clears the open plan's `use` and `lanes`.
  - `App.tsx bannerText`: `newest = Math.max(store.from, ...store.plans.map(p => p.at || 0), ...store.calls.map(c => c.at || 0))`.

- [ ] **Step 1: Freeze a version 2 fixture with today's code (before any change).** Write `test/fixtures/setup-v2.json` = `{ code, store }`.
  - `store` is a step-2 store whose three plans are:
    - `p1` "vs Team A" with `defR.FL: [3.0, 2.0]` and `defL.BM: [4.0, 7.5]`;
    - `p2` unnamed with the same two spots;
    - `p3` "vs Team B" with `defC.FR: [6.0, 1.5]` and lanes `{ '2t': { OH: 'L', MB: 'C', OPP: 'R', OHb: 'BC' } }`.
  - It also has names for S and OH1 and one team spot `base.BM`.
  - `code` = `VB.encodeSetup(store, 20500, true)`.
  - Commit the fixture alone, with a comment in the test file: generated by the step-2 encoder, never regenerate.
- [ ] **Step 2: Write the failing tests** in `test/core.test.js`:

```js
test('upgrade: every plan shows the defence it showed before', () => {
  const { store: old } = V2; // the frozen fixture
  const s = VB.sanitizeStore(JSON.parse(JSON.stringify(old)));
  assert.equal(s.v, 3);
  assert.equal(s.calls.length, 3); // standard + "vs Team A" (shared with p2) + "vs Team B"
  assert.deepEqual(
    s.calls.map(c => c.name),
    ['', 'vs Team A', 'vs Team B']
  );
  for (const plan of old.plans)
    for (const side of ['R', 'C', 'L'])
      for (const slot of ['FL', 'FM', 'FR', 'BL', 'BM', 'BR']) {
        const key = 'def' + side + '.' + slot;
        const before = plan.def[key] || VB.ANCHORS[key];
        s.plan = plan.id;
        s.view.side = side;
        s.view.call = null;
        assert.deepEqual(VB.anchor(s, key), before, plan.id + ' ' + key);
      }
});
test('a frozen version 2 code decodes into calls the same way, and keeps its view-only flag', () => {
  const r = VB.decodeSetup(V2.code);
  assert.ok(r.ok);
  assert.equal(r.setup.player, true);
  assert.deepEqual(
    r.setup.calls.map(c => c.name),
    ['', 'vs Team A', 'vs Team B']
  );
  assert.deepEqual(
    r.setup.plans.map(p => p.use.R),
    ['c2', 'c2', 'c3']
  ); // a plan with any own spot uses its call on every side
});
test("vrb3 round-trips calls, notes, dates and each plan's choices", () => {
  const s = VB.sanitizeStore(JSON.parse(JSON.stringify(V2.store)));
  VB.setCallNote(s, 'c2', 'the block takes the line');
  VB.useCall(s, 'L', 'c3');
  const r = VB.decodeSetup(VB.encodeSetup(s, 20510));
  assert.ok(r.ok && VB.encodeSetup(s, 20510).startsWith('vrb3'));
  assert.ok(VB.sameSetup(s, r.setup));
  assert.equal(r.setup.calls[1].note, 'the block takes the line');
});
test('a version 4 code is refused as a newer version', () => {
  assert.equal(VB.decodeSetup('vrb4abc').error, 'version');
});
test('addCall copies the call on screen, stops at 8; removeCall clears it from plans and the view', () => {
  const s = VB.defaultStore();
  VB.setAnchor(s, 'defR.FL', [3, 2]);
  const c = VB.addCall(s, 'Call 2', 20500);
  assert.equal(c.id, 'c2');
  assert.equal(s.view.call, 'c2');
  assert.deepEqual(c.def['defR.FL'], [3, 2]);
  VB.useCall(s, 'R', 'c2');
  while (s.calls.length < VB.CALLS_MAX) VB.addCall(s, 'x', 0);
  assert.equal(VB.addCall(s, 'x', 0), null);
  s.view.call = 'c2';
  assert.ok(VB.removeCall(s, 'c2'));
  assert.equal(VB.openPlan(s).use.R, undefined);
  assert.equal(s.view.call, null);
  while (s.calls.length > 1) VB.removeCall(s, s.calls[s.calls.length - 1].id);
  assert.equal(VB.removeCall(s, s.calls[0].id), false);
});
test('the upgrade keeps more than 8 calls; addCall is refused until some are deleted', () => {
  // ten plans with ten different defR.FL spots, as a v2 store
  // -> 11 calls after sanitizeStore, and addCall returns null
});
test('sanitizeStore drops unknown call ids from plans and the view, and caps calls at 64', () => {
  // v3 store with use.R = 'c99', view.call = 'c42', and 70 calls -> use.R undefined, view.call null, 64 calls
});
```

Also add a `test/state.test.js` case: a `v: 2` store saved in `localStorage` loads as `v: 3` with its calls.

- [ ] **Step 3: Run and see them fail.** Run: `npm test`. Expected: the new tests FAIL (no `calls`, no `vrb3`).
- [ ] **Step 4: Implement the Interfaces above.**
  - The app edits listed under Files are mechanical. After them, `npm test` (which typechecks the app) must pass.
  - `text.ts` keeps calling `VB.hasOwnDefence(store, side)`. Re-implement it for now as "the shown call has a key for this side"; Task 2 removes it.
- [ ] **Step 5: Update the browser checks whose meaning changed** (use the `add-browser-check` skill; rename the checks in `test/browser-checks.json`):
  - `plans.mjs` "a board saved before plans opens as one plan…": the moved defence spot is still at the block stage, and now lives in `calls`.
  - `plans.mjs` "a new plan starts as a copy; a defender moved in it stays put in the first plan" becomes "a new plan starts as a copy; a lane changed in it stays put in the first plan". Defence is now team-wide, so the check uses lanes.
  - `laptop.mjs` "reset: …": assert `after.calls.length === 1 && Object.keys(after.calls[0].def).length === 0` instead of the plan's `def`.
- [ ] **Step 6: Run the gates.** Run: `npm test && npm run lint && npm run build && npm run render && node test/check-results.mjs`. Expected: all pass, "all listed and passing".
- [ ] **Step 7: Commit.** For example `feat(core): block calls belong to the team; plans choose one per attack side`, with a body that ends `Refs #53`.

---

### Task 2: The sentence under the court, written from the pucks

**Files:**

- Modify: `src/core/play.js` (add `VB.readDefence`), `src/core.d.ts`, `src/core/plans.js` (remove `hasOwnDefence`), `src/app/text.ts` (`stageText` for `'block'`, new `callName`), `src/app/i18n/{en,it}/rally.ts` (remove `explain.block` and `explain.blockOwn`, add `explain.def.*` and `callDefault`), `test/fixtures/texts.json`
- Test: `test/core.test.js`, browser check in `test/browser/plans.mjs`

**Interfaces:**

- **Consumes:** `Script.call`, `Script.planCall`, `store.calls` (Task 1).
- **Produces:**
  - `VB.readDefence(pose: Record<string, { p: Pt }>, side: Side): { block: Id[], tip: Id[], left: Id[], right: Id[], deep: Id[] }`. Each court id lands in exactly one group, and each group is ordered left to right (`x` ascending). The rules, with y the distance from the net and x across our court (low x = our left):

```text
NET = 1.0, TIP = 4.0, DEEP = 7.0, MID = 4.5
block: y <= NET
tip:   NET < y < TIP
deep:  of the rest (y >= TIP), the one with the largest y, if that y >= DEEP (only one player is "deep")
left / right: every other rest player, by x < MID
```

- `callName(c: Call, i: number): string` in `text.ts`:
  - `c.name` if set;
  - else `t('rally.callDefault')` for `i === 0`;
  - else `t('team.calls.base') + ' ' + (i + 1)`. This task adds `team.calls.base` (en `Call`, it `Chiamata`); Task 4 uses it for new names.
- `stageText` for `'block'` joins these with spaces:
  1. `t('rally.explain.def.open.' + side)`;
  2. `t('rally.explain.def.call', { call: callName(...) })`;
  3. the groups in the order block, tip, line, cross, deep. For side R, line = `right` and cross = `left`; for L, line = `left` and cross = `right`; for C, use `def.left` / `def.right`. Each non-empty group gives `t('rally.explain.def.<group>', { who: listOf(names) }, count)`, a counted text. An empty `block` gives `def.blockNone`;
  4. the call's note, if any.
- **Copy** (the English is exact; Italian follows the existing `it/rally.ts` wording; counted texts per the `add-text` skill):

| key                     | en (one / other)                                                     | it (one / other)                                                    |
| ----------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `callDefault`           | Standard defence                                                     | Difesa standard                                                     |
| `explain.def.open.R`    | They attack from their zone 4, on your right.                        | Attaccano dal loro posto 4, alla vostra destra.                     |
| `explain.def.open.L`    | They attack from their zone 2, on your left.                         | Attaccano dal loro posto 2, alla vostra sinistra.                   |
| `explain.def.open.C`    | Their middle hits a quick.                                           | Il loro centrale attacca un primo tempo.                            |
| `explain.def.call`      | {call}:                                                              | {call}:                                                             |
| `explain.def.block`     | {who} blocks. / {who} block.                                         | {who} a muro. / {who} a muro.                                       |
| `explain.def.blockNone` | Nobody blocks.                                                       | Nessuno a muro.                                                     |
| `explain.def.tip`       | {who} takes the tip. / {who} take the tip.                           | {who} sul pallonetto, dentro i 3 metri. / (same)                    |
| `explain.def.line`      | {who} takes the line. / {who} take the line.                         | {who} sul lungolinea. / (same)                                      |
| `explain.def.cross`     | {who} takes the cross-court ball. / {who} take the cross-court ball. | {who} sulla diagonale. / (same)                                     |
| `explain.def.left`      | {who} defends the left side. / {who} defend the left side.           | {who} difende il lato sinistro. / {who} difendono il lato sinistro. |
| `explain.def.right`     | {who} defends the right side. / {who} defend the right side.         | {who} difende il lato destro. / {who} difendono il lato destro.     |
| `explain.def.deep`      | {who} stays deep.                                                    | {who} resta profondo.                                               |

- [ ] **Step 1: Write the failing tests** in `test/core.test.js`:

```js
const blockPose = (store, side) => {
  const s = VB.buildScript(store, { step: 0, weServe: false, scenario: 'attack', side });
  return { pose: s.poses[s.stages.findIndex(x => x.id === 'block')], slots: s.slots };
};
test('readDefence: the default defence reads as the old sentences did', () => {
  const st = VB.defaultStore();
  let { pose, slots } = blockPose(st, 'R');
  assert.deepEqual(VB.readDefence(pose, 'R'), { block: [slots.FM, slots.FR], tip: [slots.FL], left: [slots.BL], right: [slots.BR], deep: [slots.BM] });
  ({ pose, slots } = blockPose(st, 'L'));
  assert.deepEqual(VB.readDefence(pose, 'L'), { block: [slots.FL, slots.FM], tip: [slots.FR], left: [slots.BL], right: [slots.BR], deep: [slots.BM] });
  ({ pose, slots } = blockPose(st, 'C'));
  assert.deepEqual(VB.readDefence(pose, 'C'), { block: [slots.FL, slots.FM], tip: [slots.FR], left: [slots.BL], right: [slots.BR], deep: [slots.BM] });
});
test('readDefence follows a moved puck, and every player lands in exactly one group', () => {
  // move defR.FL to [3.0, 0.5]: block has three; move defR.FM and defR.FR to y 2.0: block is empty, tip has them;
  // move defR.BL to [1.0, 8.5] (deeper than BM): BL is deep, BM goes to left or right by x.
  // For each case assert the six court ids appear once across the five groups.
});
```

Add a browser check (Task 2's section can be `plans.mjs`):

- "defence: the sentence under the court follows a dragged defender". In editor mode, open their attack from zone 4, scrub to the block stage, read `#rallyText`, and drag the FL puck to the net (y ≈ 0.5).
- The text must now name three blockers, and must not include the "takes the tip" sentence for that player.
- [ ] **Step 2: Run and see them fail.** Run: `npm test`. Expected: FAIL, `readDefence` is not a function.
- [ ] **Step 3: Implement** `VB.readDefence`, `callName`, the new `stageText` branch and the texts.
  - Remove `explain.block`, `explain.blockOwn` and `VB.hasOwnDefence`.
  - Update `test/fixtures/texts.json` through the `add-text` skill.
- [ ] **Step 4: Run the gates.** Run: `npm test && npm run lint && npm run build && npm run render && node test/check-results.mjs`. Expected: all pass.
- [ ] **Step 5: Commit.** For example `feat: the defence sentence is written from where the pucks stand`, ending `Refs #53`.

---

### Task 3: Block calls in the Rally sheet

**Files:**

- Modify: `src/app/sheets/Rally.tsx`, `src/app/text.ts` (the "not the plan's call" lead), `src/app/court/drag.ts` (the saved hint for call keys), `src/app/i18n/{en,it}/rally.ts`, `src/app/i18n/{en,it}/verdict.ts`, `test/fixtures/texts.json`
- Test: browser checks in a new section `test/browser/calls.mjs`, registered in `SECTIONS` in `test/render.mjs`

**Interfaces:**

- **Consumes:** `VB.planCall`, `VB.shownCall`, `VB.useCall`, `Script.call`, `Script.planCall` (Task 1); `callName` (Task 2).
- **Produces, in `Rally.tsx`,** when `cur().scenario === 'attack'`, under the "Attack from" field:
  - `<Field label={t('rally.call')}>` with `<Chips act="call" …>` over `store.calls` ids.
    - The label is `callName(c, i)`, plus `' · ' + t('rally.callPlan')` on the chip for `cur().planCall`.
    - `on` = the id is `cur().call`.
    - `pick` = `edit(d => { d.view.call = id === cur().planCall ? null : id; })`, the same unguarded view edit as the side pick.
  - `<p class="muted" id="callNote">` with the shown call's note, when there is one.
  - A `<Btn act="useCall">`, only when `canEdit() && cur().call !== cur().planCall`.
    - Its label is `t('rally.useCall', { side: t('rally.side.' + cur().side), plan: planName(VB.openPlan(store)) })`.
    - Its click is `editSetup(d => { VB.useCall(d, side, id); d.view.call = null; }, 'details', 'plan')`.
- **Produces, in `stageText` for `'block'`:** when `cur.call !== cur.planCall`, the text starts with `t('rally.explain.def.notPlan', { plan: planName(openPlan), call: callName(planCall) })`.
- **Produces, at drag end on a call key:** `showHint(t('verdict.hint.savedCall', { call: callName(shown) }), 2200)` in place of `savedP`.
- **Copy:**

| key                         | en                                            | it                                                  |
| --------------------------- | --------------------------------------------- | --------------------------------------------------- |
| `rally.call`                | Block call                                    | Chiamata a muro                                     |
| `rally.callPlan`            | plan                                          | piano                                               |
| `rally.useCall`             | Use against {side} in {plan}                  | Usa contro {side} in {plan}                         |
| `rally.explain.def.notPlan` | Not the plan's call: {plan} uses {call} here. | Non è la chiamata del piano: {plan} qui usa {call}. |
| `verdict.hint.savedCall`    | Saved in {call}, for every plan.              | Salvato in {call}, per tutti i piani.               |

- [ ] **Step 1: Write the failing browser checks** in `test/browser/calls.mjs`, at 360 px, starting from a store with two calls (c1 standard and c2 "1" with `defR.FL` moved) and the open plan using c2 against R:
  - **"calls: their attack opens on the plan's call, marked plan"**: the `call` chips show the two names, and the c2 chip text ends with `· plan`. `aria-pressed` is on c2, and `#rallyText` starts with the zone-4 opening.
  - **"calls: another call says it isn't the plan's, and Use against makes it the plan's"**:
    - Tap c1: `#rallyText` starts with the notPlan sentence. The FL puck moves to the default `defR.FL`.
    - Tap `useCall`: the saved plan has `use.R === 'c1'`, the mark moves to c1, and the notPlan sentence is gone.
  - **"calls: a side change or a plan change shows the plan's call again"**: pick c1, change the side to L and back to R: c2 is on.
  - **"calls: in player view the chips switch but nothing else changes"**:
    - Load the store with `player: true`. The chips switch, `useCall` is absent, and the note shows.
    - Dragging FL in the block stage shows `verdict.hint.player`, and the saved call is unchanged.
  - **"calls: dragging a defender saves it in the call on screen"**: in editor mode with c1 on screen, drag BR. The saved `calls[0].def['defR.BR']` exists, `calls[0].at === today`, and the hint is `savedCall` with c1's name.
- [ ] **Step 2: Run and see them fail.** Run: `npm run build && npm run render`. Expected: the five new checks FAIL (and are NOT LISTED until added to `test/browser-checks.json`).
- [ ] **Step 3: Implement** the Interfaces above, and add the texts through the `add-text` skill.
- [ ] **Step 4: Run the gates.** Run: `npm test && npm run lint && npm run build && npm run render && node test/check-results.mjs`. Expected: all pass.
- [ ] **Step 5: Commit.** For example `feat(ui): pick a block call in the Rally sheet; the plan's call is marked`, ending `Refs #53`.

---

### Task 4: Managing calls in the Team sheet

**Files:**

- Modify: `src/app/sheets/Team.tsx`, `src/app/i18n/{en,it}/team.ts`, `test/fixtures/texts.json`, `README.md` (one feature line)
- Test: browser checks in `test/browser/calls.mjs`

**Interfaces:**

- **Consumes:** `VB.addCall`, `VB.removeCall`, `VB.renameCall`, `VB.setCallNote`, `VB.nextCallName`, `VB.CALLS_MAX`, `VB.CALL_NOTE_MAX`, `VB.shownCall` (Task 1); `callName` (Task 2); `armed` from `actions.ts`.
- **Produces, a "Block calls" section** in `Team.tsx` right after the plans section, inside `Show when={!store.player}` (it is hidden in player view, which sees names and notes in the Rally sheet). It contains:
  - `<h3>{t('team.calls.title')}</h3>`.
  - A select `#callPick` listing `callName(c, i)`. Its value is the shown call (`VB.shownCall(store, store.view.side, store.view.call).id`), and choosing sets `view.call` through `viewChange(…, 'rally')`, with `null` when it is the plan's call.
  - A text input `#callNameInput` with `maxlength` = `VB.PLAN_NAME_MAX`, saved on change with `editSetup(d => VB.renameCall(d, id, v), 'quiet', 'call')`.
  - A textarea `#callNoteInput` with `maxlength` = `VB.CALL_NOTE_MAX`, saved on change with `editSetup(d => VB.setCallNote(d, id, v), 'quiet', 'call')`. Its placeholder is `t('team.calls.notePlaceholder')`.
  - `<Btn act="newCall">`, disabled when `store.calls.length >= VB.CALLS_MAX`. Its click runs `editSetup(d => VB.addCall(d, VB.nextCallName(d, t('team.calls.base')), today()), 'rally')`.
  - `<Btn act="removeCall">`, armed with `'removeCall:' + id` (the same pattern as `removePlan`). Its label is `app.confirm` while armed; it is disabled when there is one call. The second tap runs `editSetup(d => VB.removeCall(d, id), 'rally')`.
  - `<p class="muted" id="callsFull">` with `t('team.calls.full')` when the cap is reached.
- **Copy:**

| key                          | en                                         | it                                                             |
| ---------------------------- | ------------------------------------------ | -------------------------------------------------------------- |
| `team.calls.title`           | Block calls                                | Chiamate a muro                                                |
| `team.calls.name`            | Name                                       | Nome                                                           |
| `team.calls.note`            | Note                                       | Nota                                                           |
| `team.calls.notePlaceholder` | Why the players behind stand where they do | Perché chi è dietro si mette lì                                |
| `team.calls.add`             | New call                                   | Nuova chiamata                                                 |
| `team.calls.remove`          | Delete call                                | Elimina chiamata                                               |
| `team.calls.full`            | Up to 8 calls: delete one to add another.  | Al massimo 8 chiamate: eliminane una per aggiungerne un'altra. |

The README line: "Block calls: the team's calls (0, 1, 5…) with where everyone stands against each attack; each plan picks its call."

- [ ] **Step 1: Write the failing browser checks** in `test/browser/calls.mjs`:
  - **"calls: New call copies the one on screen, is named Call 2, and can be renamed and noted"**:
    - The saved `calls[1]` has the copied def and the name `Call 2`.
    - After renaming it to "1" and typing a note, the Rally chips show "1" and `#callNote` shows the note.
  - **"calls: delete needs a second tap, is off for the last call, and the plan using it falls back"**:
    - Delete c2 while the open plan uses it against R.
    - The saved plan has no `use.R`, the Rally sheet shows the standard call marked plan, and there are no page errors.
  - **"calls: at 8 calls New call is off and says why"**.
  - **"calls: a link dated before a call was edited here says it's older"** (Review Focus 5):
    - The board has `from: 0`, plans with `at: D`, and a call with `at: D + 1`.
    - Open a team link dated D. The banner ends with the older sentence dated D + 1.
  - **"calls: player view shows no Block calls section"**.
- [ ] **Step 2: Run and see them fail.** Run: `npm run build && npm run render`. Expected: the new checks FAIL.
- [ ] **Step 3: Implement** the section, the texts (through the `add-text` skill) and the README line.
- [ ] **Step 4: Run the gates.** Run: `npm test && npm run lint && npm run build && npm run render && node test/check-results.mjs`. Expected: all pass.
- [ ] **Step 5: Commit.** For example `feat(ui): add, rename, note and delete block calls in the Team sheet`, ending `Refs #53`.
