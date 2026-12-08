// Browser checks: every text fits: longest names, both languages, narrow phones.
import VB from '../../src/core.js';
import { catalogs, format } from '../../src/app/i18n/catalogs.ts';
import { check, sleep, open } from './lib.mjs';

export default async function () {
  for (const [w, h, locale] of [
    [360, 640, 'it-IT'],
    [360, 640, 'en-GB'],
    [390, 740, 'it-IT'],
    [390, 740, 'en-GB']
  ]) {
    const { ctx, page, errors } = await open({ w, h, dpr: 2, mobile: true, locale });
    const lang = locale.slice(0, 2),
      LONG = 'Massimiliano14'; // 14 characters, the longest name the board accepts
    const P = {
      A: LONG,
      B: LONG,
      S: LONG,
      MB: LONG,
      BM: LONG,
      FL: LONG,
      FM: LONG,
      FR: LONG,
      BL: LONG,
      BR: LONG,
      hitter: LONG,
      passer: LONG,
      digger: LONG,
      server: LONG,
      mb: LONG,
      name: LONG,
      plan: LONG,
      call: LONG,
      passers: [LONG, LONG, LONG, LONG].join(', '),
      za: format(lang, 'court.zone', { z: 1 }),
      zb: format(lang, 'court.zone', { z: 2 }),
      n: 9,
      rot: format(lang, 'court.rotation', { z: 6 }),
      phase: format(lang, 'court.phase.recv'),
      us: 25,
      them: 23,
      dist: '10,5',
      at: format(lang, 'rally.laneAt.BR')
    };
    const T = k => format(lang, k, P),
      first = x => {
        const i = x.indexOf('. ');
        return i < 0 ? x : x.slice(0, i + 1);
      };
    const strip = [];
    for (const k of Object.keys(catalogs.en)) {
      if (/^verdict\.(?!badge\.|hint\.)/.test(k) && k !== 'verdict.more')
        strip.push([k, T(k) + (/fault|level/.test(k) ? ' ' + format(lang, 'verdict.more', { n: 2 }) : '')]);
      if (/^verdict\.hint\./.test(k)) strip.push([k, T(k)]);
      if (/^rally\.explain\./.test(k)) strip.push([k, first(T(k))]);
      if (/^score\.log\.(point|sideout|lost|their)$/.test(k))
        strip.push([k + ' + libero out', T(k) + ' ' + T('score.log.libOut')], [k + ' + libero in', T(k) + ' ' + T('score.log.libIn')]);
    }
    strip.push(
      ['set end', T('score.log.setwon') + ' ' + T('score.set.next')],
      ['quiz question', T('quiz.q') + ' ' + T('quiz.how')],
      ['quiz fault', T('quiz.fault') + ' ' + first(T('verdict.fault.col'))],
      ['quiz far', T('quiz.far')],
      ['quiz ok', T('quiz.ok')],
      ['quiz farCall', T('quiz.farCall')]
    );
    // calls questions show only the question in the strip (no quiz.how), and answers add the plan's call to quiz.ok / quiz.farCall
    for (const side of ['R', 'C', 'L']) {
      strip.push(
        ['quiz.qCall.' + side, T('quiz.qCall.' + side)],
        ['quiz.qPlan.' + side, T('quiz.qPlan.' + side)],
        ['quiz.planCall.' + side + ' after quiz.ok', T('quiz.ok') + ' ' + T('quiz.planCall.' + side)],
        ['quiz.planCall.' + side + ' after quiz.farCall', T('quiz.farCall') + ' ' + T('quiz.planCall.' + side)]
      );
    }
    const titles = Object.keys(catalogs.en)
      .filter(k => /^rally\.stage\./.test(k))
      .map(k => [T(k), '']);
    for (const b of ['clear', 'level', 'fault', 'free', 'softok', 'softoff']) titles.push([T('rally.stage.whistle'), T('verdict.badge.' + b)]);
    titles.push([T('app.tab.quiz') + ' 10/12', T('verdict.badge.fault')]);
    const bad = await page.evaluate(
      ({ strip, titles }) => {
        const out = [],
          el = document.getElementById('stageText'),
          h2 = document.getElementById('stageTitle'),
          badge = document.getElementById('badge');
        for (const [k, text] of strip) {
          el.textContent = text;
          if (el.scrollHeight > el.clientHeight + 1) out.push('strip ' + k + ' (' + text.length + ' characters)');
        }
        for (const [title, b] of titles) {
          h2.textContent = title;
          badge.textContent = b;
          badge.hidden = !b;
          if (h2.scrollWidth > h2.clientWidth + 1) out.push('title "' + title + '" beside badge "' + b + '"');
        }
        return out;
      },
      { strip, titles }
    );
    check(`${w} px, ${lang}: every sentence and title under the court fits with the longest names`, bad.length === 0, bad);

    // sheets with the longest names: nothing is cut off sideways
    await page.tap('#serveSwitch');
    await sleep(300);
    await page.tap('#tab-team');
    await sleep(300);
    for (const id of VB.IDS) await page.fill('#name-' + id, LONG);
    await sleep(300);
    const cut = () =>
      page.evaluate(() =>
        [...document.querySelectorAll('.sheet.open *, .controls *, #nav *')]
          .filter(
            e =>
              e.offsetParent &&
              e.children.length === 0 &&
              e.tagName !== 'TEXTAREA' &&
              e.tagName !== 'INPUT' &&
              e.scrollWidth > e.clientWidth + 1 &&
              getComputedStyle(e).overflow !== 'visible'
          )
          .map(e => (e.textContent || e.tagName).slice(0, 40))
      );
    const found = {};
    found.team = await cut();
    await page.tap('#tab-rally');
    await sleep(300);
    found.rallyReceive = await cut();
    await page.tap('#tab-rally');
    await sleep(200);
    await page.tap('#scen button[data-scen="attack"]');
    await sleep(500);
    await page.tap('#tab-rally');
    await sleep(300);
    found.rallyAttack = await cut();
    await page.tap('#tab-score');
    await sleep(300);
    found.score = await cut();
    await page.tap('#tab-quiz');
    await sleep(300);
    found.quiz = await cut();
    await page.tap('#tab-rules');
    await sleep(300);
    found.rules = await cut();
    const total = Object.values(found).reduce((n, a) => n + a.length, 0);
    check(`${w} px, ${lang}: no label in any sheet is cut off with the longest names`, total === 0, found);
    check(`${w} px, ${lang}: no script errors`, errors.length === 0, errors);
    await ctx.close();
  }
}
