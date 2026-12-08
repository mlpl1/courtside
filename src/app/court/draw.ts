// One frame of the court: pucks, ball and the rule overlays, written straight to the SVG nodes (no reactivity here).
// Also works out what the strip under the court says, and hands it to the engine as a signal.
import VB from '../../core.js';
import type { Id, Pt, Overlap } from '../../core.js';
import type { Info } from '../types.ts';
import { store } from '../state.ts';
import { ui, frozen, isCallsQuestion } from '../uiState.ts';
import { tl, court, cur, lastStage, stageNow, atWhistle, setDrawn, setInfo, liftNow, settleNow } from '../engine.ts';
import { t, nameOf, quizAsk, planNameOf, callNameOf, metres, firstSentence, pairText, stageTitle, stageText } from '../text.ts';
import { U, ease, easeOut, lerp, dist, clamp01, el } from './geometry.ts';

// What the strip under the court says: the verdict at the whistle, the play after it.
export function infoModel(res: Overlap | null): Info {
  const q = ui.quiz,
    st = cur.stages[stageNow()].id;
  if (q.on && q.q) {
    const title = t('app.tab.quiz') + (q.total ? ' ' + q.right + '/' + q.total : '');
    const ask = quizAsk(q.q);
    const calls = isCallsQuestion(q.q);
    // a calls question is longer than a whistle one: the strip shows only the question (the Quiz sheet says how to answer)
    if (!q.res) return { state: 'play', badge: '', title, text: tl.hint || (calls ? ask : ask + ' ' + t('quiz.how')) };
    const d = metres(q.res.dist);
    if (!q.res.legal)
      return { state: 'fault', badge: t('verdict.badge.fault'), title, text: t('quiz.fault') + ' ' + firstSentence(pairText('fault', q.res.faults[0])) };
    const wrong = calls ? t('quiz.farCall', { dist: d }) : t('quiz.far', { dist: d });
    let text = q.res.ok ? t('quiz.ok', { dist: d }) : wrong;
    if (q.q.kind === 'plan' && q.q.side) {
      text += ' ' + t(`quiz.planCall.${q.q.side}`, { plan: planNameOf(q.q.plan!), call: callNameOf(q.q.call!) });
    }
    return q.res.ok ? { state: 'clear', badge: t('verdict.badge.clear'), title, text } : { state: 'level', badge: '', title, text };
  }
  const title = stageTitle(cur, st);
  if (!res) return { state: 'play', badge: '', title, text: tl.hint || firstSentence(stageText(cur, st)) };
  const dragging = tl.drag?.moved;
  if (!res.applies) {
    const server = !!dragging && tl.drag!.id === cur.L.byZone[1];
    return {
      state: 'free',
      badge: t('verdict.badge.free'),
      title,
      text: dragging ? t(server ? 'verdict.hint.dragServer' : 'verdict.hint.dragFree') : tl.hint || t('verdict.free')
    };
  }
  const faults = res.pairs.filter(p => p.state === 'fault'),
    levels = res.pairs.filter(p => p.state === 'level');
  const more = (n: number): string => (n > 1 ? ' ' + t('verdict.more', { n: n - 1 }) : '');
  if (res.soft) {
    return faults.length
      ? { state: 'softoff', badge: t('verdict.badge.softoff'), title, text: t('verdict.soft.off', { A: nameOf(faults[0].A), B: nameOf(faults[0].B) }) }
      : { state: 'softok', badge: t('verdict.badge.softok'), title, text: tl.hint || t('verdict.soft.ok') };
  }
  if (faults.length) return { state: 'fault', badge: t('verdict.badge.fault'), title, text: pairText('fault', faults[0]) + more(faults.length) };
  if (levels.length) return { state: 'level', badge: t('verdict.badge.level'), title, text: pairText('level', levels[0]) + more(levels.length) };
  return {
    state: 'clear',
    badge: t('verdict.badge.clear'),
    title,
    text: dragging ? t('verdict.hint.drag') : tl.hint || t(cur.L.weServe ? 'verdict.clear.server' : 'verdict.clear.all', { n: res.pairs.length })
  };
}

function drawPairs(layer: SVGGElement, res: Overlap | null, pos: Partial<Record<Id, Pt>>): void {
  layer.replaceChildren();
  if (!res?.applies) return;
  for (const p of res.pairs) {
    const far = (p.a === 4 && p.b === 2) || (p.a === 5 && p.b === 1);
    if (p.state === 'clear' && (far || !store.set.lines)) continue;
    const a = pos[p.A] as Pt,
      b = pos[p.B] as Pt;
    const at = { x1: a[0] * U, y1: a[1] * U, x2: b[0] * U, y2: b[1] * U };
    if (p.state === 'clear') el('line', Object.assign({ class: 'pair clear', 'stroke-width': 4, 'stroke-dasharray': '3 13' }, at), layer);
    else {
      el('line', Object.assign({ class: 'pair-halo', 'stroke-width': 18 }, at), layer);
      el('line', Object.assign({ class: 'pair ' + p.state, 'stroke-width': p.state === 'fault' ? 9 : 7 }, at), layer);
    }
  }
}

// While a puck is dragged at the whistle: green where it is clear, stripes where it is level with a neighbour.
function drawRegion(layer: SVGGElement, pos: Partial<Record<Id, Pt>>): void {
  layer.replaceChildren();
  const d = tl.drag;
  if (!d?.moved || frozen() || d.key !== 'w') return;
  const reg = VB.legalRegion(cur.L, pos, d.id, cur.mode);
  const box = (r: { x0: number; y0: number; x1: number; y1: number }) => ({ x: r.x0 * U, y: r.y0 * U, width: (r.x1 - r.x0) * U, height: (r.y1 - r.y0) * U });
  const path = (r: { x0: number; y0: number; x1: number; y1: number }) => `M${r.x0 * U} ${r.y0 * U}H${r.x1 * U}V${r.y1 * U}H${r.x0 * U}Z`;
  if (reg.free) {
    if (reg.legal) el('rect', Object.assign({ class: 'reg-clear', 'stroke-width': 4, rx: 8 }, box(reg.legal)), layer);
    return;
  }
  if (reg.legal)
    el(
      'path',
      {
        d: path(reg.legal) + (reg.clear ? path(reg.clear) : ''),
        'fill-rule': 'evenodd',
        fill: 'url(#hatch)',
        class: 'reg-level',
        'stroke-width': 3,
        'stroke-dasharray': '14 10'
      },
      layer
    );
  if (reg.clear) el('rect', Object.assign({ class: 'reg-clear', 'stroke-width': 4 }, box(reg.clear)), layer);
}

export const routes: { key: string | null } = { key: null }; // what the arrows show now; reset to redraw them

// When the rally is paused on a stage, arrows show where everyone goes next.
function drawRoutes(layer: SVGGElement, tt: number): void {
  const k = Math.round(tt);
  const show = !tl.drag && !tl.play && !tl.tween && !tl.morph && !frozen() && Math.abs(tt - k) < 0.02 && k < lastStage();
  const key = show ? tl.ver + ':' + k : '';
  if (key === routes.key) return;
  routes.key = key;
  layer.replaceChildren();
  if (!show) return;
  const r = tl.R / U;
  for (const c of cur.L.court) {
    const a = (cur.poses[k][c] as { p: Pt }).p,
      b = (cur.poses[k + 1][c] as { p: Pt }).p,
      d = dist(a, b);
    if (d < 0.9) continue;
    const ux = (b[0] - a[0]) / d,
      uy = (b[1] - a[1]) / d;
    const line: Record<string, string | number> = {
      x1: (a[0] + ux * (r + 0.08)) * U,
      y1: (a[1] + uy * (r + 0.08)) * U,
      x2: (b[0] - ux * 0.3) * U,
      y2: (b[1] - uy * 0.3) * U,
      class: 'route',
      'stroke-width': 5
    };
    if (c === 'S') line['stroke-dasharray'] = '16 12';
    el('line', line, layer);
    const hx = b[0] - ux * 0.06,
      hy = b[1] - uy * 0.06,
      l = 0.28,
      w = 0.13;
    el(
      'polygon',
      {
        class: 'route-head',
        points: [
          [hx, hy],
          [hx - ux * l - uy * w, hy - uy * l + ux * w],
          [hx - ux * l + uy * w, hy - uy * l - ux * w]
        ]
          .map(p => (p[0] * U).toFixed(1) + ',' + (p[1] * U).toFixed(1))
          .join(' ')
      },
      layer
    );
  }
  const next = cur.poses[k + 1].S;
  if (next && next.key === 'target' && cur.poses[k].S?.key !== 'target') {
    el('circle', { cx: next.p[0] * U, cy: next.p[1] * U, r: 26, class: 'target-ring', 'stroke-width': 5 }, layer);
    el('circle', { cx: next.p[0] * U, cy: next.p[1] * U, r: 7, class: 'target-dot' }, layer);
  }
}

export function draw(now: number): void {
  const refs = court.refs!,
    nodes = refs.nodes,
    layers = refs.layers;
  const L = cur.L,
    n = lastStage(),
    q = ui.quiz,
    tt = tl.t;
  const i = Math.min(n - 1, Math.max(0, Math.floor(tt))),
    u = ease(clamp01(tt - i));
  const mRaw = tl.morph ? clamp01((now - tl.morph.start) / tl.morph.dur) : 1,
    mk = tl.morph ? (tl.morph.out ? easeOut : ease)(mRaw) : 1;
  const whistle = atWhistle();
  const ids = cur.stages.map(s => s.id),
    iPass = ids.indexOf('pass'),
    iSet = ids.indexOf('set'),
    iAtk = ids.indexOf('attack');
  const asked = q.on && q.q ? q.q.id : null;
  const next: Partial<Record<Id, Pt>> = {};
  let res: Overlap | null = null;

  for (const id of VB.IDS) {
    const node = nodes[id],
      on = L.court.includes(id);
    let p: Pt | null = on ? lerp((cur.poses[i][id] as { p: Pt }).p, (cur.poses[i + 1][id] as { p: Pt }).p, u) : cur.bench[id] || null;
    if (id === asked) p = (q.p as Pt | null) || VB.BENCH;
    // the player who uses this device ("who are you" in the Team sheet): a ring of their own while on court
    // (not while a quiz puck waits on the bench to be placed: there the ring would run off the board)
    const me = on && id === store.me && !(id === asked && !q.p);
    node.me.setAttribute('opacity', me ? '1' : '0');
    if (me) node.g.setAttribute('data-me', 'true');
    else node.g.removeAttribute('data-me');
    if (!p || (q.on && !q.res && id !== asked)) {
      node.g.setAttribute('display', 'none');
      continue;
    }
    const from = tl.morph?.from[id];
    if (from) p = lerp(from, p, mk);
    next[id] = p;
    // a puck under a still finger, or just let go, is only drawn higher: the verdict judges where it stands
    const up = tl.drag && !tl.drag.moved && tl.drag.id === id ? liftNow(now) : tl.settle?.id === id ? settleNow(now) : 0;
    node.g.removeAttribute('display');
    node.g.setAttribute('transform', `translate(${(p[0] * U).toFixed(1)} ${((p[1] - up) * U).toFixed(1)})`);
    node.g.setAttribute('opacity', on ? '1' : '0.45');
    if (on && !L.isFront(id)) node.disc.setAttribute('stroke-dasharray', `${(tl.R * 0.3).toFixed(0)} ${(tl.R * 0.2).toFixed(0)}`);
    else node.disc.removeAttribute('stroke-dasharray');
    // zone number at the whistle, passer and hitter rings while they matter
    const zo = on && cur.scenario === 'start' && !q.on ? clamp01(1.5 - tt * 2.5) : 0;
    node.zb.setAttribute('opacity', String(zo));
    node.zt.setAttribute('opacity', String(zo));
    let ring = 0,
      thick = false; // thin ring: waits for the serve; thick ring: plays the ball next
    if (on && !q.on) {
      if (cur.passers.includes(id) && tt < 1.6) ring = clamp01(1.6 - tt) * 0.6;
      if (id === cur.passer && iPass >= 0 && Math.abs(tt - iPass) < 0.6) {
        ring = 1;
        thick = true;
      }
      if (id === cur.hitter && iSet >= 0 && tt > iSet - 0.6 && tt < iAtk + 0.4) {
        ring = 1;
        thick = true;
      }
    }
    node.ring.setAttribute('opacity', String(ring));
    node.ring.setAttribute('stroke-width', thick ? '9' : '4');
  }
  setDrawn(next);

  if (whistle && !q.on) {
    const pos: Partial<Record<Id, Pt>> = {};
    for (const c of L.court) pos[c] = next[c];
    res = VB.checkOverlap(L, pos, cur.mode);
  }
  // while a puck is dragged at the whistle, it and the players it is judged against turn see-through and show their feet
  const bad = new Set<Id>(),
    near = new Set<Id>();
  if (res?.applies) {
    for (const p of res.pairs)
      if (p.state === 'fault' && !res.soft) {
        bad.add(p.A);
        bad.add(p.B);
      }
    if (tl.drag?.moved) {
      const z = L.zoneOf(tl.drag.id);
      near.add(tl.drag.id);
      for (const p of res.pairs)
        if (p.a === z || p.b === z) {
          near.add(p.A);
          near.add(p.B);
        }
    }
  }
  for (const id of VB.IDS) {
    const node = nodes[id],
      judged = !!(res?.applies && L.court.includes(id));
    const feet = judged && near.has(id) ? 0.95 : 0;
    node.footL.setAttribute('opacity', String(feet));
    node.footR.setAttribute('opacity', String(feet));
    node.disc.setAttribute('fill-opacity', near.has(id) ? '0.45' : '1');
    node.label.setAttribute('opacity', near.has(id) ? '0.55' : '1');
    node.g.classList.toggle('is-fault', bad.has(id) || (id === asked && !!q.res && !q.res.legal));
    node.g.classList.toggle('is-ok', id === asked && !!q.res && q.res.ok);
  }
  drawPairs(layers.lines, res, next);
  drawRegion(layers.region, next);
  drawRoutes(layers.routes, tt);

  layers.ghost.replaceChildren();
  if (q.on && q.res && asked) {
    const g = q.res.target as Pt;
    el('circle', { cx: g[0] * U, cy: g[1] * U, r: tl.R + 8, class: 'ghost', 'stroke-width': 6, 'stroke-dasharray': '16 12' }, layers.ghost);
  }

  const b = lerp(cur.ball[i], cur.ball[i + 1], u),
    lift = cur.arcs[i] * 4 * u * (1 - u),
    // the quiz hides the ball too, except at a block question, where it shows which side they attack from
    blockQ = q.on && isCallsQuestion(q.q),
    hide = q.on && !blockQ ? 0 : clamp01((mRaw - 0.6) / 0.4); // hidden while the pucks glide to a new rally, fading in as they arrive
  const s = tl.ballR / 10;
  refs.ballShadow.setAttribute('cx', String(b[0] * U));
  refs.ballShadow.setAttribute('cy', String(b[1] * U + 4));
  refs.ballShadow.setAttribute('rx', String(tl.ballR * 0.85));
  refs.ballShadow.setAttribute('ry', String(tl.ballR * 0.5));
  refs.ballShadow.setAttribute('opacity', String(hide));
  refs.ballG.setAttribute('transform', `translate(${(b[0] * U).toFixed(1)} ${(b[1] * U - lift * 60).toFixed(1)}) scale(${(s * (1 + lift * 0.5)).toFixed(3)})`);
  refs.ballG.setAttribute('opacity', String(hide));

  setInfo(infoModel(res));
  const scrub = court.scrub;
  if (scrub && +scrub.value !== tt) scrub.value = String(tt);
}
