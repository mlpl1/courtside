// Browser checks: press and glide: steps during a glide, the touch lift, interrupted glides, pressed buttons, sheets.
import { check, sleep, open, mapper, puck, state, saved, LIFT, near } from './lib.mjs';

export default async function () {
  const { ctx, page, errors } = await open({ w: 390, h: 740, mobile: true });
  await page.tap('#serveSwitch'); // we receive: a rally of five moments
  await sleep(900);

  // two quick → presses during a glide go two stages on
  await page.keyboard.press('ArrowRight');
  await sleep(120);
  await page.keyboard.press('ArrowRight');
  await sleep(2600);
  const two = await state(page);
  check('press and glide: two → presses during a glide land two stages on', two.scrub === 2, { scrub: two.scrub });
  await page.tap('#btnPrev');
  await page.tap('#btnPrev');
  await sleep(1800);

  // a puck held still under a finger rises above it; let go without moving, it drops back and nothing is saved
  const m = await mapper(page);
  const rest = await puck(page, 'S'),
    savedBefore = JSON.stringify(await saved(page));
  const cdp = await ctx.newCDPSession(page);
  const spot = m.px(rest.p),
    tp = [{ x: Math.round(spot.x), y: Math.round(spot.y), id: 1, radiusX: 8, radiusY: 8, force: 1 }];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: tp });
  await sleep(300);
  const held = await puck(page, 'S');
  const liftPx = (rest.p[1] - held.p[1]) * 100 * m.k;
  check('press and glide: a puck held still under a finger rises above it', Math.abs(liftPx - LIFT) < 8 && Math.abs(held.p[0] - rest.p[0]) < 0.01, {
    liftPx: Math.round(liftPx)
  });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
  await sleep(400);
  const back = await puck(page, 'S');
  check(
    'press and glide: let go without moving, the puck drops back to its spot and nothing is saved',
    near(back.p, rest.p, 0.005) && JSON.stringify(await saved(page)) === savedBefore,
    { rest: rest.p, back: back.p }
  );

  // a rally change while the pucks glide carries on from their speed, instead of starting again from rest
  const carry = await page.evaluate(
    () =>
      new Promise(done => {
        const g = () => {
          const m = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(document.querySelector('#court g.puck[data-id="S"]').getAttribute('transform'));
          return [+m[1], +m[2]];
        };
        document.getElementById('btnNext').click();
        setTimeout(() => {
          const rots = [...document.querySelectorAll('#rots button')],
            on = rots.findIndex(b => b.getAttribute('aria-pressed') === 'true');
          const p0 = g(),
            t0 = performance.now(),
            seen = [];
          rots[(on + 3) % rots.length].click();
          const frame = () => {
            const t = performance.now() - t0;
            seen.push([t, g()]);
            if (t < 1000) requestAnimationFrame(frame);
            else {
              const end = seen[seen.length - 1][1],
                d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
              const early = seen.find(([t]) => t >= 60) || seen[0];
              done({ frac: d(early[1], p0) / Math.max(1, d(end, p0)), at: Math.round(early[0]), travel: Math.round(d(end, p0)) });
            }
          };
          requestAnimationFrame(frame);
        }, 250);
      })
  );
  check("press and glide: a rally change during a glide carries on from the pucks' speed", carry.travel > 40 && carry.frac > 0.12, carry);

  // the ball fades in as the pucks arrive at a new rally, instead of popping in when they stop
  await sleep(600);
  const ball = await page.evaluate(
    () =>
      new Promise(done => {
        const rots = [...document.querySelectorAll('#rots button')],
          on = rots.findIndex(b => b.getAttribute('aria-pressed') === 'true'),
          seen = [],
          t0 = performance.now();
        rots[(on + 1) % rots.length].click();
        const frame = () => {
          seen.push(+document.getElementById('ball').getAttribute('opacity'));
          if (performance.now() - t0 < 1000) requestAnimationFrame(frame);
          else done({ between: seen.filter(o => o > 0.05 && o < 0.95).length, last: seen[seen.length - 1] });
        };
        requestAnimationFrame(frame);
      })
  );
  check('press and glide: the ball fades in as the pucks arrive at a new rally', ball.between >= 2 && ball.last === 1, ball);

  // the arrows to the next moment fade in
  await sleep(300);
  const arrows = await page.evaluate(() => [...document.querySelectorAll('#court .route')].map(r => getComputedStyle(r).animationName));
  check('press and glide: the arrows to the next moment fade in', arrows.length > 0 && arrows.every(a => a === 'fade-in'), arrows);

  // every button gives way under a press (forced :active, so nothing is clicked), the Team sheet's included
  await page.tap('#tab-team');
  await sleep(400);
  const press = await ctx.newCDPSession(page);
  await press.send('DOM.enable');
  await press.send('CSS.enable');
  const { root } = await press.send('DOM.getDocument', { depth: -1 });
  const { nodeIds } = await press.send('DOM.querySelectorAll', { nodeId: root.nodeId, selector: 'button:not(:disabled)' });
  for (const nodeId of nodeIds) await press.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: ['active'] });
  await sleep(300);
  const scales = await page.evaluate(() =>
    [...document.querySelectorAll('button:not(:disabled)')].map(b => ({
      id: b.id || b.getAttribute('aria-label') || b.textContent.trim(),
      s: getComputedStyle(b).scale
    }))
  );
  for (const nodeId of nodeIds) await press.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: [] });
  await press.detach();
  const flat = scales.filter(b => !(+b.s > 0.95 && +b.s < 1));
  check('press and glide: every button gives way a little under a press', scales.length > 30 && flat.length === 0, { buttons: scales.length, flat });
  await page.tap('#tab-team');
  await sleep(400);

  // from one sheet straight to another: the new one is there at once, the old one gone
  await page.tap('#tab-team');
  await sleep(500);
  await page.tap('#tab-rules');
  await sleep(40);
  const swap = await page.evaluate(() => ({
    top: document.getElementById('sheet-rules').getBoundingClientRect().top,
    old: getComputedStyle(document.getElementById('sheet-team')).visibility
  }));
  await sleep(500);
  const settled = await page.evaluate(() => document.getElementById('sheet-rules').getBoundingClientRect().top);
  check('press and glide: from one sheet straight to another, neither slides', Math.abs(swap.top - settled) < 2 && swap.old === 'hidden', {
    ...swap,
    settled
  });
  const speeds = await page.evaluate(() => {
    const dur = el => parseFloat(getComputedStyle(el).transitionDuration.split(', ')[0]);
    return { open: dur(document.getElementById('sheet-rules')), close: dur(document.getElementById('sheet-team')) };
  });
  check('press and glide: a sheet closes faster than it opens', speeds.close > 0 && speeds.close < speeds.open, speeds);
  await page.tap('#tab-rules');
  await sleep(300);
  // the DevTools sessions above make Chrome fetch the manifest, which file:// refuses; the board itself never asks
  const real = errors.filter(e => !/manifest\.webmanifest/.test(e));
  check('press and glide: no script errors', real.length === 0, real);
  await ctx.close();

  // with a mouse, the button under the pointer is tinted
  const lap = await open({ w: 1280, h: 800 });
  await lap.page.hover('#btnNext');
  await sleep(150);
  const tint = await lap.page.evaluate(() => getComputedStyle(document.getElementById('btnNext')).backgroundImage);
  check('press and glide: with a mouse, the button under the pointer is tinted', /gradient/.test(tint), { tint });
  // with a mouse a press darkens instead of shrinking, so a click just inside a button's edge still counts
  const r = await lap.page.evaluate(() => {
    const b = document.getElementById('btnUs').getBoundingClientRect();
    return { x: b.left + 1, y: b.top + b.height / 2 };
  });
  await lap.page.mouse.move(r.x, r.y);
  await lap.page.mouse.down();
  await sleep(200);
  const pressed = await lap.page.evaluate(() => {
    const c = getComputedStyle(document.getElementById('btnUs'));
    return { scale: c.scale, tint: c.backgroundImage };
  });
  await lap.page.mouse.up();
  await sleep(400);
  const us = (await state(lap.page)).us;
  check(
    'press and glide: with a mouse, a pressed button darkens and keeps its size, so a click at its edge counts',
    pressed.scale === 'none' && /0\.24/.test(pressed.tint) && us === '1',
    { ...pressed, us }
  );
  // in two columns the verdict strip opens nothing, so it shows no tint under the mouse
  await lap.page.hover('#verdict');
  await sleep(150);
  const vt = await lap.page.evaluate(() => getComputedStyle(document.getElementById('verdict')).backgroundImage);
  check('press and glide: in two columns the verdict strip, which opens nothing, shows no tint', vt === 'none', { vt });
  // a switch that is on keeps its colour under the mouse and still gets the tint (the two set different properties)
  await lap.page.hover('[data-act="lines"]');
  await sleep(150);
  const sw = await lap.page.evaluate(() => {
    const t = document.querySelector('[data-act="lines"]'),
      c = getComputedStyle(t.querySelector('.sw')),
      probe = document.body.appendChild(document.createElement('i'));
    probe.style.backgroundColor = 'var(--ok)';
    const ok = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return { on: t.getAttribute('aria-pressed'), tint: c.backgroundImage, color: c.backgroundColor, ok };
  });
  check(
    'press and glide: with a mouse, a switch that is on keeps its colour and shows the tint',
    sw.on === 'true' && /gradient/.test(sw.tint) && sw.color === sw.ok,
    sw
  );
  await lap.ctx.close();

  // a phone held sideways has two columns and a touch screen: buttons give way, the verdict strip (opens nothing) does not
  const side = await open({ w: 740, h: 390, mobile: true });
  const sideCdp = await side.ctx.newCDPSession(side.page);
  await sideCdp.send('DOM.enable');
  await sideCdp.send('CSS.enable');
  const doc = await sideCdp.send('DOM.getDocument', { depth: -1 });
  const scaleOf = async sel => {
    const { nodeId } = await sideCdp.send('DOM.querySelector', { nodeId: doc.root.nodeId, selector: sel });
    await sideCdp.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: ['active'] });
    await sleep(250); // the scale eases in over 0.12 s
    const v = await side.page.evaluate(q => getComputedStyle(document.querySelector(q)).scale, sel);
    await sideCdp.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: [] });
    return v;
  };
  const sideways = {
    wide: await side.page.evaluate(() => getComputedStyle(document.getElementById('app')).display),
    next: await scaleOf('#btnNext'),
    verdict: await scaleOf('#verdict')
  };
  await sideCdp.detach();
  check(
    'press and glide: on a phone held sideways a pressed button gives way, the verdict strip does not',
    sideways.wide === 'grid' && +sideways.next < 1 && sideways.verdict === 'none',
    sideways
  );
  await side.ctx.close();
}
