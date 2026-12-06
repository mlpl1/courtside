// Browser checks: layout edges: the CSS layouts and the board's JS agree on either side of each breakpoint.
import { check, open } from './lib.mjs';

export default async function () {
  // [width, height, two columns?, short phone?]; the queries live in styles.css (@custom-variant) and uiState.ts
  const edges = [
    [899, 800, false, false],
    [900, 800, true, false],
    [700, 600, true, false],
    [700, 601, false, true],
    [899, 700, false, true],
    [899, 701, false, false]
  ];
  const seen = [];
  for (const [w, h, wide, short] of edges) {
    const { ctx, page } = await open({ w, h });
    const got = await page.evaluate(() => ({
      css: getComputedStyle(document.getElementById('app')).display === 'grid',
      js: !!document.querySelector('.sheet.open'), // in two columns the board opens a sheet by itself (onWide)
      short: getComputedStyle(document.documentElement).getPropertyValue('--nav-h').trim() === '50px'
    }));
    seen.push({ at: w + 'x' + h, ...got, ok: got.css === wide && got.js === wide && got.short === short });
    await ctx.close();
  }
  check(
    'breakpoints: on either side of each layout edge, the CSS layout and the board agree',
    seen.every(x => x.ok),
    seen.filter(x => !x.ok)
  );
}
