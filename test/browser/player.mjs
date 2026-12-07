// Browser checks: player view, where the setup can be watched but not changed.
import { format } from '../../src/app/i18n/catalogs.ts';
import { check, sleep, open, puck, state, saved, dragPuckTo } from './lib.mjs';

const T = (k, p) => format('en', k, p);

// a saved board in player view, as a v2 store
const player = {
  v: 2,
  lang: null,
  names: {},
  set: { serveMode: 'free', liberoZone: 5, libero: true, lines: true },
  wf: {},
  pat: {},
  plans: [{ id: 'p1', name: '', at: 0, def: {}, lanes: {} }],
  plan: 'p1',
  player: true,
  me: null,
  from: 0,
  view: { scenario: 'start', side: 'R', setTo: 'OH', passer: null }
};

export default async function () {
  const { page, errors } = await open({ w: 360, h: 640, dpr: 3, mobile: true, store: player });
  const openPlan = st => st.plans.find(p => p.id === st.plan);
  const hint = () => page.evaluate(() => document.getElementById('stageText').textContent);

  /* ----- a puck can't be moved ----- */
  await page.tap('#scen button[data-scen="attack"]');
  await sleep(900);
  await page.tap('#btnNext');
  await sleep(1200);
  const atBlock = (await state(page)).title === T('rally.stage.block');
  const before = (await puck(page, 'L')).p;
  await dragPuckTo(page, 'L', [before[0] - 1.4, before[1] + 1.2]);
  const said = await hint();
  const after = (await puck(page, 'L')).p;
  const st = await saved(page);
  check(
    'player view: a puck can’t be dragged to a new spot, and the board says why',
    atBlock &&
      said === T('verdict.hint.player') &&
      Math.abs(after[0] - before[0]) < 0.05 &&
      Math.abs(after[1] - before[1]) < 0.05 &&
      Object.keys(openPlan(st).def).length === 0 &&
      Object.keys(st.pat).length === 0,
    { atBlock, said, before, after, def: openPlan(st).def }
  );

  /* ----- rotations, scenarios and playing still work ----- */
  const first = await state(page);
  await page.tap('#rots button:nth-child(2)');
  await sleep(900);
  const rotated = await state(page);
  await page.tap('#scen button[data-scen="start"]');
  await sleep(900);
  const start = await state(page);
  await page.tap('#btnPlay');
  await sleep(1500);
  const playing = await state(page);
  const inert = await page.evaluate(() => !!document.querySelector('.transport')?.hasAttribute('inert'));
  check(
    'player view: rotations, scenarios and playing the rally still work',
    rotated.rot === 1 && first.rot !== 1 && start.title !== first.title && !inert && playing.scrub !== start.scrub,
    { first: first.rot, rotated: rotated.rot, inert, scrub: [start.scrub, playing.scrub], titles: [first.title, start.title] }
  );

  /* ----- the Rally sheet ----- */
  await page.tap('#scen button[data-scen="attack"]');
  await sleep(900);
  await page.tap('#tab-rally');
  await sleep(450);
  const sheet = await page.evaluate(() => ({
    setTo: !!document.querySelector('[data-act="setTo"]'),
    lane: !!document.querySelector('[data-act="lane"]'),
    resets: ['resetW', 'resetP', 'resetL'].some(a => document.querySelector(`[data-act="${a}"]`)),
    lines: !!document.querySelector('[data-act="lines"]'),
    heading: document.querySelector('.sheet.open h3')?.textContent ?? null
  }));
  check(
    'player view: the Rally sheet shows who gets the set but no lane editor or resets',
    sheet.setTo && sheet.lines && !sheet.lane && !sheet.resets && sheet.heading === null && errors.length === 0,
    { sheet, errors }
  );
}
