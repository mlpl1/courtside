// Browser checks: the quiz from the keyboard alone.
import { check, sleep, open, puck, near } from './lib.mjs';

export default async function () {
  const { ctx, page, errors } = await open({ w: 1280, h: 800 });
  await page.click('#tab-quiz');
  await sleep(350);
  await page.selectOption('#quizWho', 'L'); // the libero never serves, so the court's edges are the only limit on the puck
  await page.selectOption('#quizKinds', 'whistle');
  await page.click('[data-act="quizStart"]');
  await sleep(500);
  let at = null;
  for (let i = 0; i < 60 && at !== 'court'; i++) {
    await page.keyboard.press('Tab');
    at = await page.evaluate(() => document.activeElement?.id);
  }
  const court = await page.evaluate(() => {
    const c = document.getElementById('court');
    return { role: c.getAttribute('role'), label: c.getAttribute('aria-label') };
  });
  check(
    'quiz keyboard: Tab reaches the court, which asks to place the player with the arrow keys',
    at === 'court' && court.role === 'application' && court.label.startsWith('Court. Place ') && court.label.endsWith('arrow keys, then press Enter.'),
    { at, court }
  );
  for (const k of ['ArrowRight', 'ArrowRight', 'ArrowRight', 'Shift+ArrowUp']) await page.keyboard.press(k);
  await sleep(300);
  const placed = (await puck(page, 'L')).p,
    said = await page.evaluate(() => document.getElementById('quizPos')?.textContent ?? null);
  check(
    'quiz keyboard: the first arrow puts the puck mid-court, the next ones move it (0.5 m, Shift 0.1 m), and its position is read out',
    near(placed, [5.5, 4.4], 0.02) && /4\.4 m from the net, 5\.5 m from the left sideline/.test(said),
    { placed, said }
  );
  await page.keyboard.press('Enter');
  await sleep(400);
  const res = await page.evaluate(() => ({
    result: !!document.getElementById('quizResult'),
    score: document.getElementById('quizScore')?.textContent ?? null
  }));
  await page.keyboard.press('Enter');
  await sleep(400);
  const next = await page.evaluate(() => ({ result: !!document.getElementById('quizResult'), pos: document.getElementById('quizPos')?.textContent ?? null }));
  check(
    'quiz keyboard: Enter checks the answer, and Enter again asks the next question',
    res.result && /out of 1/.test(res.score) && !next.result && next.pos === '',
    { res, next }
  );
  check('quiz keyboard: no script errors', errors.length === 0, errors);
  await ctx.close();
}
