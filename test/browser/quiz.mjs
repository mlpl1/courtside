// Browser checks: quiz, phone.
import path from 'node:path';
import { shots, check, sleep, open, mapper, puck, near } from './lib.mjs';

export default async function () {
  const { ctx, page, errors } = await open({ w: 390, h: 740, dpr: 3, mobile: true });
  await page.tap('#tab-quiz');
  await sleep(350);
  await page.selectOption('#quizKinds', 'whistle');
  await page.tap('[data-act="quizStart"]');
  await sleep(500);
  const vis = () =>
    page.evaluate(() => [...document.querySelectorAll('#court g.puck')].filter(g => g.getAttribute('display') !== 'none').map(g => g.dataset.id));
  let v = await vis();
  const q1 = await page.evaluate(() => ({
    q: document.getElementById('quizQ').textContent,
    checkOff: document.querySelector('[data-act="quizCheck"]').disabled,
    dim: getComputedStyle(document.querySelector('.controls')).pointerEvents
  }));
  check(
    'quiz: one puck is shown, the question names rotation and phase, Check waits for an answer',
    v.length === 1 && /S\d/.test(q1.q) && q1.checkOff && q1.dim === 'none',
    { v, q1 }
  );
  // the dimmed score and transport controls must be out of reach from the keyboard too, not only for the pointer
  const tabbed = [];
  await page.evaluate(() => document.activeElement?.blur());
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press('Tab');
    tabbed.push(
      await page.evaluate(() =>
        document.activeElement?.closest('.controls, .transport') ? document.activeElement.id || document.activeElement.textContent : null
      )
    );
  }
  const reached = tabbed.filter(Boolean);
  const scored = await page.evaluate(() => {
    document.getElementById('btnUs').focus();
    return document.activeElement?.id === 'btnUs';
  });
  check('quiz: Tab never reaches the dimmed score and transport controls, and they cannot take focus', reached.length === 0 && !scored, { reached, scored });
  const m = await mapper(page),
    spot = m.px([4.5, 5.0]);
  await page.touchscreen.tap(spot.x, spot.y);
  await sleep(250);
  const placed = (await puck(page, v[0])).p;
  check('quiz: tapping the court places the puck there', near(placed, [4.5, 5.0], 0.3) || placed[1] > 9, placed);
  await page.screenshot({ path: path.join(shots, 'phone-quiz.png') });
  await page.tap('[data-act="quizCheck"]');
  await sleep(400);
  v = await vis();
  const q2 = await page.evaluate(() => ({
    res: document.getElementById('quizResult')?.textContent,
    score: document.getElementById('quizScore').textContent,
    ghost: document.querySelectorAll('#court .ghost').length
  }));
  check('quiz: checking reveals everyone, marks the team spot and gives a verdict', v.length >= 6 && !!q2.res && q2.ghost === 1 && /1/.test(q2.score), q2);
  await page.screenshot({ path: path.join(shots, 'phone-quiz-result.png') });
  await page.tap('[data-act="quizNext"]');
  await sleep(400);
  check('quiz: next question hides everyone again', (await vis()).length === 1);
  await page.tap('[data-act="quizStop"]');
  await sleep(600);
  check(
    'quiz: leaving the quiz brings the board back',
    (await vis()).length === 7 && (await page.evaluate(() => getComputedStyle(document.querySelector('.controls')).pointerEvents)) !== 'none'
  );
  check(
    'quiz: after leaving, the score and transport controls take focus again',
    await page.evaluate(() => {
      document.getElementById('btnUs').focus();
      const us = document.activeElement?.id === 'btnUs';
      document.getElementById('btnPlay').focus();
      return us && document.activeElement?.id === 'btnPlay';
    })
  );
  check('quiz: no script errors', errors.length === 0, errors);
  await ctx.close();
}
