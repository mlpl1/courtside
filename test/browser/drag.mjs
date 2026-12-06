// Browser checks: dragging a puck at the whistle.
import { check, sleep, open, puck, saved, dragPuckTo, near } from './lib.mjs';

export default async function () {
  const { ctx, page } = await open({ w: 390, h: 740, mobile: true });
  const p = (await puck(page, 'OH1')).p,
    target = [p[0] + 1, p[1]];
  await dragPuckTo(page, 'OH1', target);
  await sleep(300);
  const after = (await puck(page, 'OH1')).p,
    wf = (await saved(page))?.wf || {};
  check('drag: a whistle puck can be moved and stays where it is dropped', near(after, target, 0.05) && Object.keys(wf).length === 1, { target, after, wf });
  await ctx.close();
}
