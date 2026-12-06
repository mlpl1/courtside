// Browser checks: a name field shows the cleaned name once it is left (#8).
import { check, sleep, open } from './lib.mjs';

export default async function () {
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
}
