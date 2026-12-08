// Browser checks: quiz questions about block calls, in the editor and in player view.
import VB from '../../src/core.js';
import { format } from '../../src/app/i18n/catalogs.ts';
import { check, sleep, open, mapper, state, saved, near } from './lib.mjs';

const T = (k, p) => format('en', k, p);
const PLAN = 'vs Team A';
const TRIES = 40; // Next at most this many times to reach the kind a check needs
const SEED = 7; // the contexts seed Math.random, so the same questions come up every run and the search is deterministic

// call "1" moves every defender against their zone 4, so whoever is asked, its spot is far from call "0"'s
const MOVED = {
  'defR.FL': [1.0, 1.5],
  'defR.FM': [4.0, 3.5],
  'defR.FR': [8.6, 2.5],
  'defR.BL': [4.0, 7.5],
  'defR.BM': [1.0, 8.4],
  'defR.BR': [5.5, 5.2]
};

// two calls, "0" (the standard one) and "1" (front-left defender moved); the open plan uses "1" against their zone 4
const board = (player = false) => ({
  ...VB.defaultStore(),
  calls: [
    { id: 'c1', name: '0', note: '', at: 0, def: {} },
    { id: 'c2', name: '1', note: '', at: 0, def: MOVED }
  ],
  plans: [{ id: 'p1', name: PLAN, at: 0, use: { R: 'c2' }, lanes: {} }],
  plan: 'p1',
  player
});

// where the ball stands for each side of their attack (their zone 4, the quick, their zone 2)
const BALL = { R: [8.0, -0.5], C: [3.8, -0.5], L: [1.0, -0.5] };
const sideOf = q => (/quick/.test(q) ? 'C' : /zone 2/.test(q) ? 'L' : /zone 4/.test(q) ? 'R' : null);

const read = page =>
  page.evaluate(() => {
    const shown = [...document.querySelectorAll('#court g.puck')].filter(g => g.getAttribute('display') !== 'none').map(g => g.dataset.id);
    const ball = document.getElementById('ball'),
      m = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(ball.getAttribute('transform') || '');
    return {
      q: document.getElementById('quizQ')?.textContent ?? '',
      res: document.getElementById('quizResult')?.textContent ?? null,
      shown,
      ballAt: m ? [+m[1] / 100, +m[2] / 100] : null,
      ballOpacity: +ball.getAttribute('opacity'),
      shadowOpacity: +document.querySelector('#court .ball-shadow').getAttribute('opacity'),
      ghosts: [...document.querySelectorAll('#court .ghost')].map(c => [+c.getAttribute('cx') / 100, +c.getAttribute('cy') / 100])
    };
  });
const tap = async (page, act, wait = 450) => {
  await page.tap(`[data-act="${act}"]`);
  await sleep(wait);
};
// Next until a question passes `want`; null when the bound runs out, so the check that needs it fails
// (Next only appears after a check, so each question passed over is answered, wrongly, first). Starts from the next question when this one is answered.
async function nextUntil(page, want, tries = TRIES) {
  if ((await read(page)).res) await tap(page, 'quizNext'); // an answered question is never the one asked for
  for (let i = 0; i < tries; i++) {
    const r = await read(page);
    if (want(r.q)) return r;
    await placeAt(page, [4.5, 5.0]);
    await tap(page, 'quizCheck');
    await tap(page, 'quizNext');
  }
  const r = await read(page);
  return want(r.q) ? r : null;
}
const isCall = q => !q.includes(PLAN); // in a calls-only quiz, a question is about a call or about the plan
const isPlan = q => q.includes(PLAN);
async function placeAt(page, p) {
  const m = await mapper(page),
    px = m.px(p);
  await page.touchscreen.tap(px.x, px.y);
  await sleep(300);
}
const startQuiz = async (page, kinds = 'calls') => {
  if (!(await page.isVisible('#quizKinds'))) await page.tap('#tab-quiz'); // leaving the quiz keeps its sheet open
  await sleep(350);
  await page.selectOption('#quizKinds', kinds);
  await tap(page, 'quizStart', 600);
};
// the spot the Rally sheet draws for the asked puck: the question's rotation and phase are read from its text, the puck
// from the court, the call from the text (a call question) or from the plan's choice (a plan question)
const targetOf = (r, standard = false) => {
  const side = sideOf(r.q),
    call = standard
      ? store0.calls[0].id
      : isPlan(r.q)
        ? store0.plans[0].use[side]
        : store0.calls.find(c => r.q.endsWith(`calls ${c.name}. Where does ${nameOfId(r.shown[0])} stand?`))?.id;
  for (let step = 0; step < 6; step++)
    for (const weServe of [true, false]) {
      const head = `${T('court.rotation', { z: VB.ROT_ZONES[step] })}, ${T(weServe ? 'court.phase.serve' : 'court.phase.recv')}`;
      if (r.q.startsWith(head + ':') || r.q.startsWith(head + ',')) {
        const p = VB.buildScript(store0, { step, weServe, scenario: 'attack', side, call }).poses[1][r.shown[0]]?.p;
        if (p) return [...p];
      }
    }
  return null;
};
const nameOfId = id => T(`player.code.${id}`);
const store0 = board();
const bad = p => [p[0], p[1] < 6 ? p[1] + 3 : p[1] - 3]; // 3 m from the spot, still on the court

export default async function () {
  const { ctx, page, errors } = await open({ w: 390, h: 740, dpr: 3, mobile: true, seed: SEED, store: store0 });
  const calls0 = JSON.stringify((await saved(page)).calls);
  await page.tap('#scen button[data-scen="free"]');
  await sleep(900);
  const shownNow = () =>
    page.evaluate(() => ({
      pucks: [...document.querySelectorAll('#court g.puck')]
        .filter(g => g.getAttribute('display') !== 'none')
        .map(g => g.dataset.id)
        .sort(),
      scen: document.querySelector('#scen [aria-pressed="true"]')?.dataset.scen,
      // what the court draws: where each visible puck stands, and the stage the strip names
      at: [...document.querySelectorAll('#court g.puck')]
        .filter(g => g.getAttribute('display') !== 'none')
        .map(g => g.dataset.id + g.getAttribute('transform'))
        .sort(),
      title: document.getElementById('stageTitle').textContent
    }));
  const before = { ...(await shownNow()), rot: (await state(page)).rot };
  await startQuiz(page);

  let r = await read(page);
  check(
    'quiz calls: the question names the side, the call and the player, and only the asked puck is shown',
    /their zone|quick/.test(r.q) && /calls|plan/.test(r.q) && r.shown.length === 1,
    r
  );
  const seen = [];
  for (const side of ['R', 'C', 'L']) {
    const x = await nextUntil(page, q => sideOf(q) === side);
    if (x) seen.push(x);
  }
  check(
    'quiz calls: the court shows their attack at the block, with the ball at their hitter',
    seen.length === 3 && seen.every(x => near(x.ballAt, BALL[sideOf(x.q)], 0.3)),
    seen.map(x => ({ q: x.q, side: sideOf(x.q), ball: x.ballAt }))
  );
  check(
    'quiz calls: the ball is shown at their hitter during a calls question',
    seen.length === 3 && seen.every(x => x.ballOpacity === 1 && x.shadowOpacity === 1),
    seen.map(x => ({ q: x.q, ball: x.ballOpacity, shadow: x.shadowOpacity }))
  );

  // a call question: the right spot, then a wrong one
  // always call "1" against their zone 4, so the spot is not the one call "0" gives the same player (asserted)
  const far = (t, std) => !!t && !!std && Math.hypot(t[0] - std[0], t[1] - std[1]) > 1.5;
  r = await nextUntil(page, q => /zone 4 and the MB calls 1\./.test(q));
  let target = r && targetOf(r);
  const std = r && targetOf(r, true);
  if (target) {
    await placeAt(page, target);
    await tap(page, 'quizCheck');
  }
  let a = await read(page);
  check("quiz calls: a puck placed on the call's spot is right", !!r && far(target, std) && /^Right/.test(a.res ?? ''), { q: r?.q, target, std, a });
  r = await nextUntil(page, isCall);
  target = r && targetOf(r);
  if (target) {
    await placeAt(page, bad(target));
    await tap(page, 'quizCheck');
  }
  a = await read(page);
  check(
    "quiz calls: a puck 3 m away is wrong, and the dashed circle shows the team's spot",
    !!r && !!target && a.ghosts.length === 1 && near(a.ghosts[0], target, 0.05) && /Not quite/.test(a.res ?? ''),
    { q: r?.q, target, a }
  );

  // a plan question
  r = await nextUntil(page, isPlan);
  let planA = null;
  const planSpot = r && targetOf(r),
    planStd = r && targetOf(r, true);
  if (planSpot) {
    await placeAt(page, planSpot);
    await tap(page, 'quizCheck');
    planA = await read(page);
  }
  const uses = T('quiz.planCall.R', { plan: PLAN, call: '1' });
  check(
    'quiz calls: a plan question names the plan, never the call, and the answer says which call the plan uses',
    !!r && r.q.includes(PLAN) && !r.q.includes('calls 1') && far(planSpot, planStd) && /^Right/.test(planA?.res ?? '') && planA.res.includes(uses),
    { q: r?.q, res: planA?.res, uses, planSpot, planStd }
  );
  // texts of both kinds, answered, read in full in English and then in Italian
  const texts = async page => {
    const out = [];
    for (const want of [isCall, isPlan]) {
      const q = await nextUntil(page, want);
      if (!q) return null;
      await placeAt(page, [4.5, 5.0]);
      await tap(page, 'quizCheck');
      const x = await read(page);
      out.push(x.q, x.res ?? '');
    }
    return out;
  };
  const en = await texts(page);
  const ita = await open({ w: 390, h: 740, dpr: 3, mobile: true, seed: SEED, store: { ...store0, lang: 'it' } });
  await startQuiz(ita.page);
  const it = (await state(ita.page)).lang === 'it' ? await texts(ita.page) : null;
  const itErrors = ita.errors;
  await ita.ctx.close();
  check(
    'quiz calls: calls question and answer texts read without placeholders in both languages',
    !!en &&
      !!it &&
      en.every(x => x && !x.includes('{')) &&
      it.every(x => x && !x.includes('{')) &&
      /Dove sta/.test(it[0]) &&
      /piano/.test(it[2]) &&
      !/Dove sta|piano/.test(en[0] + en[2]),
    { en, it }
  );
  const calls1 = JSON.stringify((await saved(page)).calls);
  check("quiz calls: answering never changes a call's spots", calls0 === calls1 && calls0.includes('8.4'), { calls0, calls1 });

  // leave the quiz: the board as it was
  await tap(page, 'quizStop', 700);
  const after = { ...(await shownNow()), rot: (await state(page)).rot };
  check(
    'quiz calls: leaving the quiz brings back the board as it was',
    before.pucks.length >= 6 &&
      before.at.length === before.pucks.length &&
      !!before.title &&
      JSON.stringify(before) === JSON.stringify(after) &&
      before.scen === 'free',
    { before, after }
  );

  // a whistle question hides the ball
  await startQuiz(page, 'whistle');
  const w = await read(page);
  check('quiz calls: the ball is hidden during a whistle question', w.ballOpacity === 0 && w.shadowOpacity === 0, w);
  await tap(page, 'quizStop', 700);

  await ctx.close();

  // player view: the same questions, nothing changes
  const pv = await open({ w: 390, h: 740, dpr: 3, mobile: true, seed: SEED, store: board(true) });
  const pCalls0 = JSON.stringify((await saved(pv.page)).calls);
  await startQuiz(pv.page);
  const pq = await nextUntil(pv.page, isCall);
  if (pq) {
    await placeAt(pv.page, [4.5, 5.0]);
    await tap(pv.page, 'quizCheck');
  }
  const pa = await read(pv.page);
  const st = await saved(pv.page);
  check('quiz calls: in player view, calls questions work and change nothing', !!pq && !!pa.res && st.player === true && JSON.stringify(st.calls) === pCalls0, {
    q: pq?.q,
    res: pa.res,
    player: st.player
  });
  const pvErrors = pv.errors;
  await pv.ctx.close();
  check('quiz calls: no script errors', errors.length + itErrors.length + pvErrors.length === 0, { errors, itErrors, pvErrors });

  // the court's plan label names the asked plan during a plan question about another plan
  const two = { ...board(), plans: [...board().plans, { id: 'p2', name: 'vs Team B', at: 0, use: { R: 'c2' }, lanes: {} }] };
  const lab = await open({ w: 390, h: 740, dpr: 3, mobile: true, seed: SEED, store: two });
  const label = () => lab.page.evaluate(() => document.getElementById('planName').dataset.name);
  const openLabel = await label();
  await startQuiz(lab.page);
  const other = await nextUntil(lab.page, q => q.includes('vs Team B'));
  const asked = await label();
  await tap(lab.page, 'quizStop', 700);
  const backLabel = await label();
  await lab.ctx.close();
  check(
    "quiz calls: the court's plan label names the asked plan during a plan question about another plan",
    openLabel === PLAN && !!other && asked === 'vs Team B' && backLabel === PLAN,
    { openLabel, q: other?.q, asked, backLabel }
  );
}
