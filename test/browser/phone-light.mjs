// Browser checks: phone, light.
import path from 'node:path';
import VB from '../../src/core.js';
import { format } from '../../src/app/i18n/catalogs.ts';
import { shots, check, sleep, open, mapper, puck, state, saved, dragPuckTo, near } from './lib.mjs';

export default async function () {
  const { ctx, page, errors } = await open({ w: 390, h: 740, dpr: 3, mobile: true });
  await page.screenshot({ path: path.join(shots, 'phone-light-serve.png') });
  const lay = await page.evaluate(() => {
    const rect = id => {
      const r = document.getElementById(id).getBoundingClientRect();
      return { t: r.top, b: r.bottom, l: r.left, r: r.right, w: r.width, h: r.height };
    };
    const de = document.documentElement;
    const small = [...document.querySelectorAll('.transport button, .controls button, #nav button, #verdict')]
      .filter(b => b.offsetParent)
      .map(b => {
        const r = b.getBoundingClientRect();
        return { id: b.id || b.dataset.step || b.dataset.scen || b.dataset.sheet, w: Math.round(r.width), h: Math.round(r.height) };
      })
      .filter(b => b.w < 40 || b.h < 36);
    return {
      iw: innerWidth,
      ih: innerHeight,
      sw: de.scrollWidth,
      sh: de.scrollHeight,
      court: rect('courtWrap'),
      verdict: rect('verdict'),
      play: rect('btnPlay'),
      scrub: rect('scrub'),
      rots: rect('rots'),
      score: rect('score'),
      nav: rect('nav'),
      scen: rect('scen'),
      small
    };
  });
  const m = await mapper(page);
  check('phone: no page scroll in either direction', lay.sw <= lay.iw && lay.sh <= lay.ih, { sw: lay.sw, sh: lay.sh, iw: lay.iw, ih: lay.ih });
  check(
    'phone: court is the first thing on the page',
    lay.court.t < 12 && ['verdict', 'play', 'rots', 'score', 'nav', 'scen'].every(k => lay[k].t >= lay.court.b - 1),
    lay.court
  );
  check(
    'phone: verdict, transport, rotation, score and tabs are all on the first screen',
    ['verdict', 'play', 'scrub', 'rots', 'score', 'nav', 'scen'].every(k => lay[k].t >= 0 && lay[k].b <= lay.ih + 0.5)
  );
  check('phone: drawn court is at least 300 px wide', m.w >= 300, Math.round(m.w));
  check('phone: no control smaller than 40 x 36 px', lay.small.length === 0, lay.small);
  const sizes = await page.evaluate(() => {
    const g = document.querySelector('#court g.puck[data-id="OH1"]');
    const d = g.querySelector('.disc').getBoundingClientRect(),
      tx = g.querySelector('.code').getBoundingClientRect();
    return { disc: d.width, text: tx.height };
  });
  check('phone: pucks are at least 34 px across and their labels at least 10 px tall', sizes.disc >= 34 && sizes.text >= 10, sizes);
  const selectable = await page.evaluate(() =>
    [...document.querySelectorAll('button')].filter(b => getComputedStyle(b).userSelect !== 'none').map(b => b.id || b.textContent.slice(0, 12))
  );
  check('phone: a long press on a control cannot start a text selection', selectable.length === 0, selectable.slice(0, 6));
  let s = await state(page);
  check('start: S1, our serve, free under the 2025-28 rule', s.rot === 0 && s.serve && s.verdict === 'free' && s.title === 'Whistle', s);
  const onCourt = async () => {
    const out = {};
    for (const id of VB.IDS) out[id] = await puck(page, id);
    return out;
  };
  let pk = await onCourt();
  check(
    'start: six pucks on court, the replaced middle waits on the bench',
    VB.IDS.filter(id => pk[id].shown && pk[id].opacity === 1).length === 6 && pk.MB2.opacity < 1 && pk.L.opacity === 1,
    Object.fromEntries(VB.IDS.map(id => [id, pk[id].opacity]))
  );

  await page.tap('#serveSwitch');
  await sleep(900);
  s = await state(page);
  check('receive: all nine pairs clear in the default S1 formation', !s.serve && s.verdict === 'clear' && /9/.test(s.text), s);
  await page.screenshot({ path: path.join(shots, 'phone-light-receive.png') });
  pk = await onCourt();
  check('receive: feet stay hidden until a puck is dragged', pk.S.feet === 0 && pk.OH1.feet === 0);

  // drag the setter in front of the outside of her column: legal area shows while dragging, fault after
  let during = null;
  await dragPuckTo(page, 'S', [8.4, 4.0], {
    during: async () => {
      during = await page.evaluate(() => ({
        clear: document.querySelectorAll('#court .reg-clear').length,
        level: document.querySelectorAll('#court .reg-level').length,
        state: document.getElementById('verdict').dataset.state,
        feet: ['S', 'OH1', 'OPP'].map(id => +document.querySelector(`#court g.puck[data-id="${id}"] .foot`).getAttribute('opacity'))
      }));
      await page.screenshot({ path: path.join(shots, 'phone-drag.png') });
    }
  });
  check('drag: the clear area and the level band are shaded while a puck is dragged', during && during.clear === 1 && during.level === 1, during);
  check(
    'drag: feet show on the dragged puck and on the players it is judged against, not on the others',
    during && during.feet[0] > 0.9 && during.feet[1] > 0.9 && during.feet[2] === 0,
    during
  );
  s = await state(page);
  pk = await onCourt();
  check(
    'drag: setter ahead of her front-row player is a fault, named in plain words',
    s.verdict === 'fault' && /S \(zone 1\)/.test(s.text) && /OH1 \(zone 2\)/.test(s.text),
    s
  );
  check('drag: the puck lands where it was dropped (touch lift allowed for)', near(pk.S.p, [8.4, 4.0], 0.25), pk.S.p);
  check('drag: both pucks of the faulty pair are marked', /is-fault/.test(pk.S.cls) && /is-fault/.test(pk.OH1.cls));
  await sleep(350);
  let st = await saved(page);
  check('drag: the formation is saved for S1 receive', st?.wf['0r'] && near(st.wf['0r'].S, [8.4, 4.0], 0.25), st?.wf);
  await page.screenshot({ path: path.join(shots, 'phone-fault.png') });

  // level band: same depth as the front player
  await dragPuckTo(page, 'S', [8.5, 5.1]);
  s = await state(page);
  check('drag: level with the front-row player is legal but flagged as tight', s.verdict === 'level', s);

  // an interrupted drag must not leave anything stuck
  await dragPuckTo(page, 'OPP', [2.5, 4.0], { cancel: true });
  const stuck = await page.evaluate(() => document.querySelectorAll('#court .reg-clear, #court .reg-level').length);
  s = await state(page);
  check('drag: a cancelled touch leaves no shading behind and the check still runs', stuck === 0 && ['clear', 'level', 'fault'].includes(s.verdict), {
    stuck,
    v: s.verdict
  });

  await page.reload();
  await page.waitForSelector('#court g.puck');
  await sleep(500);
  s = await state(page);
  pk = await onCourt();
  check('reload: serve/receive and the dragged formation come back', !s.serve && near(pk.S.p, [8.5, 5.1], 0.25), pk.S.p);

  await page.tap('#tab-rally');
  await sleep(350);
  const sheet = await page.evaluate(() => {
    const r = document.getElementById('sheet-rally').getBoundingClientRect();
    return {
      t: r.top,
      b: r.bottom,
      open: document.getElementById('sheet-rally').classList.contains('open'),
      disabled: document.querySelector('[data-act="resetW"]').disabled
    };
  });
  check(
    'sheet: Rally opens above the tab bar, inside the screen, with reset enabled',
    sheet.open && sheet.t > 100 && sheet.b <= 740 - 50 && !sheet.disabled,
    sheet
  );
  await page.screenshot({ path: path.join(shots, 'phone-sheet-rally.png') });
  await page.tap('[data-act="resetW"]');
  await sleep(700);
  s = await state(page);
  check('reset: "Reset this formation" restores the default, which is clear', s.verdict === 'clear', s);
  await page.tap('#tab-rally');
  await sleep(300);
  check('sheet: tapping the tab again closes it', (await state(page)).sheet === null);

  // play the receive rally to the end
  await page.tap('#btnPlay');
  let end = null;
  for (let i = 0; i < 60; i++) {
    await sleep(200);
    end = await state(page);
    if (end.scrub >= end.max - 0.001) break;
  }
  check(
    'play: the rally runs to base defence and stops',
    end.scrub === end.max && end.max === 4 && end.title === 'Base defence' && end.verdict === 'play',
    end
  );
  await page.tap('#btnPrev');
  await sleep(1100);
  s = await state(page);
  check('step: previous goes back one moment', s.scrub === 3 && s.title === 'Attack and cover', s);
  await page.screenshot({ path: path.join(shots, 'phone-attack.png') });
  await page.tap('#btnNext');
  await sleep(1100);
  check('step: next goes forward one moment', (await state(page)).scrub === 4);

  // a spot that only carries on from the moment before cannot be dragged, and the board says where to move it instead
  for (let i = 0; i < 3; i++) {
    await page.tap('#btnPrev');
    await sleep(1100);
  }
  const held = (await puck(page, 'OH2')).p;
  await dragPuckTo(page, 'OH2', [3.0, 7.5]);
  await sleep(300);
  s = await state(page);
  check(
    'edit after the whistle: a passer who holds the whistle spot stays put, and the board says where to move him',
    s.scrub === 1 && near((await puck(page, 'OH2')).p, held, 0.01) && /moment before/.test(s.text),
    { scrub: s.scrub, text: s.text }
  );

  // they attack
  await page.tap('#scen button[data-scen="attack"]');
  await sleep(900);
  s = await state(page);
  check('scenario: "They attack" has six moments starting from base defence', s.max === 5 && s.scrub === 0 && s.title === 'Base defence', s);
  await page.tap('#btnNext');
  await sleep(1200);
  s = await state(page);
  check('scenario: block and defence against their zone 4', s.title === 'Block and defence' && /zone 4/.test(s.text), s);
  await page.screenshot({ path: path.join(shots, 'phone-block.png') });
  const before = (await puck(page, 'L')).p;
  await dragPuckTo(page, 'L', [2.6, 7.0]);
  await sleep(400);
  st = await saved(page);
  const spot = st.calls[0].def['defR.BL']; // the team's one call, which the plan uses
  pk = await onCourt();
  check(
    'edit after the whistle: a dragged defender is saved by role for every rotation',
    spot && near(spot, [2.6, 7.0], 0.25) && !near(before, [2.6, 7.0], 0.25),
    st.calls
  );
  const full = await page.evaluate(() => document.getElementById('rallyText').textContent);
  check(
    'edit after the whistle: after a defender is dragged, the text still says who does what, from where each one stands',
    full.includes(format('en', 'rally.explain.def.cross', { who: pk.L.label, n: 1 })) && !/its own defence/.test(full),
    full
  );
  await page.tap('#rots button[data-step="3"]');
  await sleep(900);
  await page.tap('#btnNext');
  await sleep(1200);
  pk = await onCourt();
  check('edit after the whistle: the same spot shows in another rotation', near(pk.L.p, [2.6, 7.0], 0.25), pk.L.p);
  await page.tap('#scen button[data-scen="attack"]');
  await sleep(900);
  const tag = await page.evaluate(() => document.querySelector('#scen .zone-tag').textContent);
  check('scenario: tapping "They attack" again moves their attack to the middle', /3/.test(tag), tag);
  await page.tap('#scen button[data-scen="free"]');
  await sleep(900);
  await page.tap('#btnNext');
  await sleep(1200);
  s = await state(page);
  check('scenario: free ball has its own shape', s.max === 5 && s.title === 'Free ball', s);
  await page.screenshot({ path: path.join(shots, 'phone-free.png') });
  await page.tap('#rots button[data-step="0"]');
  await sleep(900);

  // score and rotation
  await page.tap('#btnThem');
  await sleep(900);
  s = await state(page);
  check(
    'score: they win on their serve: point to them, no rotation, back to rally start',
    s.them === '1' && s.rot === 0 && !s.serve && s.title === 'Whistle',
    s
  );
  check('score: the reason for the rally result shows under the court', /Point to them/.test(s.text), s.text);
  await page.tap('#btnUs');
  await sleep(900);
  s = await state(page);
  check('score: we win on their serve: side-out, rotate to S6, we serve', s.us === '1' && s.rot === 1 && s.serve, s);
  await page.tap('#btnUs');
  await sleep(900);
  s = await state(page);
  check('score: we win on our serve: point, no rotation', s.us === '2' && s.rot === 1 && s.serve, s);
  await page.tap('#btnUndo');
  await sleep(700);
  await page.tap('#btnUndo');
  await sleep(700);
  await page.tap('#btnUndo');
  await sleep(900);
  s = await state(page);
  const undoOff = await page.evaluate(() => document.getElementById('btnUndo').disabled);
  check('undo: three undos return to 0-0 in S1 on receive, then undo is off', s.us === '0' && s.them === '0' && s.rot === 0 && !s.serve && undoOff, s);

  // house rule: S5 on our serve
  await page.tap('#serveSwitch');
  await sleep(300);
  await page.tap('#rots button[data-step="2"]');
  await sleep(900);
  pk = await onCourt();
  check('house rule: in S5 on our serve the middle is on court and the libero on the bench', pk.MB1.opacity === 1 && pk.MB2.opacity === 1 && pk.L.opacity < 1, {
    MB1: pk.MB1.opacity,
    L: pk.L.opacity
  });
  await page.tap('#btnPlay');
  await sleep(1700);
  pk = await onCourt();
  check(
    'house rule: after serving he defends zone 5 and the outside takes zone 6',
    near(pk.MB1.p, VB.ANCHORS['base.BL'], 0.05) && near(pk.OH1.p, VB.ANCHORS['base.BM'], 0.05),
    { MB1: pk.MB1.p, OH1: pk.OH1.p }
  );
  await page.screenshot({ path: path.join(shots, 'phone-mb-serve.png') });
  await page.tap('#btnThem');
  await sleep(900);
  pk = await onCourt();
  check('house rule: when the serve is lost the libero comes in for him', pk.L.opacity === 1 && pk.MB1.opacity < 1);
  await page.tap('#tab-score');
  await sleep(350);
  const log = await page.evaluate(() => [...document.querySelectorAll('#log li')].map(li => li.textContent));
  check(
    'log: the rally is logged with its reason and the libero change',
    log.length === 1 && /Serve lost/.test(log[0]) && /Libero in for MB1/.test(log[0]),
    log
  );
  await page.screenshot({ path: path.join(shots, 'phone-sheet-score.png') });
  await page.tap('#tab-score');
  await sleep(250);

  // Italian
  await page.tap('#langBtn');
  await sleep(400);
  s = await state(page);
  pk = await onCourt();
  const it = await page.evaluate(() => ({
    rots: [...document.querySelectorAll('#rots button')].map(b => b.textContent),
    scen: [...document.querySelectorAll('#scen button')].map(b => b.textContent),
    tabs: [...document.querySelectorAll('#nav [data-sheet]')].map(b => b.textContent),
    clipped: [...document.querySelectorAll('.controls button, #nav button')].filter(b => b.scrollWidth > b.clientWidth + 1).map(b => b.textContent)
  }));
  check(
    'Italian: rotations P1..P2, pucks P / S1 / C1 / O, Italian stage names',
    s.lang === 'it' &&
      it.rots.join() === 'P1,P6,P5,P4,P3,P2' &&
      pk.S.label === 'P' &&
      pk.OH1.label === 'S1' &&
      pk.MB2.label === 'C2' &&
      pk.OPP.label === 'O' &&
      s.title === 'Al fischio',
    { it, title: s.title }
  );
  check('Italian: no control label is cut off on a phone', it.clipped.length === 0, it.clipped);
  await page.screenshot({ path: path.join(shots, 'phone-it.png') });

  // names and setup code
  await page.tap('#tab-team');
  await sleep(350);
  await page.fill('#name-S', 'Marta');
  await page.fill('#name-OH1', '<b>Gio</b>');
  await sleep(350);
  pk = await onCourt();
  const code = await page.inputValue('#shareCode');
  check(
    'names: typed names show under the pucks as plain text',
    pk.S.name === 'Marta' && pk.OH1.name === '<b>Gio</b>' && (await page.evaluate(() => !document.querySelector('#court b'))),
    { S: pk.S.name, OH1: pk.OH1.name }
  );
  check(
    'share: the setup code is letters and digits and decodes to this setup',
    /^vrb3[0-9A-Za-z]+$/.test(code) && VB.decodeSetup(code).ok && VB.decodeSetup(code).setup.names.S === 'Marta',
    code.length
  );
  await page.screenshot({ path: path.join(shots, 'phone-sheet-team.png') });
  await page.tap('[data-act="copy"]');
  await sleep(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText()).catch(() => null);
  check('share: "Copy the code" puts the code on the clipboard', clip === code, clip?.length);
  check('phone, light: no script errors', errors.length === 0, errors);
  await ctx.close();

  /* ----- a teammate loads the code on a clean phone ----- */
  const b = await open({ w: 390, h: 740, dpr: 3, mobile: true, locale: 'it-IT' });
  check('language: an Italian phone starts in Italian', (await state(b.page)).lang === 'it');
  await b.page.tap('#tab-team');
  await sleep(350);
  await b.page.fill('#importText', 'ciao');
  await b.page.tap('[data-act="read"]');
  await sleep(200);
  const bad = await b.page.evaluate(() => {
    const n = document.getElementById('importPreview');
    return n?.classList.contains('bad') && n.textContent;
  });
  check('import: text that is not a code is refused with a reason', !!bad, bad);
  await b.page.fill('#importText', '  ' + code.slice(0, 30) + '\n' + code.slice(30) + ' ');
  await b.page.tap('[data-act="read"]');
  await sleep(200);
  const prev = await b.page.evaluate(() => {
    const n = document.getElementById('importPreview');
    return n && !n.classList.contains('bad') && n.textContent;
  });
  check(
    'import: a pasted code (with a line break) is read and summarised before anything changes',
    !!prev && /2/.test(prev) && (await puck(b.page, 'S')).name === '',
    prev
  );
  await b.page.tap('[data-act="replace"]');
  await sleep(900);
  const imported = await saved(b.page);
  check(
    'import: "Replace my setup" loads names and formations',
    (await puck(b.page, 'S')).name === 'Marta' && imported.calls.some(c => c.def['defR.BL'] !== undefined)
  );
  check('teammate phone: no script errors', b.errors.length === 0, b.errors);
  await b.ctx.close();

  /* ----- the same code in the page address ----- */
  const c = await open({ w: 390, h: 740, dpr: 3, mobile: true }, code);
  const banner = await c.page.evaluate(() => !document.getElementById('banner').hidden && document.getElementById('bannerText').textContent);
  check('link: a setup code in the address is offered, not applied silently', !!banner && (await puck(c.page, 'S')).name === '', banner);
  await c.page.screenshot({ path: path.join(shots, 'phone-banner.png') });
  await c.page.tap('#bannerLoad');
  await sleep(900);
  check(
    'link: "Load it" applies the setup and hides the offer',
    (await puck(c.page, 'S')).name === 'Marta' && (await c.page.evaluate(() => document.getElementById('banner').hidden))
  );
  check('link phone: no script errors', c.errors.length === 0, c.errors);
  await c.ctx.close();
}
