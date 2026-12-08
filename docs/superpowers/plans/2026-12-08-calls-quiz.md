# Quiz on block calls Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add quiz questions about their attack: where a player stands on a named block call, or on the call a named plan uses. They mix with today's whistle questions.

**Architecture:**

- **Core** (`src/core/setup.js`, next to today's quiz): `quizQuestion` gains a `kinds` argument and draws call and plan questions. `quizCheck` scores them against the block stage of `VB.buildScript` with their attack, so the right spot is the one the Rally sheet draws.
- **App:** while a calls question is open, the engine shows that script frozen at the block stage. The Quiz sheet gets a "Questions" choice. The question and answer texts come from one helper in `text.ts`.

**Tech Stack:** SolidJS 2, plain-JS core typed by `src/core.d.ts`, node:test, Playwright browser suite (`test/render.mjs`, `test/browser/*.mjs`, `test/browser-checks.json`), Biome.

**Spec:** `docs/superpowers/specs/2026-12-08-calls-quiz-design.md`, issue #55.

## Global Constraints

- **Right answers.** A calls answer is right within `VB.QUIZ_RADIUS` (1.0 m) of the asked player's spot in the **block** stage (stage index 1, id `'block'`) of their attack. The overlap rule doesn't apply: `legal: true`, `state: null`, `faults: []`.
- **Plan questions:**
  - They are only drawn for a plan and side where `plan.use[side]` is the id of an existing call.
  - Their text names the plan and never the call.
  - Their answer always says which call the plan uses against that side.
- **"Questions" setting.**
  - Values: `'whistle' | 'calls' | 'both'`. The default in the app is `'both'`, and the core default when the argument is left out is `'whistle'`.
  - It is device only, kept in `ui.quiz` like "Ask about". It is not in the store or in codes, and there is no new store or code version.
- **Mix.** With `'both'`, half the questions are whistle questions. Among calls questions, half are plan questions when any plan question is possible.
- **Whistle questions** behave exactly as today, including the overlap check and `clampWhistle`.
- **Texts.** Every new or changed text exists in English and Italian. Follow the `add-text` skill, and regenerate the golden file with its script, never by hand.
- **Browser checks.** Every new browser check is listed in `test/browser-checks.json`. Follow the `add-browser-check` skill.
- **Code.** No new dependencies. TypeScript in `src/app`, and JS with JSDoc in `src/core`, typed by `src/core.d.ts` and checked by `npm test`.

## Review Focus

1. **"Ask about" set to a player who sits out some rotations** (L, MB1, MB2) with calls questions: the question must ask about a player on court in that rotation and phase. Test in Task 1.
2. **A plan whose `use[side]` names a deleted call:** the side gives no plan questions. Test in Task 1.
3. **Placing the puck during a calls question:** it must never write a spot into a call, in player view or in editor mode. A browser check in Task 3 compares the calls before and after.
4. **Leaving the quiz during a calls question:** the board returns to the store's rally (its scenario and all pucks), not to their attack at the block. Browser check in Task 3.
5. **"Next question" during calls:** it doesn't repeat the same question twice in a row. Today's repeat guard compares step, phase and player only, so it must also compare kind, side and call. Test in Task 2, through `sameQuestion`.

---

### Task 1: Core: calls and plan questions, and their check

**Files:**

- Modify: `src/core/setup.js` (the quiz block near `VB.quizQuestion` / `VB.quizCheck`)
- Modify: `src/core.d.ts` (`QuizQuestion` near line 197, `Core` quiz members near line 273)
- Test: `test/core.test.js` (after "quiz on our serve under the 2025-28 rule")

**Interfaces:**

- Produces, in `core.d.ts`:

  ```ts
  export type QuizKind = 'whistle' | 'call' | 'plan';
  export type QuizKinds = 'whistle' | 'calls' | 'both';
  export interface QuizQuestion {
    kind?: QuizKind; // missing = 'whistle'
    step: number;
    weServe: boolean;
    id: Id;
    side?: Side; // call and plan questions
    call?: string; // call and plan questions: the call checked against
    plan?: string; // plan questions: the plan's id
  }
  // in Core:
  quizQuestion(store: Store, rnd: () => number, who: string, kinds?: QuizKinds): QuizQuestion;
  quizCheck(store: Store, q: QuizQuestion, p: Pt): QuizResult;
  quizPlanChoices(store: Pick<Store, 'calls' | 'plans'>): { plan: string; side: Side; call: string }[];
  clampQuiz(L: Lineup, q: QuizQuestion, p: Pt): Pt;
  sameQuestion(a: QuizQuestion | null, b: QuizQuestion): boolean;
  ```
- Behaviour:
  - Whistle questions now carry `kind: 'whistle'`. With `kinds` left out or `'whistle'`, `quizQuestion` consumes `rnd` exactly as today: draw the kind only on the other paths.
  - `quizPlanChoices` goes through plans in order, then sides `R`, `C`, `L`, and returns an entry where `use[side]` is an existing call id.
  - `clampQuiz`: a whistle question uses `VB.clampWhistle(L, q.id, p)`; the others use `VB.clampAnchor('defR.FL', p)`, which clamps like a defence spot.
  - `sameQuestion`: true when kind (missing = whistle), step, weServe, id, side, call and plan are all equal; false when `a` is null.

- [ ] **Step 1: Write the failing tests**

```js
test('calls questions ask about a player on court, on a call of the team, against one of their attacks', () => {
  const rnd = rng(5),
    store = VB.defaultStore();
  VB.addCall(store, '1', 1); // a second call
  const kinds = new Set(),
    sides = new Set(),
    calls = new Set();
  for (let i = 0; i < 300; i++) {
    const q = VB.quizQuestion(store, rnd, 'any', 'calls');
    assert.equal(q.kind, 'call'); // no plan has a choice yet
    assert.ok(VB.lineup(q.step, q.weServe, store.set).court.includes(q.id), JSON.stringify(q));
    assert.ok(store.calls.some(c => c.id === q.call));
    kinds.add(q.kind);
    sides.add(q.side);
    calls.add(q.call);
  }
  assert.deepEqual([...sides].sort(), ['C', 'L', 'R']);
  assert.equal(calls.size, 2);
  for (let i = 0; i < 100; i++) {
    const q = VB.quizQuestion(store, rnd, 'L', 'calls');
    assert.equal(q.id, 'L');
    assert.ok(VB.lineup(q.step, q.weServe, store.set).liberoIn);
  }
});

test('plan questions only come from a plan and side with a choice of an existing call', () => {
  const rnd = rng(7),
    store = VB.defaultStore();
  const second = VB.addCall(store, '1', 1);
  VB.useCall(store, 'R', second.id); // the open plan uses it against their zone 4
  store.plans[0].use.C = 'c9'; // a call that is gone: no plan question against the quick
  assert.deepEqual(VB.quizPlanChoices(store), [{ plan: store.plans[0].id, side: 'R', call: second.id }]);
  let plan = 0,
    call = 0;
  for (let i = 0; i < 400; i++) {
    const q = VB.quizQuestion(store, rnd, 'any', 'calls');
    if (q.kind === 'plan') {
      plan++;
      assert.deepEqual([q.plan, q.side, q.call], [store.plans[0].id, 'R', second.id]);
    } else call++;
  }
  assert.ok(plan > 120 && call > 120, `about half each: ${plan}/${call}`);
});

test('"both" mixes whistle and calls questions; left out, the quiz asks only at the whistle', () => {
  const rnd = rng(9),
    store = VB.defaultStore(),
    seen = { whistle: 0, call: 0 };
  for (let i = 0; i < 300; i++) seen[VB.quizQuestion(store, rnd, 'any', 'both').kind]++;
  assert.ok(seen.whistle > 100 && seen.call > 100, JSON.stringify(seen));
  for (let i = 0; i < 50; i++) assert.equal(VB.quizQuestion(store, rnd, 'any').kind, 'whistle');
});

test('a calls answer is right within a metre of the call spot the Rally sheet draws, and no rule applies', () => {
  const store = VB.defaultStore();
  const L = VB.lineup(2, false, store.set),
    id = VB.slots(L, store.set).FL;
  store.calls[0].def['defR.FL'] = [2, 1];
  const q = { kind: 'call', step: 2, weServe: false, id, side: 'R', call: store.calls[0].id };
  let r = VB.quizCheck(store, q, [2, 1]);
  assert.deepEqual([r.ok, r.legal, r.state, r.dist, r.faults.length], [true, true, null, 0, 0]);
  assert.deepEqual(r.target, [2, 1]);
  assert.deepEqual(r.target, VB.buildScript(store, { step: 2, weServe: false, scenario: 'attack', side: 'R', call: q.call }).poses[1][id].p);
  r = VB.quizCheck(store, q, [2, 1.9]);
  assert.deepEqual([r.ok, r.dist], [true, 0.9]);
  r = VB.quizCheck(store, q, [2, 2.2]);
  assert.deepEqual([r.ok, r.legal], [false, true]);
  // the call checked is the question's, not the plan's or the one on screen
  store.view.call = null;
  const other = { ...q, call: 'c-missing' }; // an unknown id falls back like the Rally sheet does
  assert.deepEqual(
    VB.quizCheck(store, other, [2, 1]).target,
    VB.buildScript(store, { step: 2, weServe: false, scenario: 'attack', side: 'R', call: 'c-missing' }).poses[1][id].p
  );
});

test('a calls answer is clamped like a defence spot, a whistle answer as today', () => {
  const store = VB.defaultStore(),
    L = VB.lineup(0, false, store.set);
  const far = [40, 40];
  assert.deepEqual(VB.clampQuiz(L, { kind: 'call', step: 0, weServe: false, id: 'S', side: 'R', call: 'c1' }, far), VB.clampAnchor('defR.FL', far));
  assert.deepEqual(VB.clampQuiz(L, { step: 0, weServe: false, id: 'S' }, far), VB.clampWhistle(L, 'S', far));
});

test('sameQuestion tells questions apart by kind, side and call as well', () => {
  const a = { kind: 'call', step: 1, weServe: true, id: 'S', side: 'R', call: 'c1' };
  assert.ok(VB.sameQuestion(a, { ...a }));
  assert.ok(!VB.sameQuestion(a, { ...a, side: 'C' }));
  assert.ok(!VB.sameQuestion(a, { ...a, call: 'c2' }));
  assert.ok(!VB.sameQuestion(null, a));
  assert.ok(VB.sameQuestion({ step: 1, weServe: true, id: 'S' }, { kind: 'whistle', step: 1, weServe: true, id: 'S' }));
});
```

- [ ] **Step 2: Run the tests and check that they fail**

Run: `node --test test/core.test.js`
Expected: the six new tests FAIL (`quizPlanChoices`, `clampQuiz` and `sameQuestion` are not functions, and `kind` is undefined). Every other test passes.

- [ ] **Step 3: Implement in `src/core/setup.js` and type in `src/core.d.ts`**

`quizQuestion`:

- Draw the kind first, only when `kinds` is `'calls'` or `'both'`.
- Then reuse the existing 400-try loop over step and weServe for the player.
- For a call question, draw `side` from `['R','C','L']` and `call` from `store.calls`.
- For a plan question, draw one entry of `quizPlanChoices`.

`quizCheck` with kind `call`/`plan`:

- The target is `VB.buildScript(store, { step, weServe, scenario: 'attack', side, call }).poses[1][id].p`.
- `placed = VB.clampQuiz(L, q, p)` and `dist = VB.round2(hypot)`.
- `ok = dist <= QUIZ_RADIUS + 1e-9`, with `legal: true, state: null, faults: []`.

The whistle path doesn't change.

- [ ] **Step 4: Run the tests and check that they pass**

Run: `npm test`
Expected: all tests pass, including the earlier quiz tests, unchanged. tsc passes on `core.d.ts`.

- [ ] **Step 5: Commit**

```bash
git add src/core/setup.js src/core.d.ts test/core.test.js
git commit -m "feat(core): quiz questions about block calls and each plan's choice of call"
```

---

### Task 2: App: the frozen block, the "Questions" choice, the texts

**Files:**

- Modify: `src/app/types.ts` (`QuizState`: add `kinds: QuizKinds`)
- Modify: `src/app/uiState.ts` (default `kinds: 'both'`)
- Modify: `src/app/engine.ts` (`view()`; `resetTimeline`)
- Modify: `src/app/actions.ts` (`quizNext`)
- Modify: `src/app/court/drag.ts` (the three `clampWhistle` calls for `key === 'quiz'`)
- Modify: `src/app/court/quizKeys.ts` (its `clampWhistle` call)
- Modify: `src/app/court/draw.ts` (`infoModel`'s quiz branch)
- Modify: `src/app/text.ts` (add `quizAsk`)
- Modify: `src/app/sheets/Quiz.tsx` (the "Questions" select; the question through `quizAsk`)
- Modify: `src/app/i18n/{en,it}/quiz.ts`, `test/fixtures/texts.json` (via the add-text script), `test/i18n.test.js` only if a counted text is added (none planned)
- Modify: the existing browser checks that rely on whistle questions (see Step 6)

**Interfaces:**

- Consumes (Task 1): `QuizKinds`, `QuizQuestion` with `kind/side/call/plan`, `VB.quizQuestion(store, rnd, who, kinds)`, `VB.clampQuiz(L, q, p)`, `VB.sameQuestion(a, b)`.
- Produces:
  - `quizAsk(q: QuizQuestion): string` in `text.ts`;
  - `resetTimeline(at?: number)` in `engine.ts` (0 is the default);
  - the `#quizKinds` select in the Quiz sheet, with option values `whistle`, `calls` and `both`.

- [ ] **Step 1: Add the texts** (add-text skill)

The English copy is fixed here. The Italian follows the add-text rules and the terms the board already uses (`rally.call` is "Chiamata a muro").

```ts
intro: 'The board hides everyone and asks where one player stands. It checks the answer against your saved formations and block calls.',
kinds: 'Questions',
kind: { whistle: 'At the whistle', calls: 'Block calls', both: 'Both' },
// one whole text per side, as rally.useCall: the side labels are capitalised chip labels
qCall: {
  R: '{rot}, {phase}: they attack from their zone 4 and the MB calls {call}. Where does {name} stand?',
  C: '{rot}, {phase}: they attack on the quick and the MB calls {call}. Where does {name} stand?',
  L: '{rot}, {phase}: they attack from their zone 2 and the MB calls {call}. Where does {name} stand?'
},
qPlan: {
  R: '{rot}, {phase}, plan {plan}: they attack from their zone 4. Where does {name} stand?',
  C: '{rot}, {phase}, plan {plan}: they attack on the quick. Where does {name} stand?',
  L: '{rot}, {phase}, plan {plan}: they attack from their zone 2. Where does {name} stand?'
},
planCall: { R: '{plan} uses {call} against their zone 4.', C: '{plan} uses {call} against their quick.', L: '{plan} uses {call} against their zone 2.' },
farCall: "Not quite: the team's spot is {dist} m away. It is the dashed circle.",
```

Then run `node .claude/skills/add-text/update-golden.mjs`. It must list exactly these keys, plus `quiz.intro` as changed.

- [ ] **Step 2: Wire the state and the engine**
  - `ui.quiz.kinds` defaults to `'both'`.
  - `view()`: a quiz question whose kind isn't whistle returns `{ step, weServe, scenario: 'attack', side, call }`. A whistle question returns what it returns today.
  - `resetTimeline(at = 0)` sets `tl.t = at`.
  - `quizNext`:
    - passes `ui.quiz.kinds` to `VB.quizQuestion`;
    - uses `VB.sameQuestion(prev, q)` in its retry loop;
    - calls `resetTimeline(q.kind && q.kind !== 'whistle' ? 1 : 0)`. Index 1 is the block stage of their attack.
  - `drag.ts` and `quizKeys.ts` call `VB.clampQuiz(L, ui.quiz.q!, at)` wherever they now call `clampWhistle` for the quiz puck.

- [ ] **Step 3: The texts on screen**
  - `quizAsk(q)` in `text.ts`:
    - a whistle question gives `quiz.q`, as today;
    - a call question gives `quiz.qCall.<side>`, where `call` is `callNameOf(q.call)`;
    - a plan question gives `quiz.qPlan.<side>`, where `plan` is `planName` of the plan whose id is `q.plan`.
  - `Quiz.tsx` (`#quizQ`) and `infoModel` (its `ask`) both use `quizAsk`.
  - In `infoModel`, a calls result works like this:
    - right: `quiz.ok`;
    - wrong: `quiz.farCall`;
    - a plan question then adds a space and `quiz.planCall.<side>` (plan name, `callNameOf(q.call)`), whether the answer is right or wrong.

    The fault branch only applies to whistle questions (calls results are always legal).

- [ ] **Step 4: The "Questions" choice**

In `Quiz.tsx`, before "Ask about", add `<Field label={t('quiz.kinds')}>` with a `<select id="quizKinds">`. It has the same shape as `#quizWho`: options `whistle`, `calls` and `both`, labelled `quiz.kind.*`, and it writes `ui.quiz.kinds`.

- [ ] **Step 5: Run the checks**

Run: `npm test && npm run lint && npm run build && node test/render.mjs placeholders`
Expected: all unit tests pass, lint reports 0 errors, and no `{placeholder}` is left on screen in either language.

- [ ] **Step 6: Keep the existing browser checks deterministic**

The default is now Both. Every existing check that starts the quiz and relies on a whistle question (`quiz.mjs`, `quiz-keyboard.mjs`, `player.mjs`, `resize.mjs`, `text-fits.mjs`, `contrast.mjs`, `placeholders.mjs`; grep for `quizStart`) must first pick "At the whistle" in `#quizKinds`. If a check doesn't care about the kind, leave it alone.

Run: `node test/render.mjs` then `node test/check-results.mjs`
Expected: every listed check passes, with none missing and none unlisted.

- [ ] **Step 7: Commit**

```bash
git add -A src/app test/fixtures/texts.json test/browser
git commit -m "feat(ui): calls questions in the quiz, frozen at the block, with a Questions choice"
```

---

### Task 3: Browser checks for calls questions, and the README

**Files:**

- Create: `test/browser/quiz-calls.mjs` (a section, registered in `SECTIONS` in `test/render.mjs`)
- Modify: `test/browser-checks.json`
- Modify: `README.md` (the quiz line, line 21)

**Interfaces:**

- Consumes: `#quizKinds`, `#quizQ`, `#quizResult`, `[data-act="quizStart|quizCheck|quizNext|quizStop"]`, the `.ghost` circle, and the `lib.mjs` helpers (`open`, `mapper`, `puck`, `check`, `near`) as `quiz.mjs` uses them.

- [ ] **Step 1: Write the section** (add-browser-check skill)

Set up the board through the app the way `calls.mjs` does: two calls named "0" and "1", and the open plan named "vs Team A" using "1" against their zone 4. Then choose "Block calls" and start. Checks, each one `check(...)` line:

- `quiz calls: the question names the side, the call and the player, and only the asked puck is shown`. `#quizQ` contains "their zone" or "quick", plus "calls" or "plan". One puck is visible.
- `quiz calls: the court shows their attack at the block, with the ball at their hitter`. Read the ball's position and check it is near `[8.0, -0.5]`, `[3.8, -0.5]` or `[1.0, -0.5]`, matching the side the question names.
- `quiz calls: a puck placed on the call's spot is right`:
  - read the target from a first wrong answer's ghost circle, or work it out with the Rally sheet's spot on a fresh copy of the store;
  - go to the next question until there is a call question;
  - place the puck on the target and check: `#quizResult` reads right (en "Right").
- `quiz calls: a puck 3 m away is wrong, and the dashed circle shows the team's spot`. There is one `.ghost`, and the result text contains "Not quite".
- `quiz calls: a plan question names the plan, never the call, and the answer says which call the plan uses`. Press Next, at most 40 times, until `#quizQ` contains "vs Team A". Then:
  - `#quizQ` doesn't contain `calls 1`;
  - after Check, the result contains "vs Team A uses 1 against their zone 4.".
- `quiz calls: answering never changes a call's spots`. Compare `JSON.stringify` of the calls in `localStorage` before the first question and after the last answer.
- `quiz calls: leaving the quiz brings back the board as it was`. Every on-court puck is shown, and the Rally sheet's scenario is the one before the quiz.
- `quiz calls: in player view, calls questions work and change nothing`. Open the same board in player view (as `player.mjs` does), choose "Block calls", start, answer one question, and check that there's a verdict and the stored calls are unchanged.
- `quiz calls: no script errors`.

- [ ] **Step 2: Register and list**

Add the section to `SECTIONS` in `test/render.mjs`. List every new check name in `test/browser-checks.json`, as the add-browser-check skill says.

- [ ] **Step 3: README**

Change line 21 to: `- **A quiz** that asks where a player stands, at the whistle or on a block call, to learn the rotations and the calls by heart.`

- [ ] **Step 4: Run everything**

Run: `npm test && npm run lint && npm run build && node test/render.mjs && node test/check-results.mjs`
Expected: all unit tests pass, lint reports 0 errors, and every listed browser check passes, with none missing and none unlisted.

- [ ] **Step 5: Commit**

```bash
git add test/browser/quiz-calls.mjs test/render.mjs test/browser-checks.json README.md
git commit -m "test(browser): calls questions in the quiz, in editor and player view"
```
