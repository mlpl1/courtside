// Browser checks: pucks start where the core puts them.
import VB from '../../src/core.js';
import { check, open, puck, near } from './lib.mjs';

export default async function () {
  for (const [w, h, mobile] of [
    [390, 740, true],
    [1280, 800, false]
  ]) {
    const { ctx, page } = await open({ w, h, mobile });
    const S = VB.defaultStore(),
      cur = VB.buildScript(S, { step: 0, weServe: true, ...S.view });
    const off = [];
    for (const id of VB.IDS) {
      const want = cur.L.court.includes(id) ? cur.poses[0][id].p : cur.bench[id];
      const got = (await puck(page, id)).p;
      if (want && !near(got, want, 0.01)) off.push({ id, want, got });
    }
    check(`load ${w} px: pucks start on the spots the core gives`, off.length === 0, off);
    await ctx.close();
  }
}
