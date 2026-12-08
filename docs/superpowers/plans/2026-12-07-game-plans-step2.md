# Game plans, step 2: the player view — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The owner sends a view-only "link for the team"; a teammate who opens it gets the plans read-only (player view), says who they are, and sees their own puck stand out, while switching plans, rotations, the rally, the quiz and the score still work.

**Architecture:** Three device-only fields join the saved store (`player`, `me`, `from`); the `vrb2` code gains one trailing flag for view-only links. Every setup write already goes through `editSetup` (step 1); it gets a `canEdit()` guard, and the few changes a player may still make (switching plans, the lines toggle, loading a link, who they are) go through a sibling `viewChange` with no guard. The quiz's freezing checks are renamed `frozen()` so the two modes stay distinct.

**Tech Stack:** SolidJS 2, plain-JS core with JSDoc types checked against `src/core.d.ts`, node:test, Playwright browser suite, Biome.

**Spec:** `docs/superpowers/specs/2026-12-07-game-plans-design.md`, section "Step 2: the player view" (and the anti-goals). Step 1 is merged (#49).

## Global Constraints

- Branch `feat/51-player-view` linked to its GitHub issue (assignee mlpl1; Problem / Proposal / Acceptance criteria; area labels; Feature type); draft PR with "Closes #51". Pushing needs the owner's go-ahead. Commit email mikee.lapo@gmail.com; commit messages end with `Refs #51`; no Co-Authored-By or "Generated with" lines.
- Every text in English and Italian through the `add-text` skill; every browser check through the `add-browser-check` skill.
- `vrb1` codes and step-1 `vrb2` codes keep decoding; `test/fixtures/setup-v1.json` is never regenerated; `ANCHOR_KEYS` append-only.
- "Player view" is the user-facing name for player mode (English "Player view", Italian "Vista giocatore").
- The "me" highlight is a shape (a ring), never colour alone, and must pass the existing `contrast` section in light and dark.
- Done for each task: `npm test` and `npm run lint` pass; `npm run build && npm run render && node test/check-results.mjs` prints "all listed and passing".

## Review Focus

1. A teammate in player view must not be able to change any setup by any route: drag, keyboard nudge, Rally lane buttons, Team sheet fields, resets. → Task 2, unit test "editSetup does nothing in player view" and the browser check on dragging; Task 4 browser check on the Team sheet.
2. A newer link from the owner must keep who the teammate is and, when a plan with the same name exists, the plan they had open. → Task 1 unit test "applying a setup keeps me and the open plan by name"; Task 4 browser check.
3. A board saved before step 2 (no `player`/`me`/`from`) must load as an editor board with nobody highlighted. → Task 1 unit test "a store saved by step 1 loads with player view off".
4. The quiz must stay frozen as today (no play, scrub, keys or arrows) while player view must not freeze anything. → Task 2 keeps every quiz check under `frozen()`; the existing quiz sections must pass unchanged; Task 2 browser check "rotations, scenarios and playing the rally still work".
5. An older link must say so before replacing newer plans, and loading it must still work. → Task 4 browser check.

---

### Task 1: Store fields and the view-only flag in the code

**Files:**

- Modify: `src/core/setup.js` (`defaultStore`, `sanitizeStore`, `encode`/`encodeSetup`, `decodeSetup`, `applySetup`), `src/core.d.ts` (`Store`, `Setup`, `encodeSetup`)
- Test: `test/core.test.js`, `test/state.test.js`

**Interfaces:**

- Produces:
  - `Store` gains `player: boolean` (default `false`), `me: Id | null` (default `null`), `from: number` (default `0`, the share day of the plans last loaded). All three are device-only: `encodeSetup` never writes `me` or `from`.
  - `sanitizeStore`: `player` kept only if `=== true`; `me` kept only if in `VB.IDS`; `from` an int in `[0, 1e6]` else `0`. A store without these fields (saved by step 1) gets the defaults.
  - `VB.encodeSetup(store: Store, day = 0, player = false): string` appends one element after `day`: `player ? 1 : 0`.
  - `Setup` gains `player: boolean`; `decodeSetup` sets it to `p[7] === 1` for version 2 and `false` for version 1 (a step-1 code has no element 7: `false`).
  - `VB.applySetup(store, setup)`: as today, plus `store.player = setup.player`, `store.from = setup.day`; `store.me` is left alone; the open plan becomes the incoming plan with the same `name` as the store's open plan before loading, if there is one, else `setup.plan`.
  - `VB.sameSetup` unchanged (ignores day, open plan and the flag).

- [ ] **Step 1: Write the failing tests** in `test/core.test.js`:

```js
test('a view-only code carries the flag; an owner code and a version 1 code do not', () => {
  const store = randomSetup(rng(21));
  assert.equal(VB.decodeSetup(VB.encodeSetup(store, 20500, true)).setup.player, true);
  assert.equal(VB.decodeSetup(VB.encodeSetup(store, 20500)).setup.player, false);
  assert.equal(VB.decodeSetup(V1.code).setup.player, false);
});
test('applying a setup keeps me and the open plan by name, and records the share day', () => {
  const owner = VB.defaultStore();
  VB.renamePlan(owner, 'p1', 'vs Team A');
  VB.addPlan(owner, 'Training', 1);
  const mine = VB.defaultStore();
  mine.me = 'OH2';
  VB.applySetup(mine, VB.decodeSetup(VB.encodeSetup(owner, 20500, true)).setup);
  assert.equal(mine.player, true);
  assert.equal(mine.from, 20500);
  VB.choosePlan(mine, mine.plans.find(p => p.name === 'vs Team A').id);
  VB.addPlan(owner, 'Final', 2); // the owner's newer link opens 'Final'
  VB.applySetup(mine, VB.decodeSetup(VB.encodeSetup(owner, 20501, true)).setup);
  assert.equal(mine.me, 'OH2');
  assert.equal(VB.openPlan(mine).name, 'vs Team A');
  assert.equal(mine.from, 20501);
});
test('a store saved by step 1 loads with player view off and nobody highlighted', () => {
  const s = VB.sanitizeStore({ v: 2, plans: [{ id: 'p1', name: '', at: 0, def: {}, lanes: {} }], plan: 'p1' });
  assert.equal(s.player, false);
  assert.equal(s.me, null);
  assert.equal(s.from, 0);
  const junk = VB.sanitizeStore({ v: 2, plans: [], player: 'yes', me: 'ZZ', from: -3 });
  assert.deepEqual([junk.player, junk.me, junk.from], [false, null, 0]);
});
```

Update the round-trip test's expectation (`{ ...setupOf(store), day: 20500 }` gains `player: false`) (the forward-compatibility test needs no change: its extra elements now follow element 7).

- [ ] **Step 2: Run** `node --conditions=browser --test test/core.test.js`. Expected: the three new tests FAIL.
- [ ] **Step 3: Implement** the fields, the flag and `applySetup`; update `src/core.d.ts`.
- [ ] **Step 4: Run** `npm test && npm run lint`, then the browser gate. Expected: all pass.
- [ ] **Step 5: Commit** `feat(core): device-only player fields and a view-only flag in the setup code`.

### Task 2: `canEdit` and `frozen`; the setup can't be changed in player view

**Files:**

- Modify: `src/app/edit.ts`, `src/app/uiState.ts`, the quiz read sites (`src/app/Transport.tsx:22,61`, `src/app/App.tsx:54`, `src/app/engine.ts:140,151,165`, `src/app/court/draw.ts:79,108`, `src/app/Verdict.tsx:18`, `src/app/Controls.tsx:21`, `src/app/keyboard.ts:20`, `src/app/court/Court.tsx:118,122`, `src/app/actions.ts:79,104`), `src/app/court/drag.ts` (drag start), `src/app/sheets/Rally.tsx` (lane editor and reset row), `src/app/sheets/Team.tsx` (`#planPick` and the lines toggle use `viewChange`), `src/app/hash.ts` (`doImport` uses `viewChange`), `src/app/i18n/{en,it}/verdict.ts`
- Create: `test/browser/player.mjs` (new section `player`)
- Test: `test/state.test.js`

**Interfaces:**

- Consumes: `store.player` (Task 1).
- Produces:
  - `frozen(): boolean` in `uiState.ts` — the quiz is on. Every listed read of `ui.quiz.on` that freezes the board reads `frozen()` instead; the two writes in `actions.ts` (`u.quiz.on = …`) stay.
  - `canEdit(): boolean` in `edit.ts` — `!ui.quiz.on && !store.player`.
  - `editSetup(fn, how, plan?)` returns without changing anything when `!canEdit()`.
  - `viewChange(fn: (d: Store) => void, how: 'rally' | 'details' | 'quiet'): void` in `edit.ts` — `editSetup`'s follow-ups with no guard and no plan stamp. Used by: plan switching (`#planPick`), the lines toggle, `doImport`, and (Task 3) who you are.
  - Drag start (`drag.ts`, the non-quiz branch): when `store.player`, show `t('verdict.hint.player')` and start no drag.
  - Rally sheet: when `!canEdit()`, the attack-lanes editor (the heading, the context line and the per-attacker lane segments) and the reset row are not rendered; "Set goes to" chips, the lines toggle and the texts stay.
- Exact copy: `verdict.hint.player` en `'Player view: spots can’t be moved.'`, it `'Vista giocatore: i posti non si possono spostare.'`

- [ ] **Step 1: Write the failing tests.** In `test/state.test.js`:

```js
test('editSetup does nothing in player view; viewChange still works', async () => {
  globalThis.requestAnimationFrame ??= () => 0;
  const { editSetup, viewChange } = await import('../src/app/edit.ts');
  globalThis.localStorage = memory();
  loadStore();
  mutate(d => {
    d.player = true;
  });
  editSetup(d => {
    d.names.S = 'Marta';
  }, 'quiet');
  editSetup(d => VB.setAnchor(d, 'defR.BL', [1, 9]), 'details', true);
  assert.equal(store.names.S, undefined);
  assert.deepEqual(VB.openPlan(snapshot()).def, {});
  viewChange(d => {
    d.set.lines = false;
  }, 'quiet');
  assert.equal(store.set.lines, false);
});
```

In `test/browser/player.mjs` (add-browser-check skill; seed the store through the page's init script as `test/browser/plans.mjs` does with `opts.store`, using a v2 store with `player: true`):

1. `'player view: a puck can’t be dragged to a new spot, and the board says why'` — at the block stage, drag the zone-5 defender; expect the saved open plan's `def` unchanged and the hint text on screen.
2. `'player view: rotations, scenarios and playing the rally still work'` — tap a rotation button, "They attack", play; expect the stage title to change and the transport not inert.
3. `'player view: the Rally sheet shows who gets the set but no lane editor or resets'`.

- [ ] **Step 2: Run** the unit test and `npm run build && node test/render.mjs player`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test && npm run lint`, then the full browser gate (the quiz sections must pass unchanged).
- [ ] **Step 5: Commit** `feat: setup edits are refused in player view; the quiz freezes through one check`.

### Task 3: Who are you, and your puck's ring

**Files:**

- Modify: `src/app/sheets/Team.tsx` (a "Who are you?" field), `src/app/court/Court.tsx` (a ring element per puck), `src/app/court/draw.ts` (show it for `store.me`), `src/app/main.tsx` or `src/app/state.ts` (quiz default after load), `src/app/i18n/{en,it}/team.ts`, the CSS for the ring (where `.puck-ring` is styled)
- Test: `test/browser/player.mjs`

**Interfaces:**

- Consumes: `store.me` (Task 1), `viewChange` (Task 2).
- Produces:
  - `<select id="meWho">` labelled `t('team.me.title')`, options `t('team.me.none')` (value `''`) and the 7 ids shown as the Quiz sheet does (`name (code)` or the role name); change → `viewChange(d => { d.me = v || null; }, 'quiet')` and `ui.quiz.who = v || 'any'`. Shown in both modes, with the muted note `t('team.me.note')`.
  - After `loadStore()` at start-up, `ui.quiz.who` is `store.me ?? 'any'`.
  - Each puck `<g>` gets a ring element drawn outside the disc and the existing passer/hitter ring, visible whenever the puck is on court and `id === store.me`; the `<g>` carries `data-me="true"` then. Look is the builder's call within the Global Constraints (shape, not colour; light and dark).
- Exact copy: `team.me` en `{ title: 'Who are you?', none: 'Nobody in particular', note: 'Your puck gets a ring, and the quiz asks about you first.' }`, it `{ title: 'Chi sei?', none: 'Nessuno in particolare', note: 'La tua pedina ha un anello e il quiz chiede prima di te.' }`

- [ ] **Step 1: Write the failing browser checks** in `test/browser/player.mjs`:
  1. `'who are you: the chosen player’s puck has a ring in every rotation, in light and dark'` — choose OH2 in `#meWho`; for rotations S1 and S4, and in dark scheme, the OH2 puck has `data-me` and its ring is visible (opacity > 0); no other puck has `data-me`.
  2. `'who are you: the quiz asks about you first'` — open the Quiz sheet; `#quizWho` is OH2; start; the question names OH2's name or role.
  3. `'who are you: a reload keeps it'`.
- [ ] **Step 2: Run** `npm run build && node test/render.mjs player`. Expected: the three FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test && npm run lint`, then the full browser gate (`contrast`, `sizes`, `text fits` included).
- [ ] **Step 5: Commit** `feat(ui): pick who you are; your puck gets a ring and the quiz starts with you`.

### Task 4: The link for the team, the banner, and the Team sheet in player view

**Files:**

- Modify: `src/app/sheets/Team.tsx`, `src/app/App.tsx` (banner text), `src/app/hash.ts` (nothing more than Task 2 unless needed), `src/app/i18n/{en,it}/team.ts`, `README.md` (one line on the link for the team)
- Test: `test/browser/player.mjs`

**Interfaces:**

- Consumes: `encodeSetup(store, day, player)`, `Setup.player`, `store.from` (Task 1); `canEdit`, `viewChange` (Task 2); `today()`, `planName`, `dayText`, `listOf`, `armed`.
- Produces:
  - **Share block** (editor only): a `Btn act="teamLink"` labelled `t('team.player.teamLink')` with the note `t('team.player.teamLinkText')`. It copies `location.origin + location.pathname + '#' + VB.encodeSetup(store, today(), true)` to the clipboard and shows `t('team.player.copied')`; if the clipboard refuses, it sets `location.hash` to the code (and `ui.hashSeen`, as "Put it in the link" does) and shows `t('team.player.copyFail')`.
  - **Banner** (`#bannerText`): when `ui.pending.day > 0`, `t('team.fromLink.plans', { plans: listOf(ui.pending.plans.map(planName)), date: dayText(ui.pending.day) })`, otherwise today's `t('team.fromLink.found')`; when `store.from > 0 && ui.pending.day > 0 && ui.pending.day < store.from`, followed by `' ' + t('team.fromLink.older', { date: dayText(store.from) })`.
  - **Team sheet in player view** (`store.player`): shows `#playerNote` with `t('team.player.mode')` and, when `store.from > 0`, `t('team.player.from', { date: dayText(store.from) })`; the Game plans picker `#planPick` only (no name input, New or Delete); "Who are you?" (Task 3); the Load box; `Btn act="leavePlayer"` labelled `t('team.player.leave')` (`t('app.confirm')` while armed via `armed('leavePlayer')`) with the muted note `t('team.player.leaveNote')`, which on the second tap runs `viewChange(d => { d.player = false; }, 'quiet')`. It hides: the names grid, libero and serve settings, the share block and the reset button.
- Exact copy:
  - `team.player` en `{ teamLink: 'Link for the team', teamLinkText: 'A view-only link: teammates see the plans and their spots but can’t change them.', copied: 'Link copied. Paste it in the team chat.', copyFail: 'The page address now carries the link for the team. Copy it from the browser.', mode: 'Player view: the plans are read-only.', from: 'Plans from {date}', leave: 'Leave player view', leaveNote: 'You can then change your own copy. Nothing goes back to the team.' }`
  - it `{ teamLink: 'Link per la squadra', teamLinkText: 'Un link di sola lettura: la squadra vede i piani e i propri posti ma non può modificarli.', copied: 'Link copiato. Incollalo nella chat di squadra.', copyFail: "L'indirizzo della pagina ora contiene il link per la squadra. Copialo dal browser.", mode: 'Vista giocatore: i piani sono in sola lettura.', from: 'Piani del {date}', leave: 'Esci dalla vista giocatore', leaveNote: 'Poi potrai modificare la tua copia. Nulla torna alla squadra.' }`
  - `team.fromLink.plans` en `"This link carries the team's plans: {plans}, shared {date}."`, it `'Questo link contiene i piani della squadra: {plans}, condivisi il {date}.'`; `team.fromLink.older` en `'It is older than the plans you have (from {date}).'`, it `'È più vecchio dei piani che hai (del {date}).'`

- [ ] **Step 1: Write the failing browser checks** in `test/browser/player.mjs` (load links at phone width: issue #50 covers the banner at laptop width):
  1. `'team link: opened in a fresh browser, the banner names the plans and the day, and loading it turns on player view'` — the owner names a plan, copies the team link (grant clipboard permission, or read `location.hash` on the fallback path); a new context opens it; `#bannerText` contains the plan name; `#bannerLoad`; saved `player === true`.
  2. `'player view: the Team sheet offers plans, who you are and leaving, and no editing'` — `#planPick`, `#meWho`, `[data-act="leavePlayer"]` present; no `[data-name]` inputs, no `#planNameInput`, no `#shareCode`, no `[data-act="resetAll"]`.
  3. `'player view: a newer link keeps who you are and the open plan'`.
  4. `'player view: leaving it, after a second tap, lets spots be moved again'`.
  5. `'team link: an older link says so in the banner, and still loads'` — seed `from` later than the link's day.
- [ ] **Step 2: Run** `npm run build && node test/render.mjs player`. Expected: the five FAIL.
- [ ] **Step 3: Implement**, and add one README line about the link for the team in the feature list.
- [ ] **Step 4: Run** `npm test && npm run lint`, then the full browser gate.
- [ ] **Step 5: Commit** `feat(ui): a view-only link for the team; player view in the Team sheet and the banner`.

### After the last task

- [ ] PR description: what changed, checks, decisions; mark ready once the owner has seen it.
