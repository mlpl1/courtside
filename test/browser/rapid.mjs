// Browser checks: rotations tapped quickly while the pucks are still gliding.
import VB from '../../src/core.js';
import { check, sleep, open, puck, near } from './lib.mjs';

export default async function () {
  const a = await open({ w: 390, h: 740, mobile: true });
  for (const step of [1, 2, 3, 4]) {
    await a.page.tap(`#rots button[data-step="${step}"]`);
    await sleep(60);
  }
  await sleep(1200);
  const b = await open({ w: 390, h: 740, mobile: true });
  await b.page.tap('#rots button[data-step="4"]');
  await sleep(1200);
  const off = [];
  for (const id of VB.IDS) {
    const pa = await puck(a.page, id),
      pb = await puck(b.page, id);
    if (pa.shown !== pb.shown || (pb.shown && !near(pa.p, pb.p, 0.05))) off.push({ id, rapid: pa.p, once: pb.p });
  }
  check('rapid: pucks settle on the last rotation tapped during a glide', off.length === 0, off);
  await a.ctx.close();
  await b.ctx.close();
}
