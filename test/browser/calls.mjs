// Browser checks: block calls in the Rally sheet. Their attack opens on the plan's call, the chips switch it (in player
// view too), the board says when the call on screen isn't the plan's, and a drag saves into the call on screen.
import VB from '../../src/core.js';
import { format } from '../../src/app/i18n/catalogs.ts';
import { check, sleep, open, puck, state, saved, near, dragPuckTo } from './lib.mjs';

const T = (k, p) => format('en', k, p);
const MOVED = [2.2, 4.4]; // where call "1" puts the front-left defender against their zone 4 (default: defR.FL)
const NOTE = 'The block takes the line.';
const PLAN = 'vs Team A';

// a team with two calls: the standard one, and "1" with the front-left defender moved; the open plan uses "1" against
// their zone 4. A second plan uses the standard call everywhere.
const board = (player = false) => ({
  ...VB.defaultStore(),
  calls: [
    { id: 'c1', name: '', note: '', at: 0, def: {} },
    { id: 'c2', name: '1', note: NOTE, at: 0, def: { 'defR.FL': MOVED } }
  ],
  plans: [
    { id: 'p1', name: PLAN, at: 0, use: { R: 'c2' }, lanes: {} },
    { id: 'p2', name: 'Final', at: 0, use: {}, lanes: {} }
  ],
  plan: 'p1',
  player
});
const C1 = T('rally.callDefault'),
  C2 = '1';
const notPlan = T('rally.explain.def.notPlan', { plan: PLAN, call: C2 });

// the call chips and what goes with them; every read is safe when they are missing
const callsOn = page =>
  page.evaluate(() => {
    const chips = [...document.querySelectorAll('[data-act="call"]')];
    return {
      names: chips.map(b => b.textContent),
      on: chips.filter(b => b.getAttribute('aria-pressed') === 'true').map(b => b.dataset.v),
      note: document.getElementById('callNote')?.textContent ?? null,
      use: document.querySelector('[data-act="useCall"]')?.textContent ?? null,
      text: document.getElementById('rallyText')?.textContent ?? ''
    };
  });
const tapIf = async (page, sel, wait = 900) => {
  await page.tap(sel, { timeout: 1000 }).catch(() => {});
  await sleep(wait);
};
const chip = (page, id) => tapIf(page, `[data-act="call"][data-v="${id}"]`);

// a fresh board on their zone-4 attack, at the block, with the Rally sheet open
async function atBlock(player = false) {
  const o = await open({ w: 360, h: 640, dpr: 3, mobile: true, store: board(player) });
  await tapIf(o.page, '#scen button[data-scen="attack"]');
  await tapIf(o.page, '#btnNext', 1200);
  const s = await state(o.page);
  // which puck stands on a defence spot: built here from the same store, rotation and serve the page shows
  const script = VB.buildScript(board(player), { step: s.rot, weServe: s.serve, scenario: 'attack', side: 'R' });
  const block = script.poses[script.stages.findIndex(x => x.id === 'block')];
  const idOf = key => Object.keys(block).find(id => block[id].key === key);
  await tapIf(o.page, '#tab-rally', 450);
  return { ...o, block: s.title === T('rally.stage.block'), FL: idOf('defR.FL'), BR: idOf('defR.BR') };
}
const closeSheet = page => tapIf(page, '.sheet.open [data-act="close"]', 450);

export default async function () {
  /* ----- their attack opens on the plan's call ----- */
  {
    const { page, errors, block } = await atBlock();
    const c = await callsOn(page);
    check(
      'calls: their attack opens on the plan’s call, marked plan',
      block &&
        c.names.length === 2 &&
        c.names[0] === C1 &&
        c.names[1] === C2 + ' · ' + T('rally.callPlan') &&
        c.on.join() === 'c2' &&
        c.note === NOTE &&
        c.use === null &&
        c.text.startsWith(T('rally.explain.def.open.R')) &&
        errors.length === 0,
      { block, ...c, errors }
    );
  }

  /* ----- another call says it isn't the plan's; "Use against" makes it the plan's ----- */
  {
    const { page, errors, block, FL } = await atBlock();
    const before = (await puck(page, FL)).p;
    await chip(page, 'c1');
    const other = await callsOn(page);
    const after = (await puck(page, FL)).p;
    const strip = (await state(page)).text; // the line under the court says it too, with the sheet out of the way
    const want = T('rally.useCall', { side: T('rally.side.R'), plan: PLAN });
    await tapIf(page, '[data-act="useCall"]');
    await sleep(300); // the board saves 200 ms after a change
    const used = await callsOn(page);
    const st = await saved(page);
    check(
      'calls: another call says it isn’t the plan’s, and Use against makes it the plan’s',
      block &&
        near(before, MOVED, 0.05) &&
        other.on.join() === 'c1' &&
        other.text.startsWith(notPlan) &&
        strip.startsWith(notPlan) &&
        other.note === null &&
        near(after, VB.ANCHORS['defR.FL'], 0.05) &&
        other.use === want &&
        st.plans.find(p => p.id === st.plan)?.use.R === 'c1' &&
        used.on.join() === 'c1' &&
        used.names[0] === C1 + ' · ' + T('rally.callPlan') &&
        used.names[1] === C2 &&
        !used.text.includes(notPlan) &&
        used.use === null &&
        errors.length === 0,
      { block, FL, before, after, other, strip, want, used, use: st.plans.find(p => p.id === st.plan)?.use, errors }
    );
  }

  /* ----- a side change or a plan change shows the plan's call again ----- */
  {
    const { page, errors, block } = await atBlock();
    await chip(page, 'c1');
    const picked = (await callsOn(page)).on.join();
    await tapIf(page, '[data-act="side"][data-v="L"]');
    await tapIf(page, '[data-act="side"][data-v="R"]');
    const side = (await callsOn(page)).on.join();
    await chip(page, 'c1');
    const again = (await callsOn(page)).on.join();
    await tapIf(page, '#tab-team', 450);
    await page.selectOption('#planPick', 'p2', { timeout: 1000 }).catch(() => {});
    await sleep(600);
    await page.selectOption('#planPick', 'p1', { timeout: 1000 }).catch(() => {});
    await sleep(600);
    await tapIf(page, '#tab-rally', 450);
    const plan = (await callsOn(page)).on.join();
    check(
      'calls: a side change or a plan change shows the plan’s call again',
      block && picked === 'c1' && side === 'c2' && again === 'c1' && plan === 'c2' && errors.length === 0,
      { block, picked, side, again, plan, errors }
    );
  }

  /* ----- player view: the chips switch, nothing else changes ----- */
  {
    const { page, errors, block, FL } = await atBlock(true);
    const first = await callsOn(page);
    await chip(page, 'c1');
    const other = await callsOn(page);
    await chip(page, 'c2');
    const back = await callsOn(page);
    await closeSheet(page);
    const before = (await puck(page, FL)).p;
    await dragPuckTo(page, FL, [before[0] + 1.2, before[1] + 1.2]);
    const said = (await state(page)).text;
    const after = (await puck(page, FL)).p;
    await sleep(300);
    const st = await saved(page);
    check(
      'calls: in player view the chips switch but nothing else changes',
      block &&
        first.on.join() === 'c2' &&
        first.note === NOTE &&
        first.use === null &&
        other.on.join() === 'c1' &&
        other.text.startsWith(notPlan) &&
        other.use === null &&
        back.on.join() === 'c2' &&
        said === T('verdict.hint.player') &&
        near(after, before, 0.05) &&
        JSON.stringify(st.calls) === JSON.stringify(board(true).calls) &&
        st.plans.find(p => p.id === st.plan)?.use.R === 'c2' &&
        errors.length === 0,
      { block, first, other, back, said, before, after, calls: st.calls, errors }
    );
  }

  /* ----- a drag saves into the call on screen, for every plan ----- */
  {
    const { page, errors, block, BR } = await atBlock();
    await chip(page, 'c1');
    const picked = (await callsOn(page)).on.join();
    await closeSheet(page);
    const before = (await puck(page, BR)).p;
    await dragPuckTo(page, BR, [before[0] - 0.8, before[1] + 1.4]);
    const said = (await state(page)).text;
    await sleep(300);
    const st = await saved(page);
    const day = await page.evaluate(() => Math.floor(Date.now() / 86400000));
    check(
      'calls: dragging a defender saves it in the call on screen',
      block &&
        picked === 'c1' &&
        near(before, VB.ANCHORS['defR.BR'], 0.05) &&
        !!st.calls[0].def['defR.BR'] &&
        st.calls[0].at === day &&
        !st.calls[1].def['defR.BR'] &&
        st.calls[1].at === 0 &&
        said === T('verdict.hint.savedCall', { call: C1 }) &&
        errors.length === 0,
      { block, picked, BR, before, calls: st.calls, day, said, errors }
    );
  }
}
