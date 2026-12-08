// Browser checks: no text shows an unreplaced {placeholder}, in either language.
import { check, sleep, open, mapper, dragPuckTo } from './lib.mjs';

export default async function () {
  for (const locale of ['en-GB', 'it-IT']) {
    const lang = locale.slice(0, 2);
    const { ctx, page } = await open({ w: 390, h: 740, mobile: true, locale, reduce: true });
    const tap = sel =>
      page.tap(sel).catch(e => {
        throw new Error(`tap ${sel}: ${e.message.split('\n')[0]}`);
      });
    const seen = {}; // {placeholder} -> where it was first seen
    const look = async where => {
      const found = await page.evaluate(() => {
        const out = new Set(),
          add = s => {
            for (const m of (s || '').match(/\{[a-zA-Z]+\}/g) || []) out.add(m);
          };
        // biome-ignore lint/performance/useDomNodeTextContent: only text a person can see; textContent would also read closed sheets and inline script
        add(document.body.innerText);
        for (const el of document.querySelectorAll('[aria-label], [aria-valuetext], [placeholder], [title]'))
          for (const a of ['aria-label', 'aria-valuetext', 'placeholder', 'title']) add(el.getAttribute(a));
        return [...out];
      });
      for (const h of found) seen[h] ??= where;
    };
    const sheet = async (name, then) => {
      await tap('#tab-' + name);
      await sleep(300);
      await look(name + ' sheet');
      if (then) await then();
      await tap('#tab-' + name);
      await sleep(300);
    };
    for (const serve of ['first', 'switched']) {
      for (const scen of ['start', 'attack', 'free']) {
        await tap(`#scen button[data-scen="${scen}"]`);
        await sleep(200);
        for (let i = 0; i < 8; i++) {
          await look(`${scen}, serve ${serve}, stage ${i + 1}`);
          await tap('#btnNext');
          await sleep(150);
        }
        await sheet('rally');
      }
      await tap('#serveSwitch');
      await sleep(200);
    }
    await tap('#scen button[data-scen="start"]');
    await sleep(200);
    await dragPuckTo(page, 'S', [8.4, 4.0]);
    await sleep(300);
    await look('a fault at the whistle');
    for (const b of ['#btnUs', '#btnUs', '#btnThem', '#btnUs']) {
      await tap(b);
      await sleep(150);
    }
    await sheet('score');
    await sheet('team', async () => {
      await page.fill('#importText', 'vrb-not-a-code');
      await sleep(300);
      await look('team sheet, a broken code');
    });
    await sheet('rules');
    await tap('#tab-quiz');
    await sleep(300);
    await look('quiz sheet');
    await page.selectOption('#quizKinds', 'whistle');
    await tap('#sheet-quiz [data-act="quizStart"]');
    await sleep(300);
    await look('quiz question');
    const m = await mapper(page),
      spot = m.px([4.5, 5.0]); // answer by tapping the court, then check
    await page.touchscreen.tap(spot.x, spot.y);
    await sleep(250);
    await tap('#sheet-quiz [data-act="quizCheck"]');
    await sleep(300);
    await look('quiz answer');
    await ctx.close();
    // the laptop layout shows the header and keeps a sheet open beside the court
    const wide = await open({ w: 1280, h: 800, locale, reduce: true });
    // biome-ignore lint/performance/useDomNodeTextContent: as above, only the text on screen
    const found = await wide.page.evaluate(() => document.body.innerText.match(/\{[a-zA-Z]+\}/g) || []);
    for (const h of found) seen[h] ??= 'laptop layout';
    await wide.ctx.close();
    check(`placeholders, ${lang}: no visible text or label shows an unreplaced {placeholder}`, Object.keys(seen).length === 0, seen);
  }
}
