// Browser checks: contrast of every label, both palettes.
import VB from '../../src/core.js';
import { check, sleep, open, state, dragPuckTo } from './lib.mjs';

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

export default async function () {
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
}
