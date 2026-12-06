// Browser checks: the Rally sheet is not rebuilt while a puck moves.
import { check, open, puck, dragPuckTo } from './lib.mjs';

export default async function () {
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
}
