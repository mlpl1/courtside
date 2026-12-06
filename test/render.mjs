// Render and behaviour checks in a real browser (Chromium through Playwright).
// Run: node test/render.mjs [section]   -> prints one line per check, writes screenshots and results.json to shots/<LABEL>/, exits 1 on any failure.
// The CI gate is test/check-results.mjs: every check passes, and the run has exactly the checks in test/browser-checks.json.
// Env: PAGE (HTML file to test, default dist/index.html), LABEL (output folder name, default board), CHROME_PATH (browser to use instead of Playwright's Chromium).
import path from 'node:path';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import VB from '../src/core.js';
import { catalogs, format } from '../src/app/i18n/catalogs.ts';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const pageFile = process.env.PAGE || 'dist/index.html';
const label = process.env.LABEL || 'board';
const url = 'file://' + path.resolve(root, pageFile);
const shots = path.join(root, 'shots', label);
fs.mkdirSync(shots, { recursive: true });

// node test/render.mjs contrast   -> runs only the sections whose name contains that word
const only = process.argv[2] || '';
const want = name => !only || name.includes(only);
const results = [];
let current = ''; // the section running now; every check is recorded under it
const check = (name, ok, detail) => {
  const n = results.filter(r => r.base === name).length; // a name seen before gets " #2", " #3", ... so every result is unique
  const full = n ? `${name} #${n + 1}` : name;
  results.push({ name: full, base: name, section: current, ok: !!ok, detail });
  console.log((ok ? 'PASS  ' : 'FAIL  ') + full + (ok || detail === undefined ? '' : '   -> ' + JSON.stringify(detail)));
};
const sleep = ms => new Promise(r => setTimeout(r, ms));

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox', '--force-prefers-reduced-motion=0'] });
// Every context gets a short timeout and is tracked, so a section that hits a missing element reports a failed check and the run goes on.
const live = new Set();
const newContext = browser.newContext.bind(browser);
browser.newContext = async opts => {
  const c = await newContext(opts);
  c.setDefaultTimeout(4000);
  live.add(c);
  return c;
};
async function section(name, fn) {
  current = name;
  try {
    await fn();
  } catch (e) {
    check(
      `${name}: section crashed`,
      false,
      String(e?.message || e)
        .split('\n')[0]
        .slice(0, 200)
    );
  } finally {
    for (const c of live) await c.close().catch(() => {});
    live.clear();
  }
}

async function open(opts, hash) {
  const ctx = await browser.newContext({
    viewport: { width: opts.w, height: opts.h },
    deviceScaleFactor: opts.dpr || 1,
    isMobile: !!opts.mobile,
    hasTouch: !!opts.mobile,
    colorScheme: opts.dark ? 'dark' : 'light',
    locale: opts.locale || 'en-GB',
    reducedMotion: opts.reduce ? 'reduce' : 'no-preference'
  });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
  const page = await ctx.newPage();
  if (opts.clock) await page.clock.install(); // runs in real time until the check pauses it (page.clock.pauseAt)
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => {
    if (m.type() === 'error') errors.push('console: ' + m.text());
  });
  await page.goto(url + (hash ? '#' + hash : ''));
  await page.waitForSelector('#court g.puck');
  await page.evaluate(() => document.fonts.ready);
  await sleep(350);
  return { ctx, page, errors };
}
// client pixel position of a court point given in metres
async function mapper(page) {
  const m = await page.evaluate(() => {
    const s = document.getElementById('court'),
      r = s.getBoundingClientRect(),
      vb = s.viewBox.baseVal;
    const k = Math.min(r.width / vb.width, r.height / vb.height);
    return {
      k,
      ox: r.left + (r.width - vb.width * k) / 2,
      oy: r.top + (r.height - vb.height * k) / 2,
      vx: vb.x,
      vy: vb.y,
      w: vb.width * k,
      h: vb.height * k,
      top: r.top,
      bottom: r.bottom
    };
  });
  return { ...m, px: p => ({ x: m.ox + (p[0] * 100 - m.vx) * m.k, y: m.oy + (p[1] * 100 - m.vy) * m.k }) };
}
const puck = (page, id) =>
  page.evaluate(id => {
    const g = document.querySelector(`#court g.puck[data-id="${id}"]`);
    const m = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(g.getAttribute('transform') || '');
    return {
      shown: g.getAttribute('display') !== 'none',
      opacity: +g.getAttribute('opacity'),
      p: m ? [m[1] / 100, m[2] / 100] : null,
      label: g.querySelector('.code').textContent,
      name: g.querySelector('.name').textContent,
      feet: +g.querySelector('.foot').getAttribute('opacity'),
      cls: g.getAttribute('class')
    };
  }, id);
const state = page =>
  page.evaluate(() => ({
    verdict: document.getElementById('verdict').dataset.state,
    text: document.getElementById('stageText').textContent,
    title: document.getElementById('stageTitle').textContent,
    badge: document.getElementById('badge').textContent,
    us: document.getElementById('scoreUs').textContent,
    them: document.getElementById('scoreThem').textContent,
    rot: [...document.querySelectorAll('#rots button')].findIndex(b => b.getAttribute('aria-pressed') === 'true'),
    serve: document.getElementById('serveSwitch').getAttribute('aria-checked') === 'true',
    scrub: +document.getElementById('scrub').value,
    max: +document.getElementById('scrub').max,
    lang: document.documentElement.lang,
    sheet: document.querySelector('.sheet.open')?.id || null
  }));
const saved = page => page.evaluate(() => JSON.parse(localStorage.getItem('vrb3') || 'null'));
const LIFT = 46; // px a touched puck rides above the finger
async function touchDrag(page, from, to, opts = {}) {
  const cdp = await page.context().newCDPSession(page);
  const pt = p => [{ x: Math.round(p.x), y: Math.round(p.y), id: 1, radiusX: 8, radiusY: 8, force: 1 }];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt(from) });
  const steps = opts.steps || 14;
  for (let i = 1; i <= steps; i++) {
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: pt({ x: from.x + ((to.x - from.x) * i) / steps, y: from.y + ((to.y - from.y) * i) / steps })
    });
    await sleep(22);
  }
  await sleep(120);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pt(to) });
  await sleep(60);
  if (opts.during) await opts.during();
  await cdp.send('Input.dispatchTouchEvent', { type: opts.cancel ? 'touchCancel' : 'touchEnd', touchPoints: [] });
  await cdp.detach();
  await sleep(120);
}
// drag a puck so that it lands on a court point (metres), allowing for the lift under a finger
async function dragPuckTo(page, id, target, opts) {
  const m = await mapper(page),
    a = (await puck(page, id)).p,
    from = m.px(a),
    to = m.px(target);
  await touchDrag(page, from, { x: to.x, y: to.y + LIFT }, opts);
}
const near = (a, b, tol) => !!a && Math.abs(a[0] - b[0]) <= tol && Math.abs(a[1] - b[1]) <= tol;

/* ================= phone, light ================= */
if (want('phone light'))
  await section('phone light', async () => {
    const { ctx, page, errors } = await open({ w: 390, h: 740, dpr: 3, mobile: true });
    await page.screenshot({ path: path.join(shots, 'phone-light-serve.png') });
    const lay = await page.evaluate(() => {
      const rect = id => {
        const r = document.getElementById(id).getBoundingClientRect();
        return { t: r.top, b: r.bottom, l: r.left, r: r.right, w: r.width, h: r.height };
      };
      const de = document.documentElement;
      const small = [...document.querySelectorAll('.transport button, .controls button, #nav button, #verdict')]
        .filter(b => b.offsetParent)
        .map(b => {
          const r = b.getBoundingClientRect();
          return { id: b.id || b.dataset.step || b.dataset.scen || b.dataset.sheet, w: Math.round(r.width), h: Math.round(r.height) };
        })
        .filter(b => b.w < 40 || b.h < 36);
      return {
        iw: innerWidth,
        ih: innerHeight,
        sw: de.scrollWidth,
        sh: de.scrollHeight,
        court: rect('courtWrap'),
        verdict: rect('verdict'),
        play: rect('btnPlay'),
        scrub: rect('scrub'),
        rots: rect('rots'),
        score: rect('score'),
        nav: rect('nav'),
        scen: rect('scen'),
        small
      };
    });
    const m = await mapper(page);
    check('phone: no page scroll in either direction', lay.sw <= lay.iw && lay.sh <= lay.ih, { sw: lay.sw, sh: lay.sh, iw: lay.iw, ih: lay.ih });
    check(
      'phone: court is the first thing on the page',
      lay.court.t < 12 && ['verdict', 'play', 'rots', 'score', 'nav', 'scen'].every(k => lay[k].t >= lay.court.b - 1),
      lay.court
    );
    check(
      'phone: verdict, transport, rotation, score and tabs are all on the first screen',
      ['verdict', 'play', 'scrub', 'rots', 'score', 'nav', 'scen'].every(k => lay[k].t >= 0 && lay[k].b <= lay.ih + 0.5)
    );
    check('phone: drawn court is at least 300 px wide', m.w >= 300, Math.round(m.w));
    check('phone: no control smaller than 40 x 36 px', lay.small.length === 0, lay.small);
    const sizes = await page.evaluate(() => {
      const g = document.querySelector('#court g.puck[data-id="OH1"]');
      const d = g.querySelector('.disc').getBoundingClientRect(),
        tx = g.querySelector('.code').getBoundingClientRect();
      return { disc: d.width, text: tx.height };
    });
    check('phone: pucks are at least 34 px across and their labels at least 10 px tall', sizes.disc >= 34 && sizes.text >= 10, sizes);
    const selectable = await page.evaluate(() =>
      [...document.querySelectorAll('button')].filter(b => getComputedStyle(b).userSelect !== 'none').map(b => b.id || b.textContent.slice(0, 12))
    );
    check('phone: a long press on a control cannot start a text selection', selectable.length === 0, selectable.slice(0, 6));
    let s = await state(page);
    check('start: S1, our serve, free under the 2025-28 rule', s.rot === 0 && s.serve && s.verdict === 'free' && s.title === 'Whistle', s);
    const onCourt = async () => {
      const out = {};
      for (const id of VB.IDS) out[id] = await puck(page, id);
      return out;
    };
    let pk = await onCourt();
    check(
      'start: six pucks on court, the replaced middle waits on the bench',
      VB.IDS.filter(id => pk[id].shown && pk[id].opacity === 1).length === 6 && pk.MB2.opacity < 1 && pk.L.opacity === 1,
      Object.fromEntries(VB.IDS.map(id => [id, pk[id].opacity]))
    );

    await page.tap('#serveSwitch');
    await sleep(900);
    s = await state(page);
    check('receive: all nine pairs clear in the default S1 formation', !s.serve && s.verdict === 'clear' && /9/.test(s.text), s);
    await page.screenshot({ path: path.join(shots, 'phone-light-receive.png') });
    pk = await onCourt();
    check('receive: feet stay hidden until a puck is dragged', pk.S.feet === 0 && pk.OH1.feet === 0);

    // drag the setter in front of the outside of her column: legal area shows while dragging, fault after
    let during = null;
    await dragPuckTo(page, 'S', [8.4, 4.0], {
      during: async () => {
        during = await page.evaluate(() => ({
          clear: document.querySelectorAll('#court .reg-clear').length,
          level: document.querySelectorAll('#court .reg-level').length,
          state: document.getElementById('verdict').dataset.state,
          feet: ['S', 'OH1', 'OPP'].map(id => +document.querySelector(`#court g.puck[data-id="${id}"] .foot`).getAttribute('opacity'))
        }));
        await page.screenshot({ path: path.join(shots, 'phone-drag.png') });
      }
    });
    check('drag: the clear area and the level band are shaded while a puck is dragged', during && during.clear === 1 && during.level === 1, during);
    check(
      'drag: feet show on the dragged puck and on the players it is judged against, not on the others',
      during && during.feet[0] > 0.9 && during.feet[1] > 0.9 && during.feet[2] === 0,
      during
    );
    s = await state(page);
    pk = await onCourt();
    check(
      'drag: setter ahead of her front-row player is a fault, named in plain words',
      s.verdict === 'fault' && /S \(zone 1\)/.test(s.text) && /OH1 \(zone 2\)/.test(s.text),
      s
    );
    check('drag: the puck lands where it was dropped (touch lift allowed for)', near(pk.S.p, [8.4, 4.0], 0.25), pk.S.p);
    check('drag: both pucks of the faulty pair are marked', /is-fault/.test(pk.S.cls) && /is-fault/.test(pk.OH1.cls));
    await sleep(350);
    let st = await saved(page);
    check('drag: the formation is saved for S1 receive', st?.wf['0r'] && near(st.wf['0r'].S, [8.4, 4.0], 0.25), st?.wf);
    await page.screenshot({ path: path.join(shots, 'phone-fault.png') });

    // level band: same depth as the front player
    await dragPuckTo(page, 'S', [8.5, 5.1]);
    s = await state(page);
    check('drag: level with the front-row player is legal but flagged as tight', s.verdict === 'level', s);

    // an interrupted drag must not leave anything stuck
    await dragPuckTo(page, 'OPP', [2.5, 4.0], { cancel: true });
    const stuck = await page.evaluate(() => document.querySelectorAll('#court .reg-clear, #court .reg-level').length);
    s = await state(page);
    check('drag: a cancelled touch leaves no shading behind and the check still runs', stuck === 0 && ['clear', 'level', 'fault'].includes(s.verdict), {
      stuck,
      v: s.verdict
    });

    await page.reload();
    await page.waitForSelector('#court g.puck');
    await sleep(500);
    s = await state(page);
    pk = await onCourt();
    check('reload: serve/receive and the dragged formation come back', !s.serve && near(pk.S.p, [8.5, 5.1], 0.25), pk.S.p);

    await page.tap('#tab-rally');
    await sleep(350);
    const sheet = await page.evaluate(() => {
      const r = document.getElementById('sheet-rally').getBoundingClientRect();
      return {
        t: r.top,
        b: r.bottom,
        open: document.getElementById('sheet-rally').classList.contains('open'),
        disabled: document.querySelector('[data-act="resetW"]').disabled
      };
    });
    check(
      'sheet: Rally opens above the tab bar, inside the screen, with reset enabled',
      sheet.open && sheet.t > 100 && sheet.b <= 740 - 50 && !sheet.disabled,
      sheet
    );
    await page.screenshot({ path: path.join(shots, 'phone-sheet-rally.png') });
    await page.tap('[data-act="resetW"]');
    await sleep(700);
    s = await state(page);
    check('reset: "Reset this formation" restores the default, which is clear', s.verdict === 'clear', s);
    await page.tap('#tab-rally');
    await sleep(300);
    check('sheet: tapping the tab again closes it', (await state(page)).sheet === null);

    // play the receive rally to the end
    await page.tap('#btnPlay');
    let end = null;
    for (let i = 0; i < 60; i++) {
      await sleep(200);
      end = await state(page);
      if (end.scrub >= end.max - 0.001) break;
    }
    check(
      'play: the rally runs to base defence and stops',
      end.scrub === end.max && end.max === 4 && end.title === 'Base defence' && end.verdict === 'play',
      end
    );
    await page.tap('#btnPrev');
    await sleep(1100);
    s = await state(page);
    check('step: previous goes back one moment', s.scrub === 3 && s.title === 'Attack and cover', s);
    await page.screenshot({ path: path.join(shots, 'phone-attack.png') });
    await page.tap('#btnNext');
    await sleep(1100);
    check('step: next goes forward one moment', (await state(page)).scrub === 4);

    // a spot that only carries on from the moment before cannot be dragged, and the board says where to move it instead
    for (let i = 0; i < 3; i++) {
      await page.tap('#btnPrev');
      await sleep(1100);
    }
    const held = (await puck(page, 'OH2')).p;
    await dragPuckTo(page, 'OH2', [3.0, 7.5]);
    await sleep(300);
    s = await state(page);
    check(
      'edit after the whistle: a passer who holds the whistle spot stays put, and the board says where to move him',
      s.scrub === 1 && near((await puck(page, 'OH2')).p, held, 0.01) && /moment before/.test(s.text),
      { scrub: s.scrub, text: s.text }
    );

    // they attack
    await page.tap('#scen button[data-scen="attack"]');
    await sleep(900);
    s = await state(page);
    check('scenario: "They attack" has six moments starting from base defence', s.max === 5 && s.scrub === 0 && s.title === 'Base defence', s);
    await page.tap('#btnNext');
    await sleep(1200);
    s = await state(page);
    check('scenario: block and defence against their zone 4', s.title === 'Block and defence' && /zone 4/.test(s.text), s);
    await page.screenshot({ path: path.join(shots, 'phone-block.png') });
    const before = (await puck(page, 'L')).p;
    await dragPuckTo(page, 'L', [2.6, 7.0]);
    await sleep(400);
    st = await saved(page);
    pk = await onCourt();
    check(
      'edit after the whistle: a dragged defender is saved by role for every rotation',
      st.pat['defR.BL'] && near(st.pat['defR.BL'], [2.6, 7.0], 0.25) && !near(before, [2.6, 7.0], 0.25),
      st.pat
    );
    await page.tap('#rots button[data-step="3"]');
    await sleep(900);
    await page.tap('#btnNext');
    await sleep(1200);
    pk = await onCourt();
    check('edit after the whistle: the same spot shows in another rotation', near(pk.L.p, [2.6, 7.0], 0.25), pk.L.p);
    await page.tap('#scen button[data-scen="attack"]');
    await sleep(900);
    const tag = await page.evaluate(() => document.querySelector('#scen .zone-tag').textContent);
    check('scenario: tapping "They attack" again moves their attack to the middle', /3/.test(tag), tag);
    await page.tap('#scen button[data-scen="free"]');
    await sleep(900);
    await page.tap('#btnNext');
    await sleep(1200);
    s = await state(page);
    check('scenario: free ball has its own shape', s.max === 5 && s.title === 'Free ball', s);
    await page.screenshot({ path: path.join(shots, 'phone-free.png') });
    await page.tap('#rots button[data-step="0"]');
    await sleep(900);

    // score and rotation
    await page.tap('#btnThem');
    await sleep(900);
    s = await state(page);
    check(
      'score: they win on their serve: point to them, no rotation, back to rally start',
      s.them === '1' && s.rot === 0 && !s.serve && s.title === 'Whistle',
      s
    );
    check('score: the reason for the rally result shows under the court', /Point to them/.test(s.text), s.text);
    await page.tap('#btnUs');
    await sleep(900);
    s = await state(page);
    check('score: we win on their serve: side-out, rotate to S6, we serve', s.us === '1' && s.rot === 1 && s.serve, s);
    await page.tap('#btnUs');
    await sleep(900);
    s = await state(page);
    check('score: we win on our serve: point, no rotation', s.us === '2' && s.rot === 1 && s.serve, s);
    await page.tap('#btnUndo');
    await sleep(700);
    await page.tap('#btnUndo');
    await sleep(700);
    await page.tap('#btnUndo');
    await sleep(900);
    s = await state(page);
    const undoOff = await page.evaluate(() => document.getElementById('btnUndo').disabled);
    check('undo: three undos return to 0-0 in S1 on receive, then undo is off', s.us === '0' && s.them === '0' && s.rot === 0 && !s.serve && undoOff, s);

    // house rule: S5 on our serve
    await page.tap('#serveSwitch');
    await sleep(300);
    await page.tap('#rots button[data-step="2"]');
    await sleep(900);
    pk = await onCourt();
    check(
      'house rule: in S5 on our serve the middle is on court and the libero on the bench',
      pk.MB1.opacity === 1 && pk.MB2.opacity === 1 && pk.L.opacity < 1,
      { MB1: pk.MB1.opacity, L: pk.L.opacity }
    );
    await page.tap('#btnPlay');
    await sleep(1700);
    pk = await onCourt();
    check(
      'house rule: after serving he defends zone 5 and the outside takes zone 6',
      near(pk.MB1.p, VB.ANCHORS['base.BL'], 0.05) && near(pk.OH1.p, VB.ANCHORS['base.BM'], 0.05),
      { MB1: pk.MB1.p, OH1: pk.OH1.p }
    );
    await page.screenshot({ path: path.join(shots, 'phone-mb-serve.png') });
    await page.tap('#btnThem');
    await sleep(900);
    pk = await onCourt();
    check('house rule: when the serve is lost the libero comes in for him', pk.L.opacity === 1 && pk.MB1.opacity < 1);
    await page.tap('#tab-score');
    await sleep(350);
    const log = await page.evaluate(() => [...document.querySelectorAll('#log li')].map(li => li.textContent));
    check(
      'log: the rally is logged with its reason and the libero change',
      log.length === 1 && /Serve lost/.test(log[0]) && /Libero in for MB1/.test(log[0]),
      log
    );
    await page.screenshot({ path: path.join(shots, 'phone-sheet-score.png') });
    await page.tap('#tab-score');
    await sleep(250);

    // Italian
    await page.tap('#langBtn');
    await sleep(400);
    s = await state(page);
    pk = await onCourt();
    const it = await page.evaluate(() => ({
      rots: [...document.querySelectorAll('#rots button')].map(b => b.textContent),
      scen: [...document.querySelectorAll('#scen button')].map(b => b.textContent),
      tabs: [...document.querySelectorAll('#nav [data-sheet]')].map(b => b.textContent),
      clipped: [...document.querySelectorAll('.controls button, #nav button')].filter(b => b.scrollWidth > b.clientWidth + 1).map(b => b.textContent)
    }));
    check(
      'Italian: rotations P1..P2, pucks P / S1 / C1 / O, Italian stage names',
      s.lang === 'it' &&
        it.rots.join() === 'P1,P6,P5,P4,P3,P2' &&
        pk.S.label === 'P' &&
        pk.OH1.label === 'S1' &&
        pk.MB2.label === 'C2' &&
        pk.OPP.label === 'O' &&
        s.title === 'Al fischio',
      { it, title: s.title }
    );
    check('Italian: no control label is cut off on a phone', it.clipped.length === 0, it.clipped);
    await page.screenshot({ path: path.join(shots, 'phone-it.png') });

    // names and setup code
    await page.tap('#tab-team');
    await sleep(350);
    await page.fill('#name-S', 'Marta');
    await page.fill('#name-OH1', '<b>Gio</b>');
    await sleep(350);
    pk = await onCourt();
    const code = await page.inputValue('#shareCode');
    check(
      'names: typed names show under the pucks as plain text',
      pk.S.name === 'Marta' && pk.OH1.name === '<b>Gio</b>' && (await page.evaluate(() => !document.querySelector('#court b'))),
      { S: pk.S.name, OH1: pk.OH1.name }
    );
    check(
      'share: the setup code is letters and digits and decodes to this setup',
      /^vrb1[0-9A-Za-z]+$/.test(code) && VB.decodeSetup(code).ok && VB.decodeSetup(code).setup.names.S === 'Marta',
      code.length
    );
    await page.screenshot({ path: path.join(shots, 'phone-sheet-team.png') });
    await page.tap('[data-act="copy"]');
    await sleep(300);
    const clip = await page.evaluate(() => navigator.clipboard.readText()).catch(() => null);
    check('share: "Copy the code" puts the code on the clipboard', clip === code, clip?.length);
    check('phone, light: no script errors', errors.length === 0, errors);
    await ctx.close();

    /* ----- a teammate loads the code on a clean phone ----- */
    const b = await open({ w: 390, h: 740, dpr: 3, mobile: true, locale: 'it-IT' });
    check('language: an Italian phone starts in Italian', (await state(b.page)).lang === 'it');
    await b.page.tap('#tab-team');
    await sleep(350);
    await b.page.fill('#importText', 'ciao');
    await b.page.tap('[data-act="read"]');
    await sleep(200);
    const bad = await b.page.evaluate(() => {
      const n = document.getElementById('importPreview');
      return n?.classList.contains('bad') && n.textContent;
    });
    check('import: text that is not a code is refused with a reason', !!bad, bad);
    await b.page.fill('#importText', '  ' + code.slice(0, 30) + '\n' + code.slice(30) + ' ');
    await b.page.tap('[data-act="read"]');
    await sleep(200);
    const prev = await b.page.evaluate(() => {
      const n = document.getElementById('importPreview');
      return n && !n.classList.contains('bad') && n.textContent;
    });
    check(
      'import: a pasted code (with a line break) is read and summarised before anything changes',
      !!prev && /2/.test(prev) && (await puck(b.page, 'S')).name === '',
      prev
    );
    await b.page.tap('[data-act="replace"]');
    await sleep(900);
    check(
      'import: "Replace my setup" loads names and formations',
      (await puck(b.page, 'S')).name === 'Marta' && (await saved(b.page)).pat['defR.BL'] !== undefined
    );
    check('teammate phone: no script errors', b.errors.length === 0, b.errors);
    await b.ctx.close();

    /* ----- the same code in the page address ----- */
    const c = await open({ w: 390, h: 740, dpr: 3, mobile: true }, code);
    const banner = await c.page.evaluate(() => !document.getElementById('banner').hidden && document.getElementById('bannerText').textContent);
    check('link: a setup code in the address is offered, not applied silently', !!banner && (await puck(c.page, 'S')).name === '', banner);
    await c.page.screenshot({ path: path.join(shots, 'phone-banner.png') });
    await c.page.tap('#bannerLoad');
    await sleep(900);
    check(
      'link: "Load it" applies the setup and hides the offer',
      (await puck(c.page, 'S')).name === 'Marta' && (await c.page.evaluate(() => document.getElementById('banner').hidden))
    );
    check('link phone: no script errors', c.errors.length === 0, c.errors);
    await c.ctx.close();
  });

/* ================= quiz, phone ================= */
if (want('quiz'))
  await section('quiz', async () => {
    const { ctx, page, errors } = await open({ w: 390, h: 740, dpr: 3, mobile: true });
    await page.tap('#tab-quiz');
    await sleep(350);
    await page.tap('[data-act="quizStart"]');
    await sleep(500);
    const vis = () =>
      page.evaluate(() => [...document.querySelectorAll('#court g.puck')].filter(g => g.getAttribute('display') !== 'none').map(g => g.dataset.id));
    let v = await vis();
    const q1 = await page.evaluate(() => ({
      q: document.getElementById('quizQ').textContent,
      checkOff: document.querySelector('[data-act="quizCheck"]').disabled,
      dim: getComputedStyle(document.querySelector('.controls')).pointerEvents
    }));
    check(
      'quiz: one puck is shown, the question names rotation and phase, Check waits for an answer',
      v.length === 1 && /S\d/.test(q1.q) && q1.checkOff && q1.dim === 'none',
      { v, q1 }
    );
    // the dimmed score and transport controls must be out of reach from the keyboard too, not only for the pointer
    const tabbed = [];
    await page.evaluate(() => document.activeElement?.blur());
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press('Tab');
      tabbed.push(
        await page.evaluate(() =>
          document.activeElement?.closest('.controls, .transport') ? document.activeElement.id || document.activeElement.textContent : null
        )
      );
    }
    const reached = tabbed.filter(Boolean);
    const scored = await page.evaluate(() => {
      document.getElementById('btnUs').focus();
      return document.activeElement?.id === 'btnUs';
    });
    check('quiz: Tab never reaches the dimmed score and transport controls, and they cannot take focus', reached.length === 0 && !scored, { reached, scored });
    const m = await mapper(page),
      spot = m.px([4.5, 5.0]);
    await page.touchscreen.tap(spot.x, spot.y);
    await sleep(250);
    const placed = (await puck(page, v[0])).p;
    check('quiz: tapping the court places the puck there', near(placed, [4.5, 5.0], 0.3) || placed[1] > 9, placed);
    await page.screenshot({ path: path.join(shots, 'phone-quiz.png') });
    await page.tap('[data-act="quizCheck"]');
    await sleep(400);
    v = await vis();
    const q2 = await page.evaluate(() => ({
      res: document.getElementById('quizResult')?.textContent,
      score: document.getElementById('quizScore').textContent,
      ghost: document.querySelectorAll('#court .ghost').length
    }));
    check('quiz: checking reveals everyone, marks the team spot and gives a verdict', v.length >= 6 && !!q2.res && q2.ghost === 1 && /1/.test(q2.score), q2);
    await page.screenshot({ path: path.join(shots, 'phone-quiz-result.png') });
    await page.tap('[data-act="quizNext"]');
    await sleep(400);
    check('quiz: next question hides everyone again', (await vis()).length === 1);
    await page.tap('[data-act="quizStop"]');
    await sleep(600);
    check(
      'quiz: leaving the quiz brings the board back',
      (await vis()).length === 7 && (await page.evaluate(() => getComputedStyle(document.querySelector('.controls')).pointerEvents)) !== 'none'
    );
    check(
      'quiz: after leaving, the score and transport controls take focus again',
      await page.evaluate(() => {
        document.getElementById('btnUs').focus();
        const us = document.activeElement?.id === 'btnUs';
        document.getElementById('btnPlay').focus();
        return us && document.activeElement?.id === 'btnPlay';
      })
    );
    check('quiz: no script errors', errors.length === 0, errors);
    await ctx.close();
  });

/* ================= the quiz from the keyboard alone ================= */
if (want('quiz keyboard'))
  await section('quiz keyboard', async () => {
    const { ctx, page, errors } = await open({ w: 1280, h: 800 });
    await page.click('#tab-quiz');
    await sleep(350);
    await page.selectOption('#quizWho', 'L'); // the libero never serves, so the court's edges are the only limit on the puck
    await page.click('[data-act="quizStart"]');
    await sleep(500);
    let at = null;
    for (let i = 0; i < 60 && at !== 'court'; i++) {
      await page.keyboard.press('Tab');
      at = await page.evaluate(() => document.activeElement?.id);
    }
    const court = await page.evaluate(() => {
      const c = document.getElementById('court');
      return { role: c.getAttribute('role'), label: c.getAttribute('aria-label') };
    });
    check(
      'quiz keyboard: Tab reaches the court, which asks to place the player with the arrow keys',
      at === 'court' && court.role === 'application' && court.label.startsWith('Court. Place ') && court.label.endsWith('arrow keys, then press Enter.'),
      { at, court }
    );
    for (const k of ['ArrowRight', 'ArrowRight', 'ArrowRight', 'Shift+ArrowUp']) await page.keyboard.press(k);
    await sleep(300);
    const placed = (await puck(page, 'L')).p,
      said = await page.evaluate(() => document.getElementById('quizPos')?.textContent ?? null);
    check(
      'quiz keyboard: the first arrow puts the puck mid-court, the next ones move it (0.5 m, Shift 0.1 m), and its position is read out',
      near(placed, [5.5, 4.4], 0.02) && /4\.4 m from the net, 5\.5 m from the left sideline/.test(said),
      { placed, said }
    );
    await page.keyboard.press('Enter');
    await sleep(400);
    const res = await page.evaluate(() => ({
      result: !!document.getElementById('quizResult'),
      score: document.getElementById('quizScore')?.textContent ?? null
    }));
    await page.keyboard.press('Enter');
    await sleep(400);
    const next = await page.evaluate(() => ({ result: !!document.getElementById('quizResult'), pos: document.getElementById('quizPos')?.textContent ?? null }));
    check(
      'quiz keyboard: Enter checks the answer, and Enter again asks the next question',
      res.result && /out of 1/.test(res.score) && !next.result && next.pos === '',
      { res, next }
    );
    check('quiz keyboard: no script errors', errors.length === 0, errors);
    await ctx.close();
  });

/* ================= lanes, settings and match flow (laptop, mouse) ================= */
if (want('laptop'))
  await section('laptop', async () => {
    const { ctx, page, errors } = await open({ w: 1280, h: 800 });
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
      'reset: needs a second tap, then clears names, formations, spots and lanes',
      /again/.test(armed) &&
        Object.keys(after.names).length === 0 &&
        Object.keys(after.wf).length === 0 &&
        Object.keys(after.pat).length === 0 &&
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
  });

/* ================= phone: sheets open from the text under the court and close from outside ================= */
if (want('sheet taps'))
  await section('sheet taps', async () => {
    const { ctx, page } = await open({ w: 390, h: 740, mobile: true });
    await page.tap('#verdict');
    await sleep(350);
    check('phone: tapping the text under the court opens the full explanation', (await state(page)).sheet === 'sheet-rally');
    await page.touchscreen.tap(195, 120);
    await sleep(350);
    check('phone: tapping outside a sheet closes it', (await state(page)).sheet === null);
    await ctx.close();
  });

/* ================= other sizes and dark theme ================= */
if (want('sizes'))
  await section('sizes', async () => {
    for (const v of [
      { name: 'phone-dark', w: 390, h: 740, dpr: 3, mobile: true, dark: true },
      { name: 'phone-small', w: 360, h: 640, dpr: 3, mobile: true },
      { name: 'phone-small-it', w: 360, h: 640, dpr: 3, mobile: true, locale: 'it-IT' },
      { name: 'phone-short', w: 375, h: 560, dpr: 2, mobile: true },
      { name: 'phone-large', w: 430, h: 830, dpr: 3, mobile: true, dark: true },
      { name: 'tablet', w: 820, h: 1100, dpr: 2, mobile: true },
      { name: 'tablet-landscape', w: 1100, h: 780, dpr: 2, mobile: true },
      { name: 'phone-landscape', w: 844, h: 390, dpr: 3, mobile: true },
      { name: 'desktop-light', w: 1280, h: 800 },
      { name: 'desktop-dark', w: 1280, h: 800, dark: true },
      { name: 'desktop-wide', w: 1680, h: 1000 }
    ]) {
      const { ctx, page, errors } = await open(v);
      if (v.mobile) await page.tap('#serveSwitch');
      else await page.click('#serveSwitch');
      await sleep(900);
      await page.screenshot({ path: path.join(shots, v.name + '.png') });
      const lay = await page.evaluate(() => {
        const de = document.documentElement,
          r = id => document.getElementById(id).getBoundingClientRect();
        const bg = getComputedStyle(document.body).backgroundColor,
          court = getComputedStyle(document.querySelector('.c-court')).fill;
        const clipped = [...document.querySelectorAll('.stage *, .controls *, #nav *, .sheet.open *')]
          .filter(e => e.children.length === 0 && e.offsetParent && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== 'visible')
          .map(e => e.textContent);
        return {
          iw: innerWidth,
          ih: innerHeight,
          sw: de.scrollWidth,
          sh: de.scrollHeight,
          court: r('court'),
          side: r('score'),
          nav: r('nav'),
          verdict: r('verdict'),
          bg,
          courtFill: court,
          open: document.querySelector('.sheet.open')?.id || null,
          clipped
        };
      });
      check(`${v.name}: no label is cut off`, lay.clipped.length === 0, lay.clipped);
      const m = await mapper(page);
      check(`${v.name}: no sideways scroll`, lay.sw <= lay.iw, { sw: lay.sw, iw: lay.iw });
      const two = v.w >= 900 || (v.w >= 700 && v.h <= 600);
      if (v.name === 'phone-short' || v.name === 'phone-landscape')
        check(`${v.name}: the page scrolls, with a court of usable size`, lay.sh > lay.ih && m.w >= 250, { sh: lay.sh, ih: lay.ih, w: Math.round(m.w) });
      else check(`${v.name}: everything fits one screen`, lay.sh <= lay.ih + 1, { sh: lay.sh, ih: lay.ih });
      if (v.dark) {
        const rgb = lay.bg.match(/\d+/g).map(Number);
        check(`${v.name}: dark palette applied to page and court`, rgb[0] + rgb[1] + rgb[2] < 120 && !/248, 250, 251/.test(lay.courtFill), {
          bg: lay.bg,
          court: lay.courtFill
        });
      }
      if (two) {
        check(
          `${v.name}: court left, controls in a right rail, a panel already open`,
          lay.court.right <= lay.side.left + 1 && lay.open === 'sheet-rally' && m.w >= 250,
          { courtRight: lay.court.right, sideLeft: lay.side.left, open: lay.open, w: Math.round(m.w) }
        );
      } else check(`${v.name}: drawn court at least 270 px wide, nothing drawn outside it`, m.w >= 270 && lay.open === null, Math.round(m.w));
      if (!v.mobile) {
        // mouse drag: no lift, same rule
        const a = m.px((await puck(page, 'S')).p),
          bq = m.px([8.4, 4.0]);
        await page.mouse.move(a.x, a.y);
        await page.mouse.down();
        await page.mouse.move((a.x + bq.x) / 2, (a.y + bq.y) / 2, { steps: 6 });
        await page.mouse.move(bq.x, bq.y, { steps: 6 });
        const shade = await page.evaluate(() => document.querySelectorAll('#court .reg-clear, #court .reg-level').length);
        await page.mouse.up();
        await sleep(200);
        const s = await state(page);
        check(
          `${v.name}: mouse drag shades the legal area and reports the fault`,
          shade === 2 && s.verdict === 'fault' && near((await puck(page, 'S')).p, [8.4, 4.0], 0.1),
          { shade, v: s.verdict }
        );
        await page.screenshot({ path: path.join(shots, v.name + '-fault.png') });
        await page.keyboard.press('ArrowDown');
        await sleep(900);
        check(`${v.name}: arrow down moves to the next rotation`, (await state(page)).rot === 1);
      }
      check(`${v.name}: no script errors`, errors.length === 0, errors);
      await ctx.close();
    }
  });

/* ================= every text fits: longest names, both languages, narrow phones ================= */
if (want('text fits'))
  await section('text fits', async () => {
    for (const [w, h, locale] of [
      [360, 640, 'it-IT'],
      [360, 640, 'en-GB'],
      [390, 740, 'it-IT'],
      [390, 740, 'en-GB']
    ]) {
      const { ctx, page, errors } = await open({ w, h, dpr: 2, mobile: true, locale });
      const lang = locale.slice(0, 2),
        LONG = 'Massimiliano14'; // 14 characters, the longest name the board accepts
      const P = {
        A: LONG,
        B: LONG,
        S: LONG,
        MB: LONG,
        BM: LONG,
        FL: LONG,
        FM: LONG,
        FR: LONG,
        BL: LONG,
        BR: LONG,
        hitter: LONG,
        passer: LONG,
        digger: LONG,
        server: LONG,
        mb: LONG,
        name: LONG,
        passers: [LONG, LONG, LONG, LONG].join(', '),
        za: format(lang, 'court.zone', { z: 1 }),
        zb: format(lang, 'court.zone', { z: 2 }),
        n: 9,
        rot: format(lang, 'court.rotation', { z: 6 }),
        phase: format(lang, 'court.phase.recv'),
        us: 25,
        them: 23,
        dist: '10,5',
        at: format(lang, 'rally.laneAt.BR')
      };
      const T = k => format(lang, k, P),
        first = x => {
          const i = x.indexOf('. ');
          return i < 0 ? x : x.slice(0, i + 1);
        };
      const strip = [];
      for (const k of Object.keys(catalogs.en)) {
        if (/^verdict\.(?!badge\.|hint\.)/.test(k) && k !== 'verdict.more')
          strip.push([k, T(k) + (/fault|level/.test(k) ? ' ' + format(lang, 'verdict.more', { n: 2 }) : '')]);
        if (/^verdict\.hint\./.test(k)) strip.push([k, T(k)]);
        if (/^rally\.explain\./.test(k)) strip.push([k, first(T(k))]);
        if (/^score\.log\.(point|sideout|lost|their)$/.test(k))
          strip.push([k + ' + libero out', T(k) + ' ' + T('score.log.libOut')], [k + ' + libero in', T(k) + ' ' + T('score.log.libIn')]);
      }
      strip.push(
        ['set end', T('score.log.setwon') + ' ' + T('score.set.next')],
        ['quiz question', T('quiz.q') + ' ' + T('quiz.how')],
        ['quiz fault', T('quiz.fault') + ' ' + first(T('verdict.fault.col'))],
        ['quiz far', T('quiz.far')],
        ['quiz ok', T('quiz.ok')]
      );
      const titles = Object.keys(catalogs.en)
        .filter(k => /^rally\.stage\./.test(k))
        .map(k => [T(k), '']);
      for (const b of ['clear', 'level', 'fault', 'free', 'softok', 'softoff']) titles.push([T('rally.stage.whistle'), T('verdict.badge.' + b)]);
      titles.push([T('app.tab.quiz') + ' 10/12', T('verdict.badge.fault')]);
      const bad = await page.evaluate(
        ({ strip, titles }) => {
          const out = [],
            el = document.getElementById('stageText'),
            h2 = document.getElementById('stageTitle'),
            badge = document.getElementById('badge');
          for (const [k, text] of strip) {
            el.textContent = text;
            if (el.scrollHeight > el.clientHeight + 1) out.push('strip ' + k + ' (' + text.length + ' characters)');
          }
          for (const [title, b] of titles) {
            h2.textContent = title;
            badge.textContent = b;
            badge.hidden = !b;
            if (h2.scrollWidth > h2.clientWidth + 1) out.push('title "' + title + '" beside badge "' + b + '"');
          }
          return out;
        },
        { strip, titles }
      );
      check(`${w} px, ${lang}: every sentence and title under the court fits with the longest names`, bad.length === 0, bad);

      // sheets with the longest names: nothing is cut off sideways
      await page.tap('#serveSwitch');
      await sleep(300);
      await page.tap('#tab-team');
      await sleep(300);
      for (const id of VB.IDS) await page.fill('#name-' + id, LONG);
      await sleep(300);
      const cut = () =>
        page.evaluate(() =>
          [...document.querySelectorAll('.sheet.open *, .controls *, #nav *')]
            .filter(
              e =>
                e.offsetParent &&
                e.children.length === 0 &&
                e.tagName !== 'TEXTAREA' &&
                e.tagName !== 'INPUT' &&
                e.scrollWidth > e.clientWidth + 1 &&
                getComputedStyle(e).overflow !== 'visible'
            )
            .map(e => (e.textContent || e.tagName).slice(0, 40))
        );
      const found = {};
      found.team = await cut();
      await page.tap('#tab-rally');
      await sleep(300);
      found.rallyReceive = await cut();
      await page.tap('#tab-rally');
      await sleep(200);
      await page.tap('#scen button[data-scen="attack"]');
      await sleep(500);
      await page.tap('#tab-rally');
      await sleep(300);
      found.rallyAttack = await cut();
      await page.tap('#tab-score');
      await sleep(300);
      found.score = await cut();
      await page.tap('#tab-quiz');
      await sleep(300);
      found.quiz = await cut();
      await page.tap('#tab-rules');
      await sleep(300);
      found.rules = await cut();
      const total = Object.values(found).reduce((n, a) => n + a.length, 0);
      check(`${w} px, ${lang}: no label in any sheet is cut off with the longest names`, total === 0, found);
      check(`${w} px, ${lang}: no script errors`, errors.length === 0, errors);
      await ctx.close();
    }
  });

/* ================= contrast of every label, both palettes ================= */
// WCAG 2.1 AA: 4.5:1 for text, 3:1 for large text (24 px, or 18.66 px bold). Controls that are switched off are skipped,
// and so are the giant zone numbers, which are a watermark behind the pucks (the zones are named in words as well).
const contrastAudit = page =>
  page.evaluate(() => {
    const parse = s => {
      const m = (s || '').match(/[\d.]+/g);
      return m && m.length >= 3 ? { c: m.slice(0, 3).map(Number), a: m.length > 3 ? +m[3] : 1 } : null;
    };
    const over = (top, a, under) => top.map((v, i) => v * a + under[i] * (1 - a));
    const lum = c => {
      const [r, g, b] = c.map(v => {
        v /= 255;
        return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const ratio = (a, b) => {
      const x = lum(a),
        y = lum(b);
      return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
    };
    const need = (px, weight) => (px >= 24 || (px >= 18.66 && weight >= 700) ? 3 : 4.5);
    const bgOf = el => {
      const chain = [];
      for (let e = el; e; e = e.parentElement) chain.unshift(e);
      let c = [255, 255, 255];
      for (const e of chain) {
        const p = parse(getComputedStyle(e).backgroundColor);
        if (p && p.a > 0) c = over(p.c, p.a, c);
      }
      return c;
    };
    const dimmed = el => {
      for (let e = el; e; e = e.parentElement) {
        if (e.matches(':disabled') || +getComputedStyle(e).opacity < 1) return true;
      }
      return false;
    };
    const out = [],
      seen = new Set();
    const note = (what, text, r, min) => {
      if (r + 1e-6 < min) {
        const k = what + '|' + text;
        if (!seen.has(k)) {
          seen.add(k);
          out.push(`${what} "${text}" ${r.toFixed(2)} (needs ${min})`);
        }
      }
    };
    for (const el of document.querySelectorAll('body *')) {
      if (el.closest('svg') || el.closest('script,style')) continue;
      if (!el.getClientRects().length) continue;
      const text = [...el.childNodes]
        .filter(n => n.nodeType === 3)
        .map(n => n.textContent.trim())
        .join(' ')
        .trim();
      const ph = (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') && !el.value ? el.placeholder : '';
      if (!text && !(el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || dimmed(el)) continue;
      const bg = bgOf(el),
        min = need(parseFloat(cs.fontSize), +cs.fontWeight);
      if (text || el.value) {
        const f = parse(cs.color);
        note(
          el.tagName.toLowerCase() + (el.id ? '#' + el.id : el.className ? '.' + String(el.className).split(' ')[0] : ''),
          (text || el.value).slice(0, 28),
          ratio(over(f.c, f.a, bg), bg),
          min
        );
      }
      if (ph) {
        const f = parse(getComputedStyle(el, '::placeholder').color);
        note('placeholder', ph.slice(0, 28), ratio(over(f.c, f.a, bg), bg), min);
      }
    }
    const svg = document.getElementById('court'),
      k = svg.getScreenCTM().a;
    const fill = (el, prop) => {
      const p = parse(getComputedStyle(el)[prop || 'fill']);
      return p ? p.c : null;
    };
    const px = el => parseFloat(el.getAttribute('font-size') || getComputedStyle(el).fontSize) * k;
    const surfaces = ['.c-court', '.c-front', '.c-opp', '.c-free'].map(q => fill(svg.querySelector(q)));
    for (const t of svg.querySelectorAll('text')) {
      if (!t.textContent.trim() || t.classList.contains('c-zone') || !t.getClientRects().length) continue;
      const cs = getComputedStyle(t);
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      const fg = fill(t),
        min = need(px(t), +cs.fontWeight);
      let bgs;
      if (t.classList.contains('code')) bgs = [fill(t.parentNode.querySelector('.disc'))];
      else if (t.classList.contains('zt')) bgs = [fill(t.parentNode.querySelector('.zb'))];
      else if (t.classList.contains('name')) bgs = [fill(t, 'stroke')];
      else bgs = surfaces;
      for (const b of bgs) note('court ' + (t.getAttribute('class') || 'text'), t.textContent.slice(0, 20), ratio(fg, b), min);
    }
    return out;
  });
if (want('contrast'))
  await section('contrast', async () => {
    for (const dark of [false, true]) {
      const { ctx, page, errors } = await open({ w: 390, h: 740, dpr: 2, mobile: true, dark });
      const pal = dark ? 'dark' : 'light',
        bad = {};
      const add = async where => {
        const r = await contrastAudit(page);
        if (r.length) bad[where] = r;
      };
      await add('our serve');
      await page.tap('#serveSwitch');
      await sleep(900);
      await add('receive, legal');
      await dragPuckTo(page, 'S', [8.4, 4.0]);
      await sleep(300);
      check(`contrast, ${pal}: the fault is on screen while it is measured`, (await state(page)).verdict === 'fault');
      await add('receive, fault');
      await dragPuckTo(page, 'S', [8.5, 5.1]);
      await sleep(300);
      check(`contrast, ${pal}: the tight verdict is on screen while it is measured`, (await state(page)).verdict === 'level');
      await add('receive, level');
      await page.tap('#tab-team');
      await sleep(300);
      await page.fill('#name-S', 'Anna');
      await page.fill('#name-OH1', 'Bea');
      await sleep(300);
      await add('team');
      for (const tab of ['rally', 'score', 'quiz', 'rules']) {
        await page.tap('#tab-' + tab);
        await sleep(300);
        await add(tab);
      }
      await page.tap('#tab-rules');
      await sleep(200);
      await page.tap('#btnUs');
      await sleep(700);
      await add('after a rally');
      await page.tap('#scen button[data-scen="attack"]');
      await sleep(600);
      await add('they attack');
      // the offer shown when the link carries a setup, and the toast shown when that code is damaged
      const withNames = VB.defaultStore();
      withNames.names.S = 'Marta';
      const good = VB.encodeSetup(withNames);
      const b = await open({ w: 390, h: 740, dpr: 2, mobile: true, dark }, good);
      check(`contrast, ${pal}: the setup offer is on screen while it is measured`, await b.page.evaluate(() => !document.getElementById('banner').hidden));
      const offer = await contrastAudit(b.page);
      if (offer.length) bad['setup offer'] = offer;
      await b.ctx.close();
      const c = await open({ w: 390, h: 740, dpr: 2, mobile: true, dark }, good.slice(0, -4) + (good.endsWith('aaaa') ? 'bbbb' : 'aaaa'));
      check(
        `contrast, ${pal}: the toast is on screen while it is measured`,
        await c.page.evaluate(
          () => document.getElementById('toast').classList.contains('on') && getComputedStyle(document.getElementById('toast')).opacity === '1'
        )
      );
      const toast = await contrastAudit(c.page);
      if (toast.length) bad.toast = toast;
      await c.ctx.close();
      check(`contrast, ${pal}: every label and every puck meets WCAG AA`, Object.keys(bad).length === 0, bad);
      check(`contrast, ${pal}: no script errors`, errors.length === 0, errors);
      await ctx.close();
    }
  });

/* ================= theme from the system setting, broken saved data ================= */
if (want('theme'))
  await section('theme', async () => {
    const { ctx, page, errors } = await open({ w: 390, h: 740, mobile: true });
    const bg = () =>
      page.evaluate(() =>
        getComputedStyle(document.body)
          .backgroundColor.match(/\d+/g)
          .map(Number)
          .reduce((a, b) => a + b, 0)
      );
    const light = await bg();
    await page.emulateMedia({ colorScheme: 'dark' });
    const dark = await bg();
    await page.emulateMedia({ colorScheme: 'light' });
    check('theme: the system setting picks the palette, also when it changes while the board is open', light > 600 && dark < 120, { light, dark });
    // the bars' colour: one theme-color tag, the page colour of the scheme, kept in step when the scheme changes (#33)
    const bar = () => page.evaluate(() => [...document.querySelectorAll('meta[name="theme-color"]')].map(m => m.getAttribute('content')));
    const barLight = await bar();
    await page.emulateMedia({ colorScheme: 'dark' });
    await sleep(100);
    const barDark = await bar();
    await page.emulateMedia({ colorScheme: 'light' });
    await sleep(100);
    const barBack = await bar();
    check(
      'theme: one theme-color, the page colour of the scheme, also after the scheme changes',
      barLight.join() === '#eef1f4' && barDark.join() === '#0b1016' && barBack.join() === '#eef1f4',
      { barLight, barDark, barBack }
    );
    await page.evaluate(() => {
      localStorage.setItem('vrb3', '{"v":1,"names":{"S":"Anna"},"wf":{"0r":{"S":["x",2]}},"match":{"step":99}');
    });
    await page.reload();
    await page.waitForSelector('#court g.puck');
    await sleep(400);
    const s = await state(page);
    check(
      'saved data that is cut off or invalid is ignored and the board starts clean',
      errors.length === 0 && s.rot === 0 && s.us === '0' && (await puck(page, 'S')).name === '',
      { errors, s }
    );
    await ctx.close();
  });

/* ================= storage switched off ================= */
if (want('storage'))
  await section('storage', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 740 }, isMobile: true, hasTouch: true });
    await ctx.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw new Error('denied');
        }
      });
    });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(url);
    await page.waitForSelector('#court g.puck');
    await sleep(400);
    await page.tap('#btnUs');
    await sleep(600);
    const s = await state(page);
    check(
      'no storage: the board still loads and scores, and says that nothing is kept',
      errors.length === 0 &&
        s.us === '1' &&
        /keep data/.test(await page.evaluate(() => document.getElementById('toast').textContent + document.body.textContent)),
      { errors, us: s.us }
    );
    await ctx.close();
  });

/* ================= keyboard focus stays on the sheet control that was used ================= */
if (want('focus'))
  await section('focus', async () => {
    const { ctx, page } = await open({ w: 390, h: 740, mobile: true });
    await page.tap('#scen button[data-scen="attack"]');
    await sleep(900);
    await page.tap('#tab-rally');
    await sleep(350);
    const before = await page.evaluate(() => {
      const b = document.querySelector('#sheet-rally [data-act="lane"]');
      b.focus();
      return { act: b.dataset.act, v: b.dataset.v };
    });
    await page.keyboard.press('Enter');
    await sleep(350);
    const after = await page.evaluate(() => {
      const a = document.activeElement;
      return a?.dataset ? { act: a.dataset.act, v: a.dataset.v } : null;
    });
    check('focus: a sheet control keeps keyboard focus after it is used', !!after && after.act === before.act && after.v === before.v, { before, after });
    // closing a sheet hides everything in it; focus must not fall to <body>
    const focused = () => page.evaluate(() => document.activeElement?.id || document.activeElement?.tagName);
    await page.keyboard.press('Escape');
    await sleep(400);
    const byEsc = await focused();
    await page.click('#tab-team');
    await sleep(350);
    await page.focus('#sheet-team [data-act="close"]');
    await page.keyboard.press('Enter');
    await sleep(400);
    const byX = await focused();
    check('focus: closing a sheet with Escape or its × button puts focus back on its tab', byEsc === 'tab-rally' && byX === 'tab-team', { byEsc, byX });
    await ctx.close();
    // wide layout: the side column scrolls, and a scroll box clips what sticks out of it, focus rings included
    const wide = await open({ w: 1280, h: 800 });
    await wide.page.keyboard.press('Tab');
    const ring = await wide.page.evaluate(() => {
      const b = document.getElementById('btnUs'),
        side = document.querySelector('.side');
      b.focus();
      const o = getComputedStyle(b),
        out = parseFloat(o.outlineWidth) + parseFloat(o.outlineOffset),
        r = b.getBoundingClientRect(),
        sr = side.getBoundingClientRect();
      return { out, room: { top: r.top - sr.top, left: r.left - sr.left, right: sr.right - r.right }, focused: document.activeElement === b };
    });
    check(
      'focus: in the wide layout the first score button has room for its whole focus ring',
      ring.focused && ring.out > 0 && ring.room.top >= ring.out && ring.room.left >= ring.out && ring.room.right >= ring.out,
      ring
    );
    await wide.ctx.close();
  });

/* ================= what screen readers get: names, groups, live regions ================= */
if (want('names'))
  await section('names', async () => {
    const { ctx, page, errors } = await open({ w: 390, h: 740, mobile: true });
    const T = (k, p) => format('en', k, p);
    const named = (role, name) => page.getByRole(role, { name, exact: true }).count();
    await page.tap('#btnUs');
    await sleep(500);
    const score = {
      us: await named('button', `${T('score.us')} 1. ${T('score.aria.usWon')}`),
      them: await named('button', `${T('score.them')} 0. ${T('score.aria.themWon')}`)
    };
    check('names: the "Us" and "Them" buttons are named with their word and their score', score.us === 1 && score.them === 1, score);
    const v0 = await page.evaluate(() => {
      const b = document.getElementById('verdict');
      return {
        live: b.getAttribute('aria-live'),
        textLive: document.getElementById('stageText').getAttribute('aria-live'),
        expanded: b.getAttribute('aria-expanded'),
        controls: b.getAttribute('aria-controls')
      };
    });
    await page.tap('#verdict');
    await sleep(400);
    const v1 = await page.evaluate(() => document.getElementById('verdict').getAttribute('aria-expanded'));
    check(
      'names: the verdict text is the live region, and on a phone the verdict says whether the Rally sheet is open',
      v0.live === null && v0.textLive === 'polite' && v0.expanded === 'false' && v0.controls === 'sheet-rally' && v1 === 'true',
      { v0, v1 }
    );
    await page.tap('#tab-score');
    await sleep(400);
    const group = page.getByRole('group', { name: T('score.to'), exact: true });
    const inGroup = { groups: await group.count(), b25: await group.getByRole('button', { name: '25', exact: true }).count() };
    check('names: a group of choices is named by its label ("Played to" holds 25 and 15)', inGroup.groups === 1 && inGroup.b25 === 1, inGroup);
    await page.tap('#tab-team');
    await sleep(400);
    const regions = await page.evaluate(() => document.querySelectorAll('#sheet-team [role="status"]').length);
    await page.fill('#importText', 'not a code');
    await page.tap('[data-act="read"]');
    await sleep(400);
    const err = await page.evaluate(() => !!document.getElementById('importPreview')?.closest('[role="status"]'));
    check('names: Team sheet messages appear inside status regions that are there before them', regions >= 2 && err, { regions, err });
    await page.tap('#tab-rules');
    await sleep(400);
    const fig = await page.evaluate(() => document.querySelector('.feet-fig')?.getAttribute('aria-label'));
    check('names: the Rules diagram has a short name of its own', fig === T('rules.diagram'), fig);
    check('names: no script errors', errors.length === 0, errors);
    await ctx.close();
  });

/* ================= keyboard: the scrubber's arrows, and Escape from a text field ================= */
if (want('keys'))
  await section('keys', async () => {
    const { ctx, page, errors } = await open({ w: 390, h: 740, mobile: true });
    await page.focus('#scrub');
    const s0 = await state(page);
    await page.keyboard.press('ArrowUp');
    await sleep(1500);
    const s1 = await state(page);
    check(
      'keys: with the scrubber focused, ↑ moves it to the next stage and leaves the rotation alone',
      s0.scrub === 0 && Math.abs(s1.scrub - 1) < 0.01 && s1.rot === s0.rot,
      { before: { scrub: s0.scrub, rot: s0.rot }, after: { scrub: s1.scrub, rot: s1.rot } }
    );
    await page.evaluate(() => document.activeElement?.blur());
    await page.keyboard.press('ArrowDown');
    await sleep(900);
    check('keys: away from the scrubber, ↓ still changes the rotation', (await state(page)).rot !== s1.rot, (await state(page)).rot);
    await page.click('#tab-team');
    await sleep(350);
    await page.focus('#name-S');
    await page.keyboard.press('Escape');
    await sleep(400);
    check('keys: Escape closes a sheet while one of its text fields has focus', (await state(page)).sheet === null, (await state(page)).sheet);
    check('keys: no script errors', errors.length === 0, errors);
    await ctx.close();
  });

/* ================= a name field shows the cleaned name once it is left (#8) ================= */
if (want('name field'))
  await section('name field', async () => {
    const { ctx, page, errors } = await open({ w: 390, h: 740, mobile: true });
    await page.tap('#tab-team');
    await sleep(300);
    await page.focus('#name-S');
    await page.keyboard.type('  anna   b  ', { delay: 10 });
    await sleep(200);
    const typing = await page.inputValue('#name-S');
    check('name field: what is typed stays as typed while the field has focus', typing === '  anna   b  ', typing);
    await page.tap('#sheet-team [data-act="libero"]');
    await sleep(300); // the step from the issue: use another control
    const left = await page.evaluate(() => ({ value: document.getElementById('name-S').value, focused: document.activeElement?.id === 'name-S' }));
    check('name field: once left, the field shows the name as stored, without the outer spaces', left.value === 'anna   b' && !left.focused, left);
    check('name field: no script errors', errors.length === 0, errors);
    await ctx.close();
  });

/* ================= reduced motion: steps land at once, hold about 800 ms, and a new rally does not glide ================= */
if (want('reduced motion'))
  await section('reduced motion', async () => {
    const { ctx, page, errors } = await open({ w: 390, h: 740, mobile: true, reduce: true });
    await page.tap('#serveSwitch');
    await sleep(300); // we receive: a rally of five moments
    await page.tap('#btnNext');
    await sleep(120);
    const s = await state(page);
    check('reduced motion: next stage lands at once', s.scrub === 1, { scrub: s.scrub });
    await page.tap('#btnPrev');
    await sleep(200);
    // play the rally and read the timeline (the scrubber follows it in steps of 0.01) every 20 ms
    const run = await page.evaluate(
      () =>
        new Promise(done => {
          const scrub = document.getElementById('scrub'),
            seen = [[0, +scrub.value]],
            t0 = performance.now();
          document.getElementById('btnPlay').click();
          const id = setInterval(() => {
            const t = performance.now() - t0;
            seen.push([Math.round(t), +scrub.value]);
            if (t > 2700) {
              clearInterval(id);
              done({ seen, max: +scrub.max });
            }
          }, 20);
        })
    );
    const between = run.seen.filter(([, v]) => Math.abs(v - Math.round(v)) > 0.001),
      lands = [];
    for (let i = 1; i < run.seen.length; i++) if (Math.round(run.seen[i][1]) !== Math.round(run.seen[i - 1][1])) lands.push(run.seen[i][0]);
    const holds = lands.slice(1).map((t, i) => t - lands[i]);
    check('reduced motion: playing, each step lands at once (the timeline never stops between two steps)', run.max >= 3 && between.length <= 1, {
      between: between.slice(0, 5),
      max: run.max
    });
    check('reduced motion: playing, each step holds about 800 ms', lands.length >= 3 && lands[0] < 150 && holds.every(h => h >= 650 && h <= 1000), {
      lands,
      holds
    });
    // a different rally (another rotation): the pucks are at their new spots at once
    const jump = await page.evaluate(
      () =>
        new Promise(done => {
          const at = () => document.querySelector('#court g.puck[data-id="S"]').getAttribute('transform');
          const rots = [...document.querySelectorAll('#rots button')],
            on = rots.findIndex(b => b.getAttribute('aria-pressed') === 'true');
          const before = at();
          rots[(on + 3) % rots.length].click();
          setTimeout(() => {
            const early = at();
            setTimeout(() => done({ before, early, late: at() }), 900);
          }, 80);
        })
    );
    check('reduced motion: a rally change lands at once, without a glide', jump.late !== jump.before && jump.early === jump.late, jump);
    // fades stay: sheets and the toast fade in and out, without sliding
    await page.tap('#tab-team');
    await sleep(400);
    const fades = await page.evaluate(() => {
      const css = el => {
        const c = getComputedStyle(el);
        return { prop: c.transitionProperty, dur: c.transitionDuration, transform: c.transform };
      };
      const toast = document.getElementById('toast');
      return { open: css(document.querySelector('.sheet.open')), closed: css(document.querySelector('.sheet:not(.open)')), toast: css(toast) };
    });
    const fade = c => c.prop.split(', ').includes('opacity') && !c.prop.includes('transform') && c.dur.split(', ').some(d => parseFloat(d) > 0);
    check(
      'reduced motion: sheets and the toast still fade in and out, without moving',
      fade(fades.open) && fade(fades.closed) && fade(fades.toast) && fades.open.transform === 'none' && fades.closed.transform === 'none',
      fades
    );
    await page.tap('#tab-team');
    await sleep(300);
    check('reduced motion: no script errors', errors.length === 0, errors);
    await ctx.close();
    // the setting can change while the board is open: steps land at once from then on
    const live = await open({ w: 390, h: 740, mobile: true });
    await live.page.emulateMedia({ reducedMotion: 'reduce' });
    await sleep(100);
    await live.page.tap('#btnNext');
    await sleep(120);
    const ls = await state(live.page);
    check('reduced motion: turned on while the board is open, the next stage lands at once', ls.scrub === 1 && live.errors.length === 0, {
      scrub: ls.scrub,
      errors: live.errors
    });
    await live.ctx.close();
  });

/* ================= the window resized between the narrow and the wide layout while the page is open ================= */
if (want('resize'))
  await section('resize', async () => {
    const { ctx, page, errors } = await open({ w: 390, h: 740 });
    const look = () =>
      page.evaluate(() => ({
        sheet: document.querySelector('.sheet.open')?.id || null,
        scrim: !document.getElementById('scrim').hidden,
        verdictTab: document.getElementById('verdict').tabIndex
      }));
    const size = async (width, height) => {
      await page.setViewportSize({ width, height });
      await sleep(450);
      return look();
    };
    let s = await look();
    check('resize: narrow, at start no sheet is open, no scrim, the verdict is in the tab order', s.sheet === null && !s.scrim && s.verdictTab === 0, s);
    await page.click('#tab-score');
    await sleep(400);
    s = await look();
    check('resize: narrow, an open sheet has the scrim behind it', s.sheet === 'sheet-score' && s.scrim, s);
    s = await size(1280, 800);
    check(
      'resize: narrow to wide, the open sheet stays, the scrim goes, the verdict leaves the tab order',
      s.sheet === 'sheet-score' && !s.scrim && s.verdictTab === -1,
      s
    );
    s = await size(390, 740);
    check('resize: wide to narrow, the sheet closes and the verdict is back in the tab order', s.sheet === null && !s.scrim && s.verdictTab === 0, s);
    s = await size(1280, 800);
    check('resize: narrow to wide with no sheet open, the Rally sheet opens', s.sheet === 'sheet-rally' && !s.scrim && s.verdictTab === -1, s);
    await page.click('#tab-quiz');
    await sleep(400);
    await page.click('[data-act="quizStart"]');
    await sleep(500);
    s = await size(390, 740);
    check('resize: wide to narrow during a quiz, the quiz stays open, with no scrim', s.sheet === 'sheet-quiz' && !s.scrim, s);
    check('resize: no script errors', errors.length === 0, errors);
    await ctx.close();
  });

/* ================= rotations tapped quickly while the pucks are still gliding ================= */
/* ================= layout edges: the CSS layouts and the board's JS agree on either side of each breakpoint ================= */
if (want('breakpoints'))
  await section('breakpoints', async () => {
    // [width, height, two columns?, short phone?]; the queries live in styles.css (@custom-variant) and uiState.ts
    const edges = [
      [899, 800, false, false],
      [900, 800, true, false],
      [700, 600, true, false],
      [700, 601, false, true],
      [899, 700, false, true],
      [899, 701, false, false]
    ];
    const seen = [];
    for (const [w, h, wide, short] of edges) {
      const { ctx, page } = await open({ w, h });
      const got = await page.evaluate(() => ({
        css: getComputedStyle(document.getElementById('app')).display === 'grid',
        js: !!document.querySelector('.sheet.open'), // in two columns the board opens a sheet by itself (onWide)
        short: getComputedStyle(document.documentElement).getPropertyValue('--nav-h').trim() === '50px'
      }));
      seen.push({ at: w + 'x' + h, ...got, ok: got.css === wide && got.js === wide && got.short === short });
      await ctx.close();
    }
    check(
      'breakpoints: on either side of each layout edge, the CSS layout and the board agree',
      seen.every(x => x.ok),
      seen.filter(x => !x.ok)
    );
  });

if (want('rapid'))
  await section('rapid', async () => {
    const a = await open({ w: 390, h: 740, mobile: true });
    for (const step of [1, 2, 3, 4]) {
      await a.page.tap(`#rots button[data-step="${step}"]`);
      await sleep(60);
    }
    await sleep(1200);
    const b = await open({ w: 390, h: 740, mobile: true });
    await b.page.tap('#rots button[data-step="4"]');
    await sleep(1200);
    const off = [];
    for (const id of VB.IDS) {
      const pa = await puck(a.page, id),
        pb = await puck(b.page, id);
      if (pa.shown !== pb.shown || (pb.shown && !near(pa.p, pb.p, 0.05))) off.push({ id, rapid: pa.p, once: pb.p });
    }
    check('rapid: pucks settle on the last rotation tapped during a glide', off.length === 0, off);
    await a.ctx.close();
    await b.ctx.close();
  });

/* ================= pucks start where the core puts them ================= */
if (want('load'))
  await section('load', async () => {
    for (const [w, h, mobile] of [
      [390, 740, true],
      [1280, 800, false]
    ]) {
      const { ctx, page } = await open({ w, h, mobile });
      const S = VB.defaultStore(),
        cur = VB.buildScript(S, { step: 0, weServe: true, ...S.view });
      const off = [];
      for (const id of VB.IDS) {
        const want = cur.L.court.includes(id) ? cur.poses[0][id].p : cur.bench[id];
        const got = (await puck(page, id)).p;
        if (want && !near(got, want, 0.01)) off.push({ id, want, got });
      }
      check(`load ${w} px: pucks start on the spots the core gives`, off.length === 0, off);
      await ctx.close();
    }
  });

/* ================= dragging a puck at the whistle ================= */
if (want('drag'))
  await section('drag', async () => {
    const { ctx, page } = await open({ w: 390, h: 740, mobile: true });
    const p = (await puck(page, 'OH1')).p,
      target = [p[0] + 1, p[1]];
    await dragPuckTo(page, 'OH1', target);
    await sleep(300);
    const after = (await puck(page, 'OH1')).p,
      wf = (await saved(page))?.wf || {};
    check('drag: a whistle puck can be moved and stays where it is dropped', near(after, target, 0.05) && Object.keys(wf).length === 1, { target, after, wf });
    await ctx.close();
  });

/* ================= the Rally sheet is not rebuilt while a puck moves ================= */
if (want('probe'))
  await section('probe', async () => {
    const { ctx, page } = await open({ w: 1280, h: 800, mobile: true });
    await page.evaluate(() => {
      document.querySelector('#sheet-rally button').__probe = 1;
    });
    const p = (await puck(page, 'OH1')).p;
    let kept = null;
    await dragPuckTo(page, 'OH1', [p[0] + 1, p[1]], {
      during: async () => {
        kept = await page.evaluate(() => [...document.querySelectorAll('#sheet-rally button')].some(b => b.__probe === 1 && b.isConnected));
      }
    });
    check('drag: the Rally sheet is not rebuilt while a puck is dragged', kept === true, kept);
    await ctx.close();
  });

/* ================= no text shows an unreplaced {placeholder}, in either language ================= */
if (want('placeholders'))
  await section('placeholders', async () => {
    for (const locale of ['en-GB', 'it-IT']) {
      const lang = locale.slice(0, 2);
      const { ctx, page } = await open({ w: 390, h: 740, mobile: true, locale, reduce: true });
      const tap = sel =>
        page.tap(sel).catch(e => {
          throw new Error(`tap ${sel}: ${e.message.split('\n')[0]}`);
        });
      const seen = {}; // {placeholder} -> where it was first seen
      const look = async where => {
        const found = await page.evaluate(() => {
          const out = new Set(),
            add = s => {
              for (const m of (s || '').match(/\{[a-zA-Z]+\}/g) || []) out.add(m);
            };
          // biome-ignore lint/performance/useDomNodeTextContent: only text a person can see; textContent would also read closed sheets and inline script
          add(document.body.innerText);
          for (const el of document.querySelectorAll('[aria-label], [aria-valuetext], [placeholder], [title]'))
            for (const a of ['aria-label', 'aria-valuetext', 'placeholder', 'title']) add(el.getAttribute(a));
          return [...out];
        });
        for (const h of found) seen[h] ??= where;
      };
      const sheet = async (name, then) => {
        await tap('#tab-' + name);
        await sleep(300);
        await look(name + ' sheet');
        if (then) await then();
        await tap('#tab-' + name);
        await sleep(300);
      };
      for (const serve of ['first', 'switched']) {
        for (const scen of ['start', 'attack', 'free']) {
          await tap(`#scen button[data-scen="${scen}"]`);
          await sleep(200);
          for (let i = 0; i < 8; i++) {
            await look(`${scen}, serve ${serve}, stage ${i + 1}`);
            await tap('#btnNext');
            await sleep(150);
          }
          await sheet('rally');
        }
        await tap('#serveSwitch');
        await sleep(200);
      }
      await tap('#scen button[data-scen="start"]');
      await sleep(200);
      await dragPuckTo(page, 'S', [8.4, 4.0]);
      await sleep(300);
      await look('a fault at the whistle');
      for (const b of ['#btnUs', '#btnUs', '#btnThem', '#btnUs']) {
        await tap(b);
        await sleep(150);
      }
      await sheet('score');
      await sheet('team', async () => {
        await page.fill('#importText', 'vrb-not-a-code');
        await sleep(300);
        await look('team sheet, a broken code');
      });
      await sheet('rules');
      await tap('#tab-quiz');
      await sleep(300);
      await look('quiz sheet');
      await tap('#sheet-quiz [data-act="quizStart"]');
      await sleep(300);
      await look('quiz question');
      const m = await mapper(page),
        spot = m.px([4.5, 5.0]); // answer by tapping the court, then check
      await page.touchscreen.tap(spot.x, spot.y);
      await sleep(250);
      await tap('#sheet-quiz [data-act="quizCheck"]');
      await sleep(300);
      await look('quiz answer');
      await ctx.close();
      // the laptop layout shows the header and keeps a sheet open beside the court
      const wide = await open({ w: 1280, h: 800, locale, reduce: true });
      // biome-ignore lint/performance/useDomNodeTextContent: as above, only the text on screen
      const found = await wide.page.evaluate(() => document.body.innerText.match(/\{[a-zA-Z]+\}/g) || []);
      for (const h of found) seen[h] ??= 'laptop layout';
      await wide.ctx.close();
      check(`placeholders, ${lang}: no visible text or label shows an unreplaced {placeholder}`, Object.keys(seen).length === 0, seen);
    }
  });

/* ================= press and glide: steps during a glide, the touch lift, interrupted glides, pressed buttons, sheets ================= */
if (want('press and glide'))
  await section('press and glide', async () => {
    const { ctx, page, errors } = await open({ w: 390, h: 740, mobile: true });
    await page.tap('#serveSwitch'); // we receive: a rally of five moments
    await sleep(900);

    // two quick → presses during a glide go two stages on
    await page.keyboard.press('ArrowRight');
    await sleep(120);
    await page.keyboard.press('ArrowRight');
    await sleep(2600);
    const two = await state(page);
    check('press and glide: two → presses during a glide land two stages on', two.scrub === 2, { scrub: two.scrub });
    await page.tap('#btnPrev');
    await page.tap('#btnPrev');
    await sleep(1800);

    // a puck held still under a finger rises above it; let go without moving, it drops back and nothing is saved
    const m = await mapper(page);
    const rest = await puck(page, 'S'),
      savedBefore = JSON.stringify(await saved(page));
    const cdp = await ctx.newCDPSession(page);
    const spot = m.px(rest.p),
      tp = [{ x: Math.round(spot.x), y: Math.round(spot.y), id: 1, radiusX: 8, radiusY: 8, force: 1 }];
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: tp });
    await sleep(300);
    const held = await puck(page, 'S');
    const liftPx = (rest.p[1] - held.p[1]) * 100 * m.k;
    check('press and glide: a puck held still under a finger rises above it', Math.abs(liftPx - LIFT) < 8 && Math.abs(held.p[0] - rest.p[0]) < 0.01, {
      liftPx: Math.round(liftPx)
    });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await cdp.detach();
    await sleep(400);
    const back = await puck(page, 'S');
    check(
      'press and glide: let go without moving, the puck drops back to its spot and nothing is saved',
      near(back.p, rest.p, 0.005) && JSON.stringify(await saved(page)) === savedBefore,
      { rest: rest.p, back: back.p }
    );

    // a rally change while the pucks glide carries on from their speed, instead of starting again from rest
    const carry = await page.evaluate(
      () =>
        new Promise(done => {
          const g = () => {
            const m = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(document.querySelector('#court g.puck[data-id="S"]').getAttribute('transform'));
            return [+m[1], +m[2]];
          };
          document.getElementById('btnNext').click();
          setTimeout(() => {
            const rots = [...document.querySelectorAll('#rots button')],
              on = rots.findIndex(b => b.getAttribute('aria-pressed') === 'true');
            const p0 = g(),
              t0 = performance.now(),
              seen = [];
            rots[(on + 3) % rots.length].click();
            const frame = () => {
              const t = performance.now() - t0;
              seen.push([t, g()]);
              if (t < 1000) requestAnimationFrame(frame);
              else {
                const end = seen[seen.length - 1][1],
                  d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
                const early = seen.find(([t]) => t >= 60) || seen[0];
                done({ frac: d(early[1], p0) / Math.max(1, d(end, p0)), at: Math.round(early[0]), travel: Math.round(d(end, p0)) });
              }
            };
            requestAnimationFrame(frame);
          }, 250);
        })
    );
    check("press and glide: a rally change during a glide carries on from the pucks' speed", carry.travel > 40 && carry.frac > 0.12, carry);

    // the ball fades in as the pucks arrive at a new rally, instead of popping in when they stop
    await sleep(600);
    const ball = await page.evaluate(
      () =>
        new Promise(done => {
          const rots = [...document.querySelectorAll('#rots button')],
            on = rots.findIndex(b => b.getAttribute('aria-pressed') === 'true'),
            seen = [],
            t0 = performance.now();
          rots[(on + 1) % rots.length].click();
          const frame = () => {
            seen.push(+document.getElementById('ball').getAttribute('opacity'));
            if (performance.now() - t0 < 1000) requestAnimationFrame(frame);
            else done({ between: seen.filter(o => o > 0.05 && o < 0.95).length, last: seen[seen.length - 1] });
          };
          requestAnimationFrame(frame);
        })
    );
    check('press and glide: the ball fades in as the pucks arrive at a new rally', ball.between >= 2 && ball.last === 1, ball);

    // the arrows to the next moment fade in
    await sleep(300);
    const arrows = await page.evaluate(() => [...document.querySelectorAll('#court .route')].map(r => getComputedStyle(r).animationName));
    check('press and glide: the arrows to the next moment fade in', arrows.length > 0 && arrows.every(a => a === 'fade-in'), arrows);

    // every button gives way under a press (forced :active, so nothing is clicked), the Team sheet's included
    await page.tap('#tab-team');
    await sleep(400);
    const press = await ctx.newCDPSession(page);
    await press.send('DOM.enable');
    await press.send('CSS.enable');
    const { root } = await press.send('DOM.getDocument', { depth: -1 });
    const { nodeIds } = await press.send('DOM.querySelectorAll', { nodeId: root.nodeId, selector: 'button:not(:disabled)' });
    for (const nodeId of nodeIds) await press.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: ['active'] });
    await sleep(300);
    const scales = await page.evaluate(() =>
      [...document.querySelectorAll('button:not(:disabled)')].map(b => ({
        id: b.id || b.getAttribute('aria-label') || b.textContent.trim(),
        s: getComputedStyle(b).scale
      }))
    );
    for (const nodeId of nodeIds) await press.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: [] });
    await press.detach();
    const flat = scales.filter(b => !(+b.s > 0.95 && +b.s < 1));
    check('press and glide: every button gives way a little under a press', scales.length > 30 && flat.length === 0, { buttons: scales.length, flat });
    await page.tap('#tab-team');
    await sleep(400);

    // from one sheet straight to another: the new one is there at once, the old one gone
    await page.tap('#tab-team');
    await sleep(500);
    await page.tap('#tab-rules');
    await sleep(40);
    const swap = await page.evaluate(() => ({
      top: document.getElementById('sheet-rules').getBoundingClientRect().top,
      old: getComputedStyle(document.getElementById('sheet-team')).visibility
    }));
    await sleep(500);
    const settled = await page.evaluate(() => document.getElementById('sheet-rules').getBoundingClientRect().top);
    check('press and glide: from one sheet straight to another, neither slides', Math.abs(swap.top - settled) < 2 && swap.old === 'hidden', {
      ...swap,
      settled
    });
    const speeds = await page.evaluate(() => {
      const dur = el => parseFloat(getComputedStyle(el).transitionDuration.split(', ')[0]);
      return { open: dur(document.getElementById('sheet-rules')), close: dur(document.getElementById('sheet-team')) };
    });
    check('press and glide: a sheet closes faster than it opens', speeds.close > 0 && speeds.close < speeds.open, speeds);
    await page.tap('#tab-rules');
    await sleep(300);
    // the DevTools sessions above make Chrome fetch the manifest, which file:// refuses; the board itself never asks
    const real = errors.filter(e => !/manifest\.webmanifest/.test(e));
    check('press and glide: no script errors', real.length === 0, real);
    await ctx.close();

    // with a mouse, the button under the pointer is tinted
    const lap = await open({ w: 1280, h: 800 });
    await lap.page.hover('#btnNext');
    await sleep(150);
    const tint = await lap.page.evaluate(() => getComputedStyle(document.getElementById('btnNext')).backgroundImage);
    check('press and glide: with a mouse, the button under the pointer is tinted', /gradient/.test(tint), { tint });
    // with a mouse a press darkens instead of shrinking, so a click just inside a button's edge still counts
    const r = await lap.page.evaluate(() => {
      const b = document.getElementById('btnUs').getBoundingClientRect();
      return { x: b.left + 1, y: b.top + b.height / 2 };
    });
    await lap.page.mouse.move(r.x, r.y);
    await lap.page.mouse.down();
    await sleep(200);
    const pressed = await lap.page.evaluate(() => {
      const c = getComputedStyle(document.getElementById('btnUs'));
      return { scale: c.scale, tint: c.backgroundImage };
    });
    await lap.page.mouse.up();
    await sleep(400);
    const us = (await state(lap.page)).us;
    check(
      'press and glide: with a mouse, a pressed button darkens and keeps its size, so a click at its edge counts',
      pressed.scale === 'none' && /0\.24/.test(pressed.tint) && us === '1',
      { ...pressed, us }
    );
    // in two columns the verdict strip opens nothing, so it shows no tint under the mouse
    await lap.page.hover('#verdict');
    await sleep(150);
    const vt = await lap.page.evaluate(() => getComputedStyle(document.getElementById('verdict')).backgroundImage);
    check('press and glide: in two columns the verdict strip, which opens nothing, shows no tint', vt === 'none', { vt });
    // a switch that is on keeps its colour under the mouse and still gets the tint (the two set different properties)
    await lap.page.hover('[data-act="lines"]');
    await sleep(150);
    const sw = await lap.page.evaluate(() => {
      const t = document.querySelector('[data-act="lines"]'),
        c = getComputedStyle(t.querySelector('.sw')),
        probe = document.body.appendChild(document.createElement('i'));
      probe.style.backgroundColor = 'var(--ok)';
      const ok = getComputedStyle(probe).backgroundColor;
      probe.remove();
      return { on: t.getAttribute('aria-pressed'), tint: c.backgroundImage, color: c.backgroundColor, ok };
    });
    check(
      'press and glide: with a mouse, a switch that is on keeps its colour and shows the tint',
      sw.on === 'true' && /gradient/.test(sw.tint) && sw.color === sw.ok,
      sw
    );
    await lap.ctx.close();

    // a phone held sideways has two columns and a touch screen: buttons give way, the verdict strip (opens nothing) does not
    const side = await open({ w: 740, h: 390, mobile: true });
    const sideCdp = await side.ctx.newCDPSession(side.page);
    await sideCdp.send('DOM.enable');
    await sideCdp.send('CSS.enable');
    const doc = await sideCdp.send('DOM.getDocument', { depth: -1 });
    const scaleOf = async sel => {
      const { nodeId } = await sideCdp.send('DOM.querySelector', { nodeId: doc.root.nodeId, selector: sel });
      await sideCdp.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: ['active'] });
      await sleep(250); // the scale eases in over 0.12 s
      const v = await side.page.evaluate(q => getComputedStyle(document.querySelector(q)).scale, sel);
      await sideCdp.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: [] });
      return v;
    };
    const sideways = {
      wide: await side.page.evaluate(() => getComputedStyle(document.getElementById('app')).display),
      next: await scaleOf('#btnNext'),
      verdict: await scaleOf('#verdict')
    };
    await sideCdp.detach();
    check(
      'press and glide: on a phone held sideways a pressed button gives way, the verdict strip does not',
      sideways.wide === 'grid' && +sideways.next < 1 && sideways.verdict === 'none',
      sideways
    );
    await side.ctx.close();
  });

/* ================= offline and installable: the service worker, the manifest and the icons ================= */
// Service workers need http(s), so this section serves the folder that holds PAGE (dist/ by default) at /courtside/,
// as GitHub Pages does, with Pages' Cache-Control header. To check a broken build, copy the whole folder, not only
// the page. The server can hand out a changed page (a new deploy) or hold the page back (Wi-Fi that carries nothing).
if (want('offline'))
  await section('offline', async () => {
    const dir = path.dirname(path.resolve(root, pageFile));
    const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml' };
    const srv = { hits: [], page: null, hold: 0 };
    const server = http.createServer((req, res) => {
      srv.hits.push(req.url);
      let p = decodeURIComponent(req.url.split('?')[0]);
      if (!p.startsWith('/courtside/')) return res.writeHead(404).end();
      p = p.slice('/courtside'.length);
      if (p.endsWith('/')) p += 'index.html';
      const file = path.join(dir, path.normalize(p));
      if (!file.startsWith(dir + path.sep) || !fs.existsSync(file)) return res.writeHead(404).end();
      const body = p === '/index.html' && srv.page ? srv.page : fs.readFileSync(file);
      const send = () =>
        res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'max-age=600' }).end(body);
      if (p === '/index.html' && srv.hold) setTimeout(send, srv.hold);
      else send();
    });
    await new Promise(r => server.listen(0, '127.0.0.1', r));
    const site = `http://127.0.0.1:${server.address().port}/courtside/`;
    try {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 740 }, isMobile: true, hasTouch: true });
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push('pageerror: ' + e.message));
      page.on('console', m => {
        if (m.type() === 'error') errors.push('console: ' + m.text());
      });
      const ready = async (timeout = 4000) => {
        await page.waitForSelector('#court g.puck', { timeout });
        await page.evaluate(() => document.fonts.ready);
        await sleep(300);
      };
      // reload and wait for the board; false (and a note in errors) when the page does not come, so the checks after it still run
      const reload = async (timeout = 4000) => {
        try {
          await page.reload({ timeout });
          await ready(timeout);
          return true;
        } catch (e) {
          errors.push('reload: ' + String(e?.message || e).split('\n')[0]);
          return false;
        }
      };

      await page.goto(site);
      await ready();
      // ready never settles when nothing registers: give up after 3 s
      await page.evaluate(() => Promise.race([navigator.serviceWorker.ready, new Promise(r => setTimeout(r, 3000))]));
      check(
        'offline: after the first visit the service worker serves the page',
        (await reload()) && errors.length === 0 && (await page.evaluate(() => !!navigator.serviceWorker.controller)),
        { errors }
      );

      // Chrome's own install test. The headless shell the rest of the suite runs in answers "no errors" even with no
      // manifest, and a fresh context is off the record ("in-incognito"), so this asks full Chromium with a profile.
      const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'courtside-install-'));
      let installErrors;
      try {
        const full = await chromium.launchPersistentContext(profile, {
          channel: process.env.CHROME_PATH ? undefined : 'chromium',
          executablePath: process.env.CHROME_PATH || undefined,
          args: ['--no-sandbox']
        });
        try {
          const p = full.pages()[0] || (await full.newPage());
          await p.goto(site);
          await p.waitForSelector('#court g.puck', { timeout: 4000 });
          await p.evaluate(() => Promise.race([navigator.serviceWorker.ready, new Promise(r => setTimeout(r, 3000))]));
          installErrors = (await (await full.newCDPSession(p)).send('Page.getInstallabilityErrors')).installabilityErrors.map(e => e.errorId);
        } finally {
          await full.close();
        }
      } catch (e) {
        installErrors = [String(e?.message || e).split('\n')[0]];
      } finally {
        fs.rmSync(profile, { recursive: true, force: true });
      }
      check('offline: Chrome finds nothing that keeps the board from being installed', installErrors.length === 0, installErrors);

      const man = await page
        .evaluate(async () => {
          const href = document.querySelector('link[rel="manifest"]')?.getAttribute('href');
          const m = await (await fetch(href)).json();
          const sizes = [];
          for (const i of m.icons || []) {
            const img = new Image();
            img.src = new URL(i.src, new URL(href, location.href)).href;
            await img.decode().catch(() => {});
            sizes.push({ ...i, w: img.naturalWidth, h: img.naturalHeight });
          }
          return { href, ...m, icons: sizes };
        })
        .catch(e => ({ icons: [], error: String(e?.message || e).split('\n')[0] }));
      const png = (size, purpose) => man.icons.some(i => i.type === 'image/png' && i.sizes === size && i.purpose === purpose && i.w + 'x' + i.h === size);
      check(
        'offline: the manifest names the app, opens standalone at ./ and has 192, 512 and maskable 512 px PNG icons',
        man.href === './manifest.webmanifest' &&
          man.short_name === 'Courtside' &&
          man.start_url === './' &&
          man.scope === './' &&
          man.display === 'standalone' &&
          png('192x192', 'any') &&
          png('512x512', 'any') &&
          png('512x512', 'maskable'),
        man
      );

      await page.tap('#btnUs'); // a point, saved, to see that nothing the worker does touches saved data
      await sleep(500);
      const before = await saved(page);
      await ctx.setOffline(true);
      srv.hits = [];
      errors.length = 0;
      const shown = await reload();
      const off = shown ? await state(page) : {},
        after = shown ? await saved(page) : null;
      if (shown) await page.tap('#btnThem');
      await sleep(300);
      check(
        'offline: with the network off, a reload shows the working board without asking the server',
        // the browser's own update check for sw.js can slip past Playwright's offline switch; it is not the page
        shown && errors.length === 0 && srv.hits.filter(h => !h.endsWith('/sw.js')).length === 0 && (await state(page)).them === '1',
        { errors, hits: srv.hits }
      );
      check(
        'offline: saved data is the same after the worker is installed and the board is reloaded offline',
        before !== null && off.us === '1' && JSON.stringify(after) === JSON.stringify(before),
        { us: off.us, same: JSON.stringify(after) === JSON.stringify(before) }
      );

      // a new deploy: the next load with the network on shows it, and offline then shows the new one too
      await ctx.setOffline(false);
      const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
      srv.page = html.replace(/<title>[^<]*<\/title>/, '<title>Courtside next deploy</title>');
      await reload();
      const online = await page.title();
      await ctx.setOffline(true);
      const later = (await reload()) && (await page.title());
      check(
        'offline: a new deploy shows on the next load with the network on, and offline after that',
        online === 'Courtside next deploy' && later === 'Courtside next deploy',
        { online, offline: later }
      );

      // Wi-Fi that connects but carries nothing: the cached page after a short wait, not a blank screen
      await ctx.setOffline(false);
      srv.hold = 20000;
      errors.length = 0;
      const t0 = Date.now();
      const came = await reload(15000);
      const waited = Date.now() - t0;
      // the worker waits 3 s; 8 s leaves room for a slow runner and still fails a worker that waits for the server (15 s)
      check('offline: when the server does not answer, the cached page shows within a few seconds', came && waited < 8000 && errors.length === 0, {
        waited,
        errors
      });
      srv.hold = 0;

      // a file opened in a tab (here the icon) must not take the board's place in the cache
      await page.goto(site + 'icon.svg');
      await ctx.setOffline(true);
      errors.length = 0;
      let board = false;
      try {
        await page.goto(site);
        await ready();
        board = true;
      } catch (e) {
        errors.push(String(e?.message || e).split('\n')[0]);
      }
      check('offline: opening the icon in a tab does not replace the board kept for offline use', board && errors.length === 0, { errors });
    } finally {
      server.closeAllConnections();
      server.close();
    }
  });

await browser.close();
fs.writeFileSync(
  path.join(shots, 'results.json'),
  JSON.stringify(
    { only, results: results.map(({ name, section, ok, detail }) => ({ name, section, ok, detail })) }, // only: the section filter, '' for a full run
    null,
    1
  )
);
const failed = results.filter(r => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
