// Browser checks: block calls in the Rally sheet. Their attack opens on the plan's call, the chips switch it (in player
// view too), the board says when the call on screen isn't the plan's, and a drag saves into the call on screen.
// In the Team sheet: a new call, its name and note, deleting one, the cap, and nothing of it in player view.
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
async function atBlock(player = false, store = board(player)) {
  const o = await open({ w: 360, h: 640, dpr: 3, mobile: true, store });
  await tapIf(o.page, '#scen button[data-scen="attack"]');
  await tapIf(o.page, '#btnNext', 1200);
  const s = await state(o.page);
  // which puck stands on a defence spot: built here from the same store, rotation and serve the page shows
  const script = VB.buildScript(store, { step: s.rot, weServe: s.serve, scenario: 'attack', side: 'R' });
  const block = script.poses[script.stages.findIndex(x => x.id === 'block')];
  const idOf = key => Object.keys(block).find(id => block[id].key === key);
  await tapIf(o.page, '#tab-rally', 450);
  return { ...o, block: s.title === T('rally.stage.block'), FL: idOf('defR.FL'), BR: idOf('defR.BR') };
}
const closeSheet = page => tapIf(page, '.sheet.open [data-act="close"]', 450);

// the Team sheet's Block calls section; every read is safe when it is missing
const callsSection = page =>
  page.evaluate(title => {
    const pick = document.getElementById('callPick'),
      btn = act => document.querySelector(`[data-act="${act}"]`);
    return {
      sheet: !!document.getElementById('planPick'),
      title: [...document.querySelectorAll('h3')].some(h => h.textContent === title),
      pick: pick?.value ?? null,
      options: pick ? [...pick.options].map(o => o.textContent) : [],
      name: document.getElementById('callNameInput')?.value ?? null,
      note: document.getElementById('callNoteInput')?.value ?? null,
      add: btn('newCall') ? { text: btn('newCall').textContent, off: btn('newCall').disabled } : null,
      remove: btn('removeCall') ? { text: btn('removeCall').textContent, off: btn('removeCall').disabled } : null,
      full: document.getElementById('callsFull')?.textContent ?? null
    };
  }, T('team.calls.title'));
const pickCall = async (page, id) => {
  await page.selectOption('#callPick', id, { timeout: 1000 }).catch(() => {});
  await sleep(600);
};
const typeIn = async (page, sel, text) => {
  await page.fill(sel, text, { timeout: 1000 }).catch(() => {});
  await sleep(300);
};
const call = (n, def = {}) => ({ id: 'c' + n, name: n === 1 ? '' : 'Call ' + n, note: '', at: 0, def });
const teamStore = (calls, extra = {}) => ({ ...VB.defaultStore(), calls, ...extra });
// a team link as the owner's board would build it, on a given day; days as the board writes them in English ("7 Dec")
const D = 20420;
const dayIn = (page, d) => page.evaluate(d => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(d * 86400000), d);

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
    const want = T('rally.useCall.R', { plan: PLAN });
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

  /* ----- Team sheet: a new call copies the one on screen, then gets a name and a note ----- */
  {
    const one = teamStore([call(1, { 'defR.FL': MOVED })]);
    const { page, errors, block } = await atBlock(false, one);
    await tapIf(page, '#tab-team', 450);
    const first = await callsSection(page);
    await tapIf(page, '[data-act="newCall"]');
    await sleep(300); // the board saves 200 ms after a change
    const made = await callsSection(page);
    const st = await saved(page);
    await typeIn(page, '#callNameInput', C2);
    await typeIn(page, '#callNoteInput', NOTE);
    const st2 = await saved(page);
    await tapIf(page, '#tab-rally', 450);
    const c = await callsOn(page);
    check(
      'calls: New call copies the one on screen, is named Call 2, and can be renamed and noted',
      block &&
        first.title &&
        first.pick === 'c1' &&
        first.add?.text === T('team.calls.add') &&
        first.add.off === false &&
        first.remove?.off === true &&
        st.calls.length === 2 &&
        st.calls[1].name === T('team.calls.base') + ' 2' &&
        JSON.stringify(st.calls[1].def) === JSON.stringify({ 'defR.FL': MOVED }) &&
        made.pick === st.calls[1].id &&
        made.options.join('|') === [C1 + ' · ' + T('rally.callPlan'), T('team.calls.base') + ' 2'].join('|') &&
        made.name === T('team.calls.base') + ' 2' &&
        st2.calls[1].name === C2 &&
        st2.calls[1].note === NOTE &&
        c.names.join('|') === [C1 + ' · ' + T('rally.callPlan'), C2].join('|') &&
        c.on.join() === st.calls[1].id &&
        c.note === NOTE &&
        errors.length === 0,
      { block, first, made, calls: st.calls, renamed: st2?.calls, c, errors }
    );
  }

  /* ----- Team sheet: from a rally start, a new call puts their attack with it on screen, so a drag edits it ----- */
  {
    const store = VB.defaultStore(); // the rally start on screen, one call
    const { page, errors } = await open({ w: 360, h: 640, dpr: 3, mobile: true, store });
    const scen = () => page.evaluate(() => document.querySelector('#scen button[aria-pressed="true"]')?.dataset.scen ?? null);
    const start = await scen();
    await tapIf(page, '#tab-team', 450);
    await tapIf(page, '[data-act="newCall"]');
    await closeSheet(page);
    await tapIf(page, '#btnNext', 1200); // scrub one moment on: base defence -> block
    const s = await state(page);
    const block = s.title === T('rally.stage.block');
    const shown = await scen();
    const script = VB.buildScript(store, { step: s.rot, weServe: s.serve, scenario: 'attack', side: 'R' });
    const pose = script.poses[script.stages.findIndex(x => x.id === 'block')];
    const BR = Object.keys(pose).find(id => pose[id].key === 'defR.BR');
    const before = (await puck(page, BR)).p;
    await dragPuckTo(page, BR, [before[0] - 0.8, before[1] + 1.4]);
    await sleep(300); // the board saves 200 ms after a change
    const st = await saved(page);
    check(
      'calls: from a rally start, New call shows their attack with it, and a drag saves into the new call',
      start === 'start' &&
        shown === 'attack' &&
        block &&
        st.calls.length === 2 &&
        !!st.calls[1].def['defR.BR'] &&
        JSON.stringify(st.calls[0].def) === JSON.stringify(store.calls[0].def) &&
        errors.length === 0,
      { start, shown, block, title: s.title, BR, before, calls: st?.calls, errors }
    );
  }

  /* ----- Team sheet: delete needs a second tap on the same call; the last call can't go ----- */
  {
    const { page, errors, block } = await atBlock();
    await tapIf(page, '#tab-team', 450);
    const shown = (await callsSection(page)).pick; // the plan's call against their zone 4
    await tapIf(page, '[data-act="removeCall"]');
    const armedText = (await callsSection(page)).remove?.text;
    await pickCall(page, 'c1');
    const otherText = (await callsSection(page)).remove?.text; // the confirm stays with the call it was asked for
    await tapIf(page, '[data-act="removeCall"]');
    await pickCall(page, 'c2');
    await tapIf(page, '[data-act="removeCall"]');
    await sleep(300);
    const kept = (await saved(page)).calls.length;
    await tapIf(page, '[data-act="removeCall"]');
    await sleep(300);
    const st = await saved(page);
    const left = await callsSection(page);
    await tapIf(page, '#tab-rally', 450);
    const c = await callsOn(page);
    check(
      'calls: delete needs a second tap, is off for the last call, and the plan using it falls back',
      block &&
        shown === 'c2' &&
        armedText === T('app.confirm') &&
        otherText === T('team.calls.remove') &&
        kept === 2 &&
        st.calls.length === 1 &&
        st.calls[0].id === 'c1' &&
        st.plans.find(p => p.id === st.plan)?.use.R === undefined &&
        left.remove?.off === true &&
        left.remove.text === T('team.calls.remove') &&
        c.names.join('|') === C1 + ' · ' + T('rally.callPlan') &&
        c.on.join() === 'c1' &&
        errors.length === 0,
      { block, shown, armedText, otherText, kept, calls: st.calls, use: st.plans.find(p => p.id === st.plan)?.use, left, c, errors }
    );
  }

  /* ----- Team sheet: the cap ----- */
  {
    const seven = teamStore([1, 2, 3, 4, 5, 6, 7].map(n => call(n)));
    const { page, errors } = await open({ w: 360, h: 640, dpr: 3, mobile: true, store: seven });
    await tapIf(page, '#tab-team', 450);
    const before = await callsSection(page);
    await tapIf(page, '[data-act="newCall"]');
    const full = await callsSection(page);
    await tapIf(page, '[data-act="newCall"]');
    await sleep(300);
    const st = await saved(page);
    check(
      'calls: at 8 calls New call is off and says why',
      before.add?.off === false &&
        before.full === null &&
        full.add?.off === true &&
        full.full === T('team.calls.full') &&
        full.options.length === VB.CALLS_MAX &&
        st.calls.length === VB.CALLS_MAX &&
        errors.length === 0,
      { before, full, calls: st?.calls.length, errors }
    );
  }

  /* ----- a link older than a call changed on this board says so ----- */
  {
    const plans = [{ id: 'p1', name: PLAN, at: D, use: {}, lanes: {} }];
    const here = teamStore([{ ...call(1), at: D + 1 }], { plans, plan: 'p1', from: 0 });
    const link = VB.encodeSetup({ ...VB.defaultStore(), plans: [{ id: 'a', name: PLAN, at: 0, use: {}, lanes: {} }], plan: 'a' }, D, true);
    const { page, errors } = await open({ w: 360, h: 640, dpr: 3, mobile: true, store: here }, link);
    const told = await page.evaluate(() => {
      const b = document.getElementById('banner');
      return b && !b.hidden ? document.getElementById('bannerText').textContent : null;
    });
    const want = T('team.fromLink.plans', { plans: PLAN, date: await dayIn(page, D) }) + ' ' + T('team.fromLink.older', { date: await dayIn(page, D + 1) });
    check('calls: a link dated before a call was edited here says it’s older', told === want && errors.length === 0, { told, want, errors });
  }

  /* ----- player view: no call management ----- */
  {
    const { page, errors } = await open({ w: 360, h: 640, dpr: 3, mobile: true, store: board(true) });
    await tapIf(page, '#tab-team', 450);
    const s = await callsSection(page);
    check(
      'calls: player view shows no Block calls section',
      s.sheet &&
        !s.title &&
        s.pick === null &&
        s.name === null &&
        s.note === null &&
        s.add === null &&
        s.remove === null &&
        s.full === null &&
        errors.length === 0,
      { ...s, errors }
    );
  }
}
