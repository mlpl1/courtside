// Browser checks: lanes, settings and match flow (laptop, mouse).
import VB from '../../src/core.js';
import { format } from '../../src/app/i18n/catalogs.ts';
import { check, sleep, open, mapper, puck, state, saved, near } from './lib.mjs';

// a fresh board whose plan uses a second block call, so the reset at the end has a call to clear
const withCall = VB.defaultStore();
withCall.calls.push({ id: 'c2', name: '0', note: '', at: 0, def: { 'defR.BL': [2.6, 7.0] } });
withCall.plans[0].use = { R: 'c2' };

export default async function () {
  const { ctx, page, errors } = await open({ w: 1280, h: 800, store: withCall });
  const all = async () => {
    const out = {};
    for (const id of VB.IDS) out[id] = await puck(page, id);
    return out;
  };
  const ball = () =>
    page.evaluate(() => {
      const m = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(document.getElementById('ball').getAttribute('transform'));
      return [m[1] / 100, m[2] / 100];
    });
  const step = async n => {
    for (let i = 0; i < n; i++) {
      await page.click('#btnNext');
      await sleep(1150);
    }
  };
  await page.click('#serveSwitch');
  await sleep(900); // S1, we receive
  await page.click('[data-act="lane"][data-v="OH:L"]');
  await sleep(700);
  let lanes = await page.evaluate(() => [...document.querySelectorAll('[data-act="lane"][aria-pressed="true"]')].map(b => b.dataset.v));
  check(
    'lanes: sending the outside to the left swaps the opposite to the right',
    ['OH:L', 'MB:C', 'OPP:R', 'OHb:-'].every(v => lanes.includes(v)),
    lanes
  );
  await step(3);
  let pk = await all(),
    s = await state(page);
  check(
    'lanes: in S1 the outside now crosses and attacks from the left',
    s.title === 'Attack and cover' && near(pk.OH1.p, VB.ANCHORS['hit.L'], 0.05) && /on the left/.test(s.text),
    { p: pk.OH1.p, t: s.text }
  );
  await page.click('[data-act="setTo"][data-v="MB"]');
  await sleep(700);
  pk = await all();
  check(
    'set-to: choosing the middle sends the set to the quick',
    near(pk.MB1.p, VB.ANCHORS['hit.C'], 0.05) && near(pk.OH1.p, VB.ANCHORS['hit.L'], 0.05) === false,
    pk.MB1.p
  );
  await page.click('#btnPrev');
  await sleep(1100);
  await page.click('#btnPrev');
  await sleep(1100);
  await page.click('[data-act="passer"][data-v="OH2"]');
  await sleep(700);
  pk = await all();
  const b = await ball();
  check('serve-to: the serve can be sent to another passer', Math.hypot(b[0] - pk.OH2.p[0], b[1] - pk.OH2.p[1]) < 0.75, { b, oh2: pk.OH2.p });
  await page.click('[data-act="resetL"]');
  await sleep(700);
  lanes = await page.evaluate(() => [...document.querySelectorAll('[data-act="lane"][aria-pressed="true"]')].map(b => b.dataset.v));
  check('lanes: reset brings back the default (outside attacks from the side he passes on)', lanes.includes('OH:R') && lanes.includes('OPP:L'), lanes);
  await page.evaluate(() => {
    const r = document.getElementById('scrub');
    r.value = 2.5;
    r.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await sleep(250);
  s = await state(page);
  check('scrub: the slider can stop between two moments', Math.abs(s.scrub - 2.5) < 0.02 && s.verdict === 'play', s.scrub);

  // serving rule: neutral reminder, then the pre-2025 rule
  await page.click('#serveSwitch');
  await sleep(900);
  await page.click('#tab-team');
  await sleep(200);
  await page.click('#serve-order');
  await sleep(900);
  s = await state(page);
  pk = await all();
  check(
    'serve rule "rotation order, then switch": players start in order and the check is only a reminder',
    s.verdict === 'softok' && near(pk.OH1.p, [7.5, 1.3], 0.05) && near(pk.OPP.p, [1.5, 1.3], 0.05),
    { v: s.verdict, oh1: pk.OH1.p }
  );
  const m = await mapper(page);
  const drag = async (id, to) => {
    const a = m.px((await puck(page, id)).p),
      z = m.px(to);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move((a.x + z.x) / 2, (a.y + z.y) / 2, { steps: 5 });
    await page.mouse.move(z.x, z.y, { steps: 5 });
    await page.mouse.up();
    await sleep(250);
  };
  await drag('OH1', [2.0, 1.3]);
  s = await state(page);
  check('serve rule reminder: out of order is reported without calling it a fault', s.verdict === 'softoff' && /Not a fault/.test(s.text), s);
  await page.click('#serve-old');
  await sleep(900);
  s = await state(page);
  check('serve rule "pre-2025": the same formation is now a fault', s.verdict === 'fault', s);
  await page.click('#tab-rally');
  await sleep(200);
  await page.click('[data-act="resetW"]');
  await sleep(800);
  s = await state(page);
  check(
    'serve rule "pre-2025": rotation order is clear and the server is exempt',
    s.verdict === 'clear' && /6/.test(s.text) && /server is exempt/.test(s.text),
    s
  );
  await drag('S', [4.0, 5.0]);
  pk = await all();
  check('serve: the server cannot be dragged into the court before the hit', pk.S.p[1] > 9.1 && near(pk.S.p, [4.0, 9.17], 0.1), pk.S.p);
  await page.click('#tab-team');
  await sleep(200);
  await page.click('#serve-free');
  await sleep(900);
  check('serve rule back to "free": nothing is checked', (await state(page)).verdict === 'free');

  // libero settings
  await page.click('[data-act="libZone"][data-v="6"]');
  await sleep(600);
  await page.click('#btnNext');
  await sleep(1200);
  pk = await all();
  check(
    'setting "libero defends in zone 6": libero middle back, outside left back',
    near(pk.L.p, VB.ANCHORS['base.BM'], 0.05) && near(pk.OH2.p, VB.ANCHORS['base.BL'], 0.05),
    { L: pk.L.p, OH2: pk.OH2.p }
  );
  await page.click('[data-act="libZone"][data-v="5"]');
  await sleep(600);
  await page.click('[data-act="libero"]');
  await sleep(900);
  pk = await all();
  check('setting "play with a libero" off: both middles on court, no libero puck', !pk.L.shown && pk.MB1.opacity === 1 && pk.MB2.opacity === 1);
  await page.click('[data-act="libero"]');
  await sleep(900);

  // a short set to 15, started in S4 on receive
  await page.click('#tab-score');
  await sleep(200);
  await page.click('[data-act="nsStep"][data-v="3"]');
  await page.click('[data-act="nsServe"][data-v="them"]');
  await page.click('[data-act="nsTarget"][data-v="15"]');
  await page.click('[data-act="newSet"]');
  await sleep(900);
  s = await state(page);
  check('new set: starts in the chosen rotation, on receive', s.rot === 3 && !s.serve && s.us === '0', s);
  for (let i = 0; i < 15; i++) {
    await page.click('#btnUs');
    await sleep(120);
  }
  await sleep(900);
  s = await state(page);
  const over = await page.evaluate(() => ({
    off: document.getElementById('btnUs').disabled && document.getElementById('btnThem').disabled,
    cap: document.getElementById('serveCap').textContent,
    first: document.querySelector('#log li').textContent,
    n: document.querySelectorAll('#log li').length
  }));
  check('set end: the text under the court points to the next set', /Set won 15-0/.test(s.text) && /Score/.test(s.text), s.text);
  check(
    'set end: 15-0 ends a set to 15 (one side-out from S4 to S3, then our serve), scoring stops, the log says so',
    s.us === '15' && s.rot === 4 && s.serve && over.off && over.cap === 'Set won' && /Set won 15-0/.test(over.first) && over.n === 16,
    { s, over }
  );
  await page.click('#btnUndo');
  await sleep(700);
  s = await state(page);
  check('set end: undo steps back into the set', s.us === '14' && !(await page.evaluate(() => document.getElementById('btnUs').disabled)), s.us);

  // starting a new set: a set in progress is lost for good (no undo), so it asks first; a finished one does not
  const startLabel = () => page.evaluate(() => document.querySelector('[data-act="newSet"]').textContent);
  await page.click('[data-act="newSet"]');
  await sleep(300);
  const asked = { us: (await state(page)).us, label: await startLabel() };
  check('new set mid-set: the first tap only asks to confirm, the score stays', asked.us === '14' && asked.label === format('en', 'app.confirm'), asked);
  await page.click('[data-act="newSet"]');
  await sleep(900);
  s = await state(page);
  check('new set mid-set: the second tap starts the new set', s.us === '0' && s.them === '0' && (await startLabel()) === format('en', 'score.start'), s);
  for (let i = 0; i < 15; i++) {
    await page.click('#btnUs');
    await sleep(120);
  }
  await sleep(600);
  const won = (await state(page)).us;
  await page.click('[data-act="newSet"]');
  await sleep(900);
  s = await state(page);
  check('new set after a finished set: one tap starts it', won === '15' && s.us === '0', { won, us: s.us });

  // share through the address, then reset everything
  await page.click('#tab-team');
  await sleep(200);
  await page.fill('#name-L', 'Bea');
  await sleep(300);
  const code = await page.inputValue('#shareCode');
  await page.click('[data-act="link"]');
  await sleep(300);
  const linked = await page.evaluate(() => ({
    hash: location.hash,
    banner: document.getElementById('banner').hidden,
    note: document.getElementById('shareNote').textContent
  }));
  check(
    'share: "Put it in the link" writes the code to the page address without re-importing it',
    linked.hash === '#' + code && linked.banner && /address/.test(linked.note),
    linked
  );
  await page.click('[data-act="resetAll"]');
  await sleep(200);
  const armed = await page.evaluate(() => document.querySelector('[data-act="resetAll"]').textContent);
  await page.click('[data-act="resetAll"]');
  await sleep(900);
  const after = await saved(page);
  check(
    'reset: needs a second tap, then clears names, formations, spots, block calls and lanes',
    /again/.test(armed) &&
      Object.keys(after.names).length === 0 &&
      Object.keys(after.wf).length === 0 &&
      Object.keys(after.pat).length === 0 &&
      after.calls.length === 1 &&
      Object.keys(after.calls[0].def).length === 0 &&
      Object.keys(after.plans.find(p => p.id === after.plan).use).length === 0 &&
      Object.keys(after.plans.find(p => p.id === after.plan).lanes).length === 0 &&
      after.set.serveMode === 'free',
    { armed, names: after.names }
  );
  check('laptop flow: no script errors', errors.length === 0, errors);
  await ctx.close();

  // A second arm soon after a confirm gets its own 4 s: the first arm's timer must not cut it short.
  {
    const { page, errors } = await open({ w: 1280, h: 800, clock: true });
    await page.click('#tab-team');
    await page.clock.pauseAt(Date.now() + 60_000);
    const label = () => page.evaluate(() => document.querySelector('[data-act="resetAll"]').textContent);
    await page.click('[data-act="resetAll"]'); // arm
    await page.clock.runFor(500);
    await page.click('[data-act="resetAll"]'); // confirm
    await page.clock.runFor(500);
    await page.click('[data-act="resetAll"]'); // arm again
    await page.clock.runFor(3200); // 4.2 s after the first arm, 3.2 s after this one
    const stillArmed = await label();
    await page.clock.runFor(1000); // 4.2 s after this one
    const disarmed = await label();
    check(
      'reset: armed again right after a confirm, it stays armed for its own 4 s',
      /again/.test(stillArmed) && !/again/.test(disarmed) && errors.length === 0,
      { stillArmed, disarmed, errors }
    );
  }
}
