// Browser checks: player view, where the setup can be watched but not changed.
import path from 'node:path';
import { format } from '../../src/app/i18n/catalogs.ts';
import { shots, check, sleep, open, puck, state, saved, dragPuckTo } from './lib.mjs';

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

  await whoAreYou();
}

// "Who are you?": a device choice, allowed in player view. The chosen spot's puck gets a ring and the quiz starts with it.
async function whoAreYou() {
  const { page, errors } = await open({ w: 360, h: 640, dpr: 3, mobile: true, store: { ...player, names: { OH2: 'Marta' } } });
  await page.tap('#tab-team');
  await sleep(450);
  if (await page.$('#meWho')) await page.selectOption('#meWho', 'OH2');
  await sleep(300);
  const chosen = await page.evaluate(() => document.getElementById('meWho')?.value ?? null);
  await page.tap('#tab-team'); // close the sheet
  await sleep(450);
  // which pucks are marked, and how the OH2 ring reads against the court (WCAG 1.4.11: 3:1 for a graphic that carries meaning)
  const marks = () =>
    page.evaluate(() => {
      const lum = s => {
        const [r, g, b] = s
          .match(/[\d.]+/g)
          .slice(0, 3)
          .map(v => {
            v /= 255;
            return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
          });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const g = document.querySelector('#court g.puck[data-id="OH2"]'),
        ring = g.querySelector('.me-ring');
      const a = lum(ring ? getComputedStyle(ring).stroke : 'rgb(0,0,0)'),
        b = lum(getComputedStyle(document.querySelector('#court .c-court')).fill);
      return {
        marked: [...document.querySelectorAll('#court g.puck[data-me="true"]')].map(e => e.dataset.id),
        shown: g.getAttribute('display') !== 'none',
        ring: ring ? +ring.getAttribute('opacity') * +getComputedStyle(ring).opacity : 0,
        // its inner edge clears the passer/hitter ring at its thickest (stroke 9), so the two never merge
        clear: ring ? +ring.getAttribute('r') - +ring.getAttribute('stroke-width') / 2 - (+g.querySelector('.puck-ring').getAttribute('r') + 4.5) : -1,
        contrast: +((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)).toFixed(2)
      };
    });
  const seen = [];
  for (const dark of [false, true]) {
    await page.emulateMedia({ colorScheme: dark ? 'dark' : 'light' });
    for (const rot of ['S1', 'S4']) {
      await page.evaluate(r => [...document.querySelectorAll('#rots button')].find(b => b.textContent === r).click(), rot);
      await sleep(900);
      seen.push({ dark, rot, ...(await marks()) });
    }
  }
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.screenshot({ path: path.join(shots, 'phone-me-dark.png') });
  await page.emulateMedia({ colorScheme: 'light' });
  await sleep(100);
  await page.screenshot({ path: path.join(shots, 'phone-me.png') });
  check(
    'who are you: the chosen player’s puck has a ring in every rotation, in light and dark',
    chosen === 'OH2' &&
      seen.length === 4 &&
      seen.every(s => s.shown && s.marked.length === 1 && s.marked[0] === 'OH2' && s.ring === 1 && s.clear > 0 && s.contrast >= 3),
    { chosen, seen }
  );

  /* ----- the quiz asks about you first ----- */
  await page.tap('#tab-quiz');
  await sleep(450);
  const about = await page.evaluate(() => document.getElementById('quizWho').value);
  await page.tap('[data-act="quizStart"]');
  await sleep(500);
  const q = await page.evaluate(() => document.getElementById('quizQ')?.textContent ?? '');
  check('who are you: the quiz asks about you first', about === 'OH2' && q.includes('Marta'), { about, q });
  await page.tap('[data-act="quizStop"]');
  await sleep(450);

  /* ----- a reload keeps it ----- */
  await page.reload();
  await page.waitForSelector('#court g.puck');
  await sleep(600);
  const st = await saved(page);
  const after = await marks();
  await page.tap('#tab-quiz');
  await sleep(450);
  const aboutAfter = await page.evaluate(() => document.getElementById('quizWho').value);
  await page.tap('#tab-team');
  await sleep(450);
  const pick = await page.evaluate(() => document.getElementById('meWho')?.value ?? null);
  check(
    'who are you: a reload keeps it',
    st.me === 'OH2' && st.player === true && pick === 'OH2' && aboutAfter === 'OH2' && after.marked.join() === 'OH2' && after.ring > 0 && errors.length === 0,
    { me: st.me, pick, aboutAfter, after, errors }
  );
}
