// Browser checks: phone: sheets open from the text under the court and close from outside.
import { check, sleep, open, state } from './lib.mjs';

export default async function () {
  const { ctx, page } = await open({ w: 390, h: 740, mobile: true });
  await page.tap('#verdict');
  await sleep(350);
  check('phone: tapping the text under the court opens the full explanation', (await state(page)).sheet === 'sheet-rally');
  await page.touchscreen.tap(195, 120);
  await sleep(350);
  check('phone: tapping outside a sheet closes it', (await state(page)).sheet === null);
  await ctx.close();
}
