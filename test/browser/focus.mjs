// Browser checks: keyboard focus stays on the sheet control that was used.
import { check, sleep, open } from './lib.mjs';

export default async function () {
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
}
