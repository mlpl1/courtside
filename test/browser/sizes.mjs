// Browser checks: other sizes and dark theme.
import path from 'node:path';
import { shots, check, sleep, open, mapper, puck, state, near } from './lib.mjs';

export default async function () {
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
}
