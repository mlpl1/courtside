// Browser checks: reduced motion: steps land at once, hold about 800 ms, and a new rally does not glide.
import { check, sleep, open, state } from './lib.mjs';

export default async function () {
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
}
