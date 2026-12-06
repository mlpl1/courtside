// Browser checks: what screen readers get: names, groups, live regions.
import { format } from '../../src/app/i18n/catalogs.ts';
import { check, sleep, open } from './lib.mjs';

export default async function () {
  const { ctx, page, errors } = await open({ w: 390, h: 740, mobile: true });
  const T = (k, p) => format('en', k, p);
  const named = (role, name) => page.getByRole(role, { name, exact: true }).count();
  await page.tap('#btnUs');
  await sleep(500);
  const score = {
    us: await named('button', `${T('score.us')} 1. ${T('score.aria.usWon')}`),
    them: await named('button', `${T('score.them')} 0. ${T('score.aria.themWon')}`)
  };
  check('names: the "Us" and "Them" buttons are named with their word and their score', score.us === 1 && score.them === 1, score);
  const v0 = await page.evaluate(() => {
    const b = document.getElementById('verdict');
    return {
      live: b.getAttribute('aria-live'),
      textLive: document.getElementById('stageText').getAttribute('aria-live'),
      expanded: b.getAttribute('aria-expanded'),
      controls: b.getAttribute('aria-controls')
    };
  });
  await page.tap('#verdict');
  await sleep(400);
  const v1 = await page.evaluate(() => document.getElementById('verdict').getAttribute('aria-expanded'));
  check(
    'names: the verdict text is the live region, and on a phone the verdict says whether the Rally sheet is open',
    v0.live === null && v0.textLive === 'polite' && v0.expanded === 'false' && v0.controls === 'sheet-rally' && v1 === 'true',
    { v0, v1 }
  );
  await page.tap('#tab-score');
  await sleep(400);
  const group = page.getByRole('group', { name: T('score.to'), exact: true });
  const inGroup = { groups: await group.count(), b25: await group.getByRole('button', { name: '25', exact: true }).count() };
  check('names: a group of choices is named by its label ("Played to" holds 25 and 15)', inGroup.groups === 1 && inGroup.b25 === 1, inGroup);
  await page.tap('#tab-team');
  await sleep(400);
  const regions = await page.evaluate(() => document.querySelectorAll('#sheet-team [role="status"]').length);
  await page.fill('#importText', 'not a code');
  await page.tap('[data-act="read"]');
  await sleep(400);
  const err = await page.evaluate(() => !!document.getElementById('importPreview')?.closest('[role="status"]'));
  check('names: Team sheet messages appear inside status regions that are there before them', regions >= 2 && err, { regions, err });
  await page.tap('#tab-rules');
  await sleep(400);
  const fig = await page.evaluate(() => document.querySelector('.feet-fig')?.getAttribute('aria-label'));
  check('names: the Rules diagram has a short name of its own', fig === T('rules.diagram'), fig);
  check('names: no script errors', errors.length === 0, errors);
  await ctx.close();
}
