// Browser checks: keyboard: the scrubber's arrows, and Escape from a text field.
import { check, sleep, open, state } from './lib.mjs';

export default async function () {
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
}
