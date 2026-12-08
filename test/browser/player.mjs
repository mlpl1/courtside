// Browser checks: player view, where the setup can be watched but not changed.
import path from 'node:path';
import VB from '../../src/core.js';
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
  await teamLink();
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

// The link for the team: the owner's view-only link, the banner that offers it, player view in the Team sheet, and leaving it.
const D = 20420; // a share day, as a UTC day number
const plan = (id, name) => ({ id, name, at: 0, def: {}, lanes: {} });
// a link built as the owner's board would build it, on a given day
const linkFor = (plans, open, day, names = {}) => VB.encodeSetup({ ...VB.defaultStore(), names, plans, plan: open }, day, true);
// a day as the board writes it in English ("7 Dec"), formatted in the page
const dayIn = (page, d) => page.evaluate(d => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(d * 86400000), d);
const listIn = (page, items) => page.evaluate(i => new Intl.ListFormat('en-GB', { style: 'long', type: 'conjunction' }).format(i), items);
const bannerOf = page =>
  page.evaluate(() => {
    const b = document.getElementById('banner');
    return b && !b.hidden ? document.getElementById('bannerText').textContent : null;
  });
// the Team sheet's controls; every read is safe when they are missing
const teamSheet = page =>
  page.evaluate(() => ({
    planPick: !!document.getElementById('planPick'),
    plan: (s => s?.selectedOptions[0]?.textContent ?? null)(document.getElementById('planPick')),
    me: document.getElementById('meWho')?.value ?? null,
    leave: document.querySelector('[data-act="leavePlayer"]')?.textContent ?? null,
    note: document.getElementById('playerNote')?.textContent ?? null,
    noteParts: [...document.querySelectorAll('#playerNote p')].map(p => p.textContent),
    names: document.querySelectorAll('input[data-name]').length,
    planName: !!document.getElementById('planNameInput'),
    addPlan: !!document.querySelector('[data-act="addPlan"]'),
    removePlan: !!document.querySelector('[data-act="removePlan"]'),
    libero: !!document.querySelector('[data-act="libero"]'),
    serve: !!document.querySelector('input[name="serveMode"]'),
    share: !!document.getElementById('shareCode'),
    teamLink: !!document.querySelector('[data-act="teamLink"]'),
    reset: !!document.querySelector('[data-act="resetAll"]'),
    load: !!document.getElementById('importText')
  }));
const tapIf = async (page, sel, wait = 900) => {
  await page.tap(sel, { timeout: 1000 }).catch(() => {});
  await sleep(wait);
};

async function teamLink() {
  /* ----- the owner copies the link for the team; a fresh browser opens it ----- */
  const owner = await open({ w: 360, h: 640, dpr: 3, mobile: true });
  await tapIf(owner.page, '#tab-team', 450);
  await owner.page.fill('#planNameInput', 'vs Team A', { timeout: 1000 }).catch(() => {});
  await sleep(300);
  await tapIf(owner.page, '[data-act="teamLink"]', 600);
  const clip = await owner.page.evaluate(() => navigator.clipboard.readText()).catch(() => '');
  const copied = await owner.page.evaluate(() => document.getElementById('shareNote')?.textContent ?? null);
  // the clipboard holds the whole link; on the fallback path the page address does
  const link = clip.includes('#') ? clip : await owner.page.evaluate(() => location.href);
  const code = link.includes('#vrb') ? link.slice(link.indexOf('#') + 1) : '';
  // the link starts with the board's own address (on this file:// page too)
  const base = await owner.page.evaluate(() => location.href.split('#')[0]);
  const day = await owner.page.evaluate(() => Math.floor(Date.now() / 86400000));
  // loaded on a phone: at laptop width the court covers the banner's "Load it" (issue #50)
  const mate = await open({ w: 360, h: 640, dpr: 3, mobile: true }, code);
  const said = await bannerOf(mate.page);
  const want = T('team.fromLink.plans', { plans: 'vs Team A', date: await dayIn(mate.page, day) });
  await mate.page.screenshot({ path: path.join(shots, 'phone-banner-team.png') });
  await tapIf(mate.page, '#bannerLoad');
  let st = await saved(mate.page);
  check(
    'team link: opened in a fresh browser, the banner names the plans and the day, and loading it turns on player view',
    !!code &&
      link.startsWith(base + '#vrb') &&
      (copied === T('team.player.copied') || copied === T('team.player.copyFail')) &&
      said === want &&
      st?.player === true &&
      st.from === day &&
      st.plans.find(p => p.id === st.plan)?.name === 'vs Team A' &&
      (await bannerOf(mate.page)) === null,
    { code: code.slice(0, 12), link: link.slice(0, 60), base, copied, said, want, player: st?.player, from: st?.from, day }
  );

  /* ----- the Team sheet in player view ----- */
  await tapIf(mate.page, '#tab-team', 450);
  const sheet = await teamSheet(mate.page);
  const from = T('team.player.from', { date: await dayIn(mate.page, day) });
  await mate.page.screenshot({ path: path.join(shots, 'phone-sheet-team-player.png') });
  await mate.page.screenshot({ path: path.join(shots, 'phone-sheet-team-player-full.png'), fullPage: true });
  check(
    'player view: the Team sheet offers plans, who you are and leaving, and no editing',
    sheet.planPick &&
      sheet.me !== null &&
      sheet.leave === T('team.player.leave') &&
      !!sheet.note?.includes(T('team.player.mode')) &&
      sheet.note.includes(from) &&
      sheet.noteParts.join('|') === T('team.player.mode') + '|' + from &&
      sheet.load &&
      sheet.names === 0 &&
      !sheet.planName &&
      !sheet.addPlan &&
      !sheet.removePlan &&
      !sheet.libero &&
      !sheet.serve &&
      !sheet.share &&
      !sheet.teamLink &&
      !sheet.reset &&
      mate.errors.length === 0 &&
      owner.errors.length === 0,
    { sheet, from, errors: [...owner.errors, ...mate.errors] }
  );

  /* ----- a newer link keeps who you are and the open plan ----- */
  const mine = { ...player, plans: [plan('p1', 'vs Team A'), plan('p2', 'Final')], plan: 'p2', me: 'OH2', from: D };
  // the owner's newer link: a name added, "vs Team A" open
  const newer = linkFor([plan('a', 'vs Team A'), plan('b', 'Final')], 'a', D + 3, { OH2: 'Marta' });
  const b = await open({ w: 360, h: 640, dpr: 3, mobile: true, store: mine }, newer);
  const offered = await bannerOf(b.page);
  await tapIf(b.page, '#bannerLoad');
  st = await saved(b.page);
  await tapIf(b.page, '#tab-team', 450);
  const kept = await teamSheet(b.page);
  const newFrom = T('team.player.from', { date: await dayIn(b.page, D + 3) });
  check(
    'player view: a newer link keeps who you are and the open plan',
    !!offered &&
      !offered.includes(T('team.fromLink.older', { date: '' }).split('(')[0].trim()) &&
      st.me === 'OH2' &&
      st.player === true &&
      st.from === D + 3 &&
      st.names.OH2 === 'Marta' &&
      st.plans.find(p => p.id === st.plan)?.name === 'Final' &&
      kept.me === 'OH2' &&
      kept.plan === 'Final' &&
      !!kept.note?.includes(newFrom),
    { offered, me: st.me, player: st.player, from: st.from, open: st.plans.find(p => p.id === st.plan)?.name, kept, newFrom }
  );

  /* ----- leaving player view: two taps, then spots can be moved ----- */
  await tapIf(b.page, '[data-act="leavePlayer"]', 300);
  const armedText = await b.page.evaluate(() => document.querySelector('[data-act="leavePlayer"]')?.textContent ?? null);
  const stillPlayer = (await saved(b.page)).player;
  await tapIf(b.page, '[data-act="leavePlayer"]', 450);
  const left = await teamSheet(b.page);
  await tapIf(b.page, '.sheet.open [data-act="close"]', 450);
  await tapIf(b.page, '#scen button[data-scen="attack"]');
  await tapIf(b.page, '#btnNext', 1200);
  const atBlock = (await state(b.page)).title === T('rally.stage.block');
  const before = (await puck(b.page, 'L')).p;
  const target = [before[0] - 1.4, before[1] + 1.2];
  await dragPuckTo(b.page, 'L', target);
  await sleep(400); // the board saves 200 ms after a change
  const after = (await puck(b.page, 'L')).p;
  st = await saved(b.page);
  check(
    'player view: leaving it, after a second tap, lets spots be moved again',
    armedText === T('app.confirm') &&
      stillPlayer === true &&
      st.player === false &&
      st.me === 'OH2' &&
      left.leave === null &&
      left.planName &&
      left.names === 7 &&
      atBlock &&
      Math.abs(after[0] - target[0]) < 0.3 &&
      Math.abs(after[1] - target[1]) < 0.3 &&
      Object.keys(st.plans.find(p => p.id === st.plan).def).length + Object.keys(st.pat).length > 0 &&
      b.errors.length === 0,
    { armedText, stillPlayer, player: st.player, left, atBlock, before, after, target, errors: b.errors }
  );

  /* ----- an older link says so, and still loads ----- */
  const later = { ...player, plans: [plan('p1', 'vs Team A')], from: D + 10 };
  const older = linkFor([plan('a', 'vs Team A'), plan('b', 'Final')], 'a', D);
  const c = await open({ w: 360, h: 640, dpr: 3, mobile: true, store: later }, older);
  const told = await bannerOf(c.page);
  const wantOld =
    T('team.fromLink.plans', { plans: await listIn(c.page, ['vs Team A', 'Final']), date: await dayIn(c.page, D) }) +
    ' ' +
    T('team.fromLink.older', { date: await dayIn(c.page, D + 10) });
  await c.page.screenshot({ path: path.join(shots, 'phone-banner-older.png') });
  await tapIf(c.page, '#bannerLoad');
  st = await saved(c.page);
  check(
    'team link: an older link says so in the banner, and still loads',
    told === wantOld && st.from === D && st.plans.length === 2 && st.player === true && c.errors.length === 0,
    { told, wantOld, from: st.from, plans: st.plans.length, errors: c.errors }
  );

  /* ----- a board holding the same plans, not in player view, still gets the banner ----- */
  const both = [plan('a', 'vs Team A'), plan('b', 'Final')];
  const editor = { ...player, player: false, plans: [plan('p1', 'vs Team A'), plan('p2', 'Final')] };
  const e = await open({ w: 360, h: 640, dpr: 3, mobile: true, store: editor }, linkFor(both, 'a', D));
  const offeredSame = await bannerOf(e.page);
  const wantSame = T('team.fromLink.plans', { plans: await listIn(e.page, ['vs Team A', 'Final']), date: await dayIn(e.page, D) });
  await tapIf(e.page, '#bannerLoad');
  st = await saved(e.page);
  check(
    'team link: a board that already holds the same plans gets the banner, and loading it turns on player view',
    offeredSame === wantSame && st?.player === true && st.from === D && st.plans.length === 2 && e.errors.length === 0,
    { offeredSame, wantSame, player: st?.player, from: st?.from, errors: e.errors }
  );

  /* ----- a link older than a plan changed on this board says so ----- */
  const edited = { ...player, player: false, plans: [{ ...plan('p1', 'vs Team A'), at: D + 1 }] };
  const f = await open({ w: 360, h: 640, dpr: 3, mobile: true, store: edited }, linkFor(both, 'a', D));
  const toldEdited = await bannerOf(f.page);
  const wantEdited =
    T('team.fromLink.plans', { plans: await listIn(f.page, ['vs Team A', 'Final']), date: await dayIn(f.page, D) }) +
    ' ' +
    T('team.fromLink.older', { date: await dayIn(f.page, D + 1) });
  check('team link: a link older than a plan changed on this board says so in the banner', toldEdited === wantEdited && f.errors.length === 0, {
    toldEdited,
    wantEdited,
    errors: f.errors
  });
}
