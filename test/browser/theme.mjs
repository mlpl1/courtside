// Browser checks: theme from the system setting, broken saved data.
import { check, sleep, open, puck, state } from './lib.mjs';

export default async function () {
  const { ctx, page, errors } = await open({ w: 390, h: 740, mobile: true });
  const bg = () =>
    page.evaluate(() =>
      getComputedStyle(document.body)
        .backgroundColor.match(/\d+/g)
        .map(Number)
        .reduce((a, b) => a + b, 0)
    );
  // a scheme change reaches the page's listeners on its next frame (media query events come before animation frames),
  // so wait two frames after each change instead of a fixed time
  const scheme = async colorScheme => {
    await page.emulateMedia({ colorScheme });
    await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  };
  const light = await bg();
  await scheme('dark');
  const dark = await bg();
  await scheme('light');
  check('theme: the system setting picks the palette, also when it changes while the board is open', light > 600 && dark < 120, { light, dark });
  // the bars' colour: one theme-color tag, the page colour of the scheme, kept in step when the scheme changes (#33)
  const bar = () => page.evaluate(() => [...document.querySelectorAll('meta[name="theme-color"]')].map(m => m.getAttribute('content')));
  const barLight = await bar();
  await scheme('dark');
  const barDark = await bar();
  await scheme('light');
  const barBack = await bar();
  check(
    'theme: one theme-color, the page colour of the scheme, also after the scheme changes',
    barLight.join() === '#eef1f4' && barDark.join() === '#0b1016' && barBack.join() === '#eef1f4',
    { barLight, barDark, barBack }
  );
  await page.evaluate(() => {
    localStorage.setItem('vrb3', '{"v":1,"names":{"S":"Anna"},"wf":{"0r":{"S":["x",2]}},"match":{"step":99}');
  });
  await page.reload();
  await page.waitForSelector('#court g.puck');
  await sleep(400);
  const s = await state(page);
  check(
    'saved data that is cut off or invalid is ignored and the board starts clean',
    errors.length === 0 && s.rot === 0 && s.us === '0' && (await puck(page, 'S')).name === '',
    { errors, s }
  );
  await ctx.close();
}
