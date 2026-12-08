// Shared by the browser checks in this folder: the browser, opening the board, reading pucks and state, touch drags,
// and check(), which records every result under the section running now. The runner is test/render.mjs.
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const pageFile = process.env.PAGE || 'dist/index.html';
export const label = process.env.LABEL || 'board';
export const url = 'file://' + path.resolve(root, pageFile);
export const shots = path.join(root, 'shots', label);
fs.mkdirSync(shots, { recursive: true });
export const results = [];
let current = ''; // the section running now; every check is recorded under it
export const check = (name, ok, detail) => {
  const n = results.filter(r => r.base === name).length; // a name seen before gets " #2", " #3", ... so every result is unique
  const full = n ? `${name} #${n + 1}` : name;
  results.push({ name: full, base: name, section: current, ok: !!ok, detail });
  console.log((ok ? 'PASS  ' : 'FAIL  ') + full + (ok || detail === undefined ? '' : '   -> ' + JSON.stringify(detail)));
};
export const sleep = ms => new Promise(r => setTimeout(r, ms));

export const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  args: ['--no-sandbox', '--force-prefers-reduced-motion=0']
});
// Every context gets a short timeout and is tracked, so a section that hits a missing element reports a failed check and the run goes on.
const live = new Set();
const newContext = browser.newContext.bind(browser);
browser.newContext = async opts => {
  const c = await newContext(opts);
  c.setDefaultTimeout(4000);
  live.add(c);
  return c;
};
export async function section(name, fn) {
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

export async function open(opts, hash) {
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
  // opts.seed: a fixed Math.random (mulberry32), for sections that search the quiz's random questions
  if (opts.seed)
    await ctx.addInitScript(seed => {
      let a = seed;
      Math.random = () => {
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }, opts.seed);
  // opts.store: what the board finds saved on its first load (a reload keeps what the board saved since)
  if (opts.store)
    await ctx.addInitScript(s => {
      if (!localStorage.getItem('vrb3')) localStorage.setItem('vrb3', s);
    }, JSON.stringify(opts.store));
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
export async function mapper(page) {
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
export const puck = (page, id) =>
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
export const state = page =>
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
export const saved = page => page.evaluate(() => JSON.parse(localStorage.getItem('vrb3') || 'null'));
export const LIFT = 46; // px a touched puck rides above the finger
export async function touchDrag(page, from, to, opts = {}) {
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
export async function dragPuckTo(page, id, target, opts) {
  const m = await mapper(page),
    a = (await puck(page, id)).p,
    from = m.px(a),
    to = m.px(target);
  await touchDrag(page, from, { x: to.x, y: to.y + LIFT }, opts);
}
export const near = (a, b, tol) => !!a && Math.abs(a[0] - b[0]) <= tol && Math.abs(a[1] - b[1]) <= tol;
