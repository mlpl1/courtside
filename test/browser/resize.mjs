// Browser checks: the window resized between the narrow and the wide layout while the page is open.
import { check, sleep, open } from './lib.mjs';

export default async function () {
  const { ctx, page, errors } = await open({ w: 390, h: 740 });
  const look = () =>
    page.evaluate(() => ({
      sheet: document.querySelector('.sheet.open')?.id || null,
      scrim: !document.getElementById('scrim').hidden,
      verdictTab: document.getElementById('verdict').tabIndex
    }));
  const size = async (width, height) => {
    await page.setViewportSize({ width, height });
    await sleep(450);
    return look();
  };
  let s = await look();
  check('resize: narrow, at start no sheet is open, no scrim, the verdict is in the tab order', s.sheet === null && !s.scrim && s.verdictTab === 0, s);
  await page.click('#tab-score');
  await sleep(400);
  s = await look();
  check('resize: narrow, an open sheet has the scrim behind it', s.sheet === 'sheet-score' && s.scrim, s);
  s = await size(1280, 800);
  check(
    'resize: narrow to wide, the open sheet stays, the scrim goes, the verdict leaves the tab order',
    s.sheet === 'sheet-score' && !s.scrim && s.verdictTab === -1,
    s
  );
  s = await size(390, 740);
  check('resize: wide to narrow, the sheet closes and the verdict is back in the tab order', s.sheet === null && !s.scrim && s.verdictTab === 0, s);
  s = await size(1280, 800);
  check('resize: narrow to wide with no sheet open, the Rally sheet opens', s.sheet === 'sheet-rally' && !s.scrim && s.verdictTab === -1, s);
  await page.click('#tab-quiz');
  await sleep(400);
  await page.selectOption('#quizKinds', 'whistle');
  await page.click('[data-act="quizStart"]');
  await sleep(500);
  s = await size(390, 740);
  check('resize: wide to narrow during a quiz, the quiz stays open, with no scrim', s.sheet === 'sheet-quiz' && !s.scrim, s);
  check('resize: no script errors', errors.length === 0, errors);
  await ctx.close();
}
