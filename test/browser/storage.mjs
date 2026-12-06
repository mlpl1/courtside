// Browser checks: storage switched off.
import { url, check, sleep, browser, state } from './lib.mjs';

export default async function () {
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
}
