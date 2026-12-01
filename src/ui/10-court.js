/* The court drawing: static lines once, then pucks, ball and rule overlays every frame. Units are centimetres. */
const svg = $('court');
const V = VB.VIEW, U = 100;
const ease = x => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const lerp = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const clamp01 = v => Math.max(0, Math.min(1, v));
function el(tag, attrs, parent) {
  const n = document.createElementNS(NS, tag);
  for (const k in attrs) n.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(n);
  return n;
}

const layers = {}, nodes = {}, courtText = {};
let drawn = {};                         // where each visible puck is right now, in metres
let ballG, ballShadow, lastInfoSig = '';

function buildCourt() {
  const w = (V.x1 - V.x0) * U, h = (V.y1 - V.y0) * U;
  svg.setAttribute('viewBox', `${V.x0 * U} ${V.y0 * U} ${w} ${h}`);
  const defs = el('defs', {}, svg);
  const hatch = el('pattern', { id: 'hatch', width: 18, height: 18, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, defs);
  el('rect', { width: 8, height: 18, class: 'hatch-fill' }, hatch);

  el('rect', { x: V.x0 * U, y: V.y0 * U, width: w, height: h, class: 'c-free' }, svg);
  el('rect', { x: 0, y: V.y0 * U, width: 900, height: -V.y0 * U, class: 'c-opp' }, svg);
  el('rect', { x: 0, y: 0, width: 900, height: 900, class: 'c-court' }, svg);
  el('rect', { x: 0, y: 0, width: 900, height: 300, class: 'c-front' }, svg);
  const zc = { 4: [150, 150], 3: [450, 150], 2: [750, 150], 5: [150, 600], 6: [450, 600], 1: [750, 600] };
  for (const z in zc) el('text', { x: zc[z][0], y: zc[z][1] + 60, 'text-anchor': 'middle', 'font-size': 170, class: 'c-zone' }, svg).textContent = z;

  // Lines are 5 cm wide and belong to the court (rule 1.3). Attack-line extensions and service-zone marks as in rules 1.3.4 and 1.4.2.
  const g = el('g', { class: 'c-line', 'stroke-width': 5 }, svg);
  el('rect', { x: 2.5, y: 0, width: 895, height: 897.5 }, g);
  el('line', { x1: 0, y1: 300, x2: 900, y2: 300 }, g);
  el('line', { x1: 2.5, y1: V.y0 * U, x2: 2.5, y2: 0 }, g);
  el('line', { x1: 897.5, y1: V.y0 * U, x2: 897.5, y2: 0 }, g);
  el('line', { x1: -20, y1: 300, x2: V.x0 * U, y2: 300, 'stroke-dasharray': '15 20' }, g);
  el('line', { x1: 920, y1: 300, x2: V.x1 * U, y2: 300, 'stroke-dasharray': '15 20' }, g);
  el('line', { x1: 2.5, y1: 920, x2: 2.5, y2: 935 }, g);
  el('line', { x1: 897.5, y1: 920, x2: 897.5, y2: 935 }, g);

  el('rect', { x: -50, y: -7, width: 1000, height: 14, class: 'c-net' }, svg);
  el('rect', { x: -50, y: -2, width: 1000, height: 4, class: 'c-tape' }, svg);
  el('circle', { cx: -50, cy: 0, r: 11, class: 'c-post' }, svg);
  el('circle', { cx: 950, cy: 0, r: 11, class: 'c-post' }, svg);
  for (const ax of [-1, 895]) for (let i = 0; i < 4; i++) el('rect', { x: ax, y: -43 + i * 9, width: 6, height: 9, fill: i % 2 ? '#FFFFFF' : '#D7262E' }, svg);

  courtText.them = el('text', { x: 22, 'text-anchor': 'start', class: 'c-label' }, svg);       // top-left corner, clear of the ball's paths
  courtText.zone = el('text', { x: 450, 'text-anchor': 'middle', class: 'c-label' }, svg);
  courtText.bench = el('text', { 'text-anchor': 'start', class: 'c-label' }, svg);

  for (const name of ['region', 'lines', 'routes', 'ghost', 'pucks']) layers[name] = el('g', {}, svg);
  layers.ball = el('g', { 'pointer-events': 'none' }, svg);

  for (const id of VB.IDS) {
    const role = VB.roleOfId(id).toLowerCase();
    const g2 = el('g', { class: 'puck', 'data-id': id }, layers.pucks);
    const n = { g: g2 };
    n.ring = el('circle', { class: 'ring', 'stroke-width': 6, opacity: 0 }, g2);
    n.shadow = el('circle', { class: 'shadow', cy: 6 }, g2);
    n.disc = el('circle', { class: 'disc', 'stroke-width': 6, style: `fill:var(--r-${role})` }, g2);
    n.footL = el('rect', { class: 'foot', x: -23, y: -15, width: 11, height: 30, rx: 4 }, g2);
    n.footR = el('rect', { class: 'foot', x: 12, y: -15, width: 11, height: 30, rx: 4 }, g2);
    n.label = el('text', { class: 'code', 'text-anchor': 'middle', style: `fill:var(--r-${role}-ink)` }, g2);
    n.name = el('text', { class: 'name', 'text-anchor': 'middle' }, g2);
    n.zb = el('circle', { class: 'zb' }, g2);
    n.zt = el('text', { class: 'zt', 'text-anchor': 'middle' }, g2);
    nodes[id] = n;
  }
  ballShadow = el('ellipse', { class: 'ball-shadow' }, layers.ball);
  ballG = el('g', { id: 'ball' }, layers.ball);
  el('circle', { r: 10, fill: '#FFD21F', stroke: '#14213D', 'stroke-width': 1.2 }, ballG);
  el('path', { d: 'M-9 -3.2C-4 -7.6 4 -7.6 9 -3.2M-9 3.2C-4 7.6 4 7.6 9 3.2', stroke: '#1D4FB8', 'stroke-width': 3, fill: 'none', 'stroke-linecap': 'round' }, ballG);
}

// Puck, label and touch sizes follow the drawn size of the court, so a phone gets larger magnets than a laptop.
function applyScale() {
  const r = $('courtWrap').getBoundingClientRect(), vw = (V.x1 - V.x0) * U, vh = (V.y1 - V.y0) * U;
  if (!r.width || !r.height) return;
  ui.scale = Math.min(r.width / vw, r.height / vh);
  svg.style.width = (vw * ui.scale).toFixed(1) + 'px'; svg.style.height = (vh * ui.scale).toFixed(1) + 'px';
  svg.style.left = ((r.width - vw * ui.scale) / 2).toFixed(1) + 'px'; svg.style.top = ((r.height - vh * ui.scale) / 2).toFixed(1) + 'px';
  ui.R = Math.min(64, Math.max(50, 18 / ui.scale));
  ui.hitR = Math.max(ui.R + 14, 27 / ui.scale);
  ui.ballR = Math.max(13, 6.5 / ui.scale);
  const fs = Math.min(ui.R * 0.74, Math.max(30, 11.5 / ui.scale)), nfs = Math.max(24, 10.5 / ui.scale);
  const br = Math.max(ui.R * 0.36, 7.5 / ui.scale), bo = ui.R * 0.76;
  for (const id of VB.IDS) {
    const n = nodes[id];
    n.disc.setAttribute('r', ui.R); n.shadow.setAttribute('r', ui.R); n.ring.setAttribute('r', ui.R + 12);
    n.label.setAttribute('font-size', fs.toFixed(1)); n.label.setAttribute('dy', (fs * 0.35).toFixed(1));
    n.name.setAttribute('font-size', nfs.toFixed(1)); n.name.setAttribute('y', (ui.R + nfs * 1.02).toFixed(1)); n.name.setAttribute('stroke-width', (nfs * 0.3).toFixed(1));
    n.zb.setAttribute('r', br.toFixed(1)); n.zb.setAttribute('cx', bo.toFixed(1)); n.zb.setAttribute('cy', (-bo).toFixed(1));
    n.zt.setAttribute('x', bo.toFixed(1)); n.zt.setAttribute('y', (-bo + br * 0.43).toFixed(1)); n.zt.setAttribute('font-size', (br * 1.25).toFixed(1));
  }
  const lfs = Math.max(26, 10 / ui.scale);
  courtText.them.setAttribute('font-size', lfs); courtText.them.setAttribute('y', V.y0 * U + lfs * 1.35);
  courtText.zone.setAttribute('font-size', lfs); courtText.zone.setAttribute('y', V.y1 * U - lfs * 0.55);
  courtText.bench.setAttribute('font-size', lfs); courtText.bench.setAttribute('x', VB.BENCH[0] * U + ui.R + 16); courtText.bench.setAttribute('y', VB.BENCH[1] * U + lfs * 0.35);
  drawRoutes.key = null;
  kick();
}

// Text on the court and on the pucks: redone when the language, the names or the lineup change.
function renderCourtText() {
  svg.setAttribute('aria-label', t('aria.court'));
  courtText.them.textContent = t('court.them');
  courtText.zone.textContent = t('court.serveZone');
  courtText.bench.textContent = cur.L.bench.length || ui.quiz.on ? t('court.bench') : '';
  for (const id of VB.IDS) {
    const n = nodes[id], on = cur.L.court.includes(id);
    n.label.textContent = code(id);
    n.name.textContent = store.names[id] || '';
    n.zt.textContent = on ? cur.L.zoneOf(id) : '';
    n.g.setAttribute('aria-label', t('role.' + id));
  }
}

function stageText(st) {
  const L = cur.L, N = nameOf, S = N('S'), names = {};
  for (const k in cur.slots) names[k] = N(cur.slots[k]);
  if (cur.scenario === 'start' && st === 'whistle') {
    if (L.weServe) return t('txt.serve.' + cur.mode);
    return cur.passers.length ? t('txt.recv.whistle', { passers: listOf(cur.passers.map(N)), S }) : t('txt.recv.whistle0', { S });
  }
  if (st === 'pass') return t(cur.scenario === 'free' ? 'txt.free.pass' : 'txt.recv.pass', { passer: N(cur.passer) });
  if (st === 'set') return t('txt.set', { S, hitter: N(cur.hitter), at: t('at.' + cur.lane) });
  if (st === 'attack') return t('txt.attack', { hitter: N(cur.hitter), at: t('at.' + cur.lane) });
  if (st === 'over') return L.mbServing ? t('txt.over.mb', { MB: N(L.backMB), BM: names.BM }) : t('txt.over', names);
  if (st === 'base') return t('txt.base');
  if (st === 'block') return t('txt.block.' + cur.side, names);
  if (st === 'dig') return t('txt.dig', { digger: N(cur.digger), S });
  if (st === 'free') return t('txt.free', { S });
  return '';
}
const stageTitle = st => t(cur.scenario === 'free' && st === 'pass' ? 'stage.freepass' : 'stage.' + st);
const firstSentence = s => { const i = s.indexOf('. '); return i < 0 ? s : s.slice(0, i + 1); };
const pairText = (kind, p) => t('v.' + kind + '.' + p.kind, { A: nameOf(p.A), B: nameOf(p.B), za: t('zone', { z: p.a }), zb: t('zone', { z: p.b }) });

// What the strip under the court says: the verdict at the whistle, the play after it.
function infoModel(res) {
  const q = ui.quiz, st = cur.stages[stageNow()].id;
  if (q.on && q.q) {
    const who = nameOf(q.q.id);
    const title = t('tab.quiz') + (q.total ? ' ' + q.right + '/' + q.total : '');
    const ask = t('quiz.q', { rot: rotName(q.q.step), phase: phaseName(q.q.weServe), name: who });
    if (!q.res) return { state: 'play', badge: '', title, text: ui.hint || ask + ' ' + t('quiz.how') };
    const d = metres(q.res.dist);
    if (!q.res.legal) return { state: 'fault', badge: t('badge.fault'), title, text: t('quiz.fault') + ' ' + firstSentence(pairText('fault', q.res.faults[0])) };
    return q.res.ok ? { state: 'clear', badge: t('badge.clear'), title, text: t('quiz.ok', { dist: d }) }
      : { state: 'level', badge: '', title, text: t('quiz.far', { dist: d }) };
  }
  const title = stageTitle(st);
  if (!res) return { state: 'play', badge: '', title, text: ui.hint || firstSentence(stageText(st)) };
  const dragging = ui.drag && ui.drag.moved;
  if (!res.applies) {
    const server = dragging && ui.drag.id === cur.L.byZone[1];
    return { state: 'free', badge: t('badge.free'), title, text: dragging ? t(server ? 'hint.dragServer' : 'hint.dragFree') : ui.hint || t('v.free') };
  }
  const faults = res.pairs.filter(p => p.state === 'fault'), levels = res.pairs.filter(p => p.state === 'level');
  const more = n => (n > 1 ? ' ' + t('v.more', { n: n - 1 }) : '');
  if (res.soft) {
    return faults.length
      ? { state: 'softoff', badge: t('badge.softoff'), title, text: t('v.soft.off', { A: nameOf(faults[0].A), B: nameOf(faults[0].B) }) }
      : { state: 'softok', badge: t('badge.softok'), title, text: ui.hint || t('v.soft.ok') };
  }
  if (faults.length) return { state: 'fault', badge: t('badge.fault'), title, text: pairText('fault', faults[0]) + more(faults.length) };
  if (levels.length) return { state: 'level', badge: t('badge.level'), title, text: pairText('level', levels[0]) + more(levels.length) };
  return { state: 'clear', badge: t('badge.clear'), title, text: dragging ? t('hint.drag') : ui.hint || t(cur.L.weServe ? 'v.clear.server' : 'v.clear', { n: res.pairs.length }) };
}
function updateInfo(res) {
  const m = infoModel(res), sig = m.state + '|' + m.badge + '|' + m.title + '|' + m.text;
  if (sig === lastInfoSig) return;
  lastInfoSig = sig;
  const box = $('verdict'), badge = $('badge');
  box.dataset.state = m.state;
  $('stageText').textContent = m.text;
  $('stageTitle').textContent = m.title;
  badge.textContent = m.badge;
  badge.dataset.state = m.state;
  badge.hidden = !m.badge;
}

function drawPairs(res, pos) {
  layers.lines.replaceChildren();
  if (!res || !res.applies) return;
  for (const p of res.pairs) {
    const far = (p.a === 4 && p.b === 2) || (p.a === 5 && p.b === 1);
    if (p.state === 'clear' && (far || !store.set.lines)) continue;
    const a = pos[p.A], b = pos[p.B];
    const at = { x1: a[0] * U, y1: a[1] * U, x2: b[0] * U, y2: b[1] * U };
    if (p.state === 'clear') el('line', Object.assign({ class: 'pair clear', 'stroke-width': 4, 'stroke-dasharray': '3 13' }, at), layers.lines);
    else {
      el('line', Object.assign({ class: 'pair-halo', 'stroke-width': 18 }, at), layers.lines);
      el('line', Object.assign({ class: 'pair ' + p.state, 'stroke-width': p.state === 'fault' ? 9 : 7 }, at), layers.lines);
    }
  }
}

// While a puck is dragged at the whistle: green where it is clear, stripes where it is level with a neighbour.
function drawRegion(pos) {
  layers.region.replaceChildren();
  const d = ui.drag;
  if (!d || !d.moved || ui.quiz.on || d.key !== 'w') return;
  const reg = VB.legalRegion(cur.L, pos, d.id, cur.mode);
  const box = r => ({ x: r.x0 * U, y: r.y0 * U, width: (r.x1 - r.x0) * U, height: (r.y1 - r.y0) * U });
  const path = r => `M${r.x0 * U} ${r.y0 * U}H${r.x1 * U}V${r.y1 * U}H${r.x0 * U}Z`;
  if (reg.free) { el('rect', Object.assign({ class: 'reg-clear', 'stroke-width': 4, rx: 8 }, box(reg.legal)), layers.region); return; }
  if (reg.legal) el('path', { d: path(reg.legal) + (reg.clear ? path(reg.clear) : ''), 'fill-rule': 'evenodd', fill: 'url(#hatch)', class: 'reg-level', 'stroke-width': 3, 'stroke-dasharray': '14 10' }, layers.region);
  if (reg.clear) el('rect', Object.assign({ class: 'reg-clear', 'stroke-width': 4 }, box(reg.clear)), layers.region);
}

// When the rally is paused on a stage, arrows show where everyone goes next.
function drawRoutes(tt) {
  const k = Math.round(tt);
  const show = !ui.drag && !ui.play && !ui.tween && !ui.morph && !ui.quiz.on && Math.abs(tt - k) < 0.02 && k < lastStage();
  const key = show ? ui.ver + ':' + k : '';
  if (key === drawRoutes.key) return;
  drawRoutes.key = key;
  layers.routes.replaceChildren();
  if (!show) return;
  const r = ui.R / U;
  for (const c of cur.L.court) {
    const a = cur.poses[k][c].p, b = cur.poses[k + 1][c].p, d = dist(a, b);
    if (d < 0.9) continue;
    const ux = (b[0] - a[0]) / d, uy = (b[1] - a[1]) / d;
    const line = { x1: (a[0] + ux * (r + 0.08)) * U, y1: (a[1] + uy * (r + 0.08)) * U, x2: (b[0] - ux * 0.3) * U, y2: (b[1] - uy * 0.3) * U, class: 'route', 'stroke-width': 5 };
    if (c === 'S') line['stroke-dasharray'] = '16 12';
    el('line', line, layers.routes);
    const hx = b[0] - ux * 0.06, hy = b[1] - uy * 0.06, l = 0.28, w = 0.13;
    el('polygon', { class: 'route-head', points: [[hx, hy], [hx - ux * l - uy * w, hy - uy * l + ux * w], [hx - ux * l + uy * w, hy - uy * l - ux * w]].map(p => (p[0] * U).toFixed(1) + ',' + (p[1] * U).toFixed(1)).join(' ') }, layers.routes);
  }
  const next = cur.poses[k + 1].S;
  if (next && next.key === 'target' && cur.poses[k].S.key !== 'target') {
    el('circle', { cx: next.p[0] * U, cy: next.p[1] * U, r: 26, class: 'target-ring', 'stroke-width': 5 }, layers.routes);
    el('circle', { cx: next.p[0] * U, cy: next.p[1] * U, r: 7, class: 'target-dot' }, layers.routes);
  }
}

function draw(now) {
  const L = cur.L, n = lastStage(), q = ui.quiz, tt = ui.t;
  const i = Math.min(n - 1, Math.max(0, Math.floor(tt))), u = ease(clamp01(tt - i));
  const mk = ui.morph ? ease(clamp01((now - ui.morph.start) / ui.morph.dur)) : 1;
  const whistle = atWhistle();
  const ids = cur.stages.map(s => s.id), iPass = ids.indexOf('pass'), iSet = ids.indexOf('set'), iAtk = ids.indexOf('attack');
  const asked = q.on && q.q ? q.q.id : null;
  const next = {};
  let res = null;

  for (const id of VB.IDS) {
    const node = nodes[id], on = L.court.includes(id);
    let p = on ? lerp(cur.poses[i][id].p, cur.poses[i + 1][id].p, u) : cur.bench[id] || null;
    if (id === asked) p = q.p || VB.BENCH;
    if (!p || (q.on && !q.res && id !== asked)) { node.g.setAttribute('display', 'none'); continue; }
    if (ui.morph && ui.morph.from[id]) p = lerp(ui.morph.from[id], p, mk);
    next[id] = p;
    node.g.removeAttribute('display');
    node.g.setAttribute('transform', `translate(${(p[0] * U).toFixed(1)} ${(p[1] * U).toFixed(1)})`);
    node.g.setAttribute('opacity', on ? 1 : 0.45);
    if (on && !L.isFront(id)) node.disc.setAttribute('stroke-dasharray', `${(ui.R * 0.3).toFixed(0)} ${(ui.R * 0.2).toFixed(0)}`);
    else node.disc.removeAttribute('stroke-dasharray');
    // zone number at the whistle, passer and hitter rings while they matter
    const zo = on && cur.scenario === 'start' && !q.on ? clamp01(1.5 - tt * 2.5) : 0;
    node.zb.setAttribute('opacity', zo); node.zt.setAttribute('opacity', zo);
    let ring = 0, thick = false;                     // thin ring: waits for the serve; thick ring: plays the ball next
    if (on && !q.on) {
      if (cur.passers.includes(id) && tt < 1.6) ring = clamp01(1.6 - tt) * 0.6;
      if (id === cur.passer && iPass >= 0 && Math.abs(tt - iPass) < 0.6) { ring = 1; thick = true; }
      if (id === cur.hitter && iSet >= 0 && tt > iSet - 0.6 && tt < iAtk + 0.4) { ring = 1; thick = true; }
    }
    node.ring.setAttribute('opacity', ring);
    node.ring.setAttribute('stroke-width', thick ? 9 : 4);
  }
  drawn = next;

  if (whistle && !q.on) {
    const pos = {};
    for (const c of L.court) pos[c] = next[c];
    res = VB.checkOverlap(L, pos, cur.mode);
  }
  // while a puck is dragged at the whistle, it and the players it is judged against turn see-through and show their feet
  const bad = new Set(), near = new Set();
  if (res && res.applies) {
    for (const p of res.pairs) if (p.state === 'fault' && !res.soft) { bad.add(p.A); bad.add(p.B); }
    if (ui.drag && ui.drag.moved) { const z = L.zoneOf(ui.drag.id); near.add(ui.drag.id); for (const p of res.pairs) if (p.a === z || p.b === z) { near.add(p.A); near.add(p.B); } }
  }
  for (const id of VB.IDS) {
    const node = nodes[id], judged = !!(res && res.applies && L.court.includes(id));
    const feet = judged && near.has(id) ? 0.95 : 0;
    node.footL.setAttribute('opacity', feet); node.footR.setAttribute('opacity', feet);
    node.disc.setAttribute('fill-opacity', near.has(id) ? 0.45 : 1);
    node.label.setAttribute('opacity', near.has(id) ? 0.55 : 1);
    node.g.classList.toggle('is-fault', bad.has(id) || (id === asked && !!q.res && !q.res.legal));
    node.g.classList.toggle('is-ok', id === asked && !!q.res && q.res.ok);
  }
  drawPairs(res, next);
  drawRegion(next);
  drawRoutes(tt);

  layers.ghost.replaceChildren();
  if (q.on && q.res && asked) {
    const g = q.res.target;
    el('circle', { cx: g[0] * U, cy: g[1] * U, r: ui.R + 8, class: 'ghost', 'stroke-width': 6, 'stroke-dasharray': '16 12' }, layers.ghost);
  }

  const b = lerp(cur.ball[i], cur.ball[i + 1], u), lift = cur.arcs[i] * 4 * u * (1 - u), hide = ui.morph || q.on ? 0 : 1;
  const s = ui.ballR / 10;
  ballShadow.setAttribute('cx', b[0] * U); ballShadow.setAttribute('cy', b[1] * U + 4);
  ballShadow.setAttribute('rx', ui.ballR * 0.85); ballShadow.setAttribute('ry', ui.ballR * 0.5);
  ballShadow.setAttribute('opacity', hide);
  ballG.setAttribute('transform', `translate(${(b[0] * U).toFixed(1)} ${(b[1] * U - lift * 60).toFixed(1)}) scale(${(s * (1 + lift * 0.5)).toFixed(3)})`);
  ballG.setAttribute('opacity', hide);

  updateInfo(res);
  syncStageText();
  const scrub = $('scrub');
  if (+scrub.value !== tt) scrub.value = tt;
}
