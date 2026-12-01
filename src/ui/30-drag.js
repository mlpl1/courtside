/* Dragging pucks. One handler on the court picks the nearest puck, so the touch target is larger than the disc. */
function courtPoint(e) {
  const m = svg.getScreenCTM();
  if (!m) return null;
  const pt = svg.createSVGPoint();
  pt.x = e.clientX; pt.y = e.clientY;
  const p = pt.matrixTransform(m.inverse());
  return [p.x / U, p.y / U];
}
function nearestPuck(p, ids) {
  let best = null, bd = ui.hitR / U;
  for (const id of ids) {
    if (!drawn[id]) continue;
    const d = dist(drawn[id], p);
    if (d < bd) { bd = d; best = id; }
  }
  return best;
}

function dragStart(e) {
  if (ui.drag || (e.pointerType === 'mouse' && e.button !== 0)) return;
  const p = courtPoint(e);
  if (!p) return;
  const q = ui.quiz;
  if (q.on) {
    if (!q.q || q.res) return;
    const hit = nearestPuck(p, [q.q.id]);
    ui.drag = { id: q.q.id, key: 'quiz', i: 0, pid: e.pointerId, off: hit ? [drawn[hit][0] - p[0], drawn[hit][1] - p[1]] : [0, 0], touch: e.pointerType === 'touch', moved: false, sx: e.clientX, sy: e.clientY, t0: 0, tap: !hit };
  } else {
    const id = nearestPuck(p, cur.L.court);
    if (!id) return;
    setPlaying(false);
    ui.tween = null; ui.morph = null;
    const i = stageNow();
    ui.t = i;                                       // a drag always edits a whole stage, never a moment in between
    const pose = cur.poses[i][id];
    if (!pose.key) { showHint(t('hint.locked', { name: nameOf(id) })); return; }
    const at = pose.p;
    ui.drag = { id, key: pose.key, i, pid: e.pointerId, off: [at[0] - p[0], at[1] - p[1]], touch: e.pointerType === 'touch', moved: false, sx: e.clientX, sy: e.clientY, t0: 0, tap: false };
  }
  try { svg.setPointerCapture(e.pointerId); } catch (err) { /* capture is a convenience */ }
  e.preventDefault();
  kick();
}

function dragTo(p, now) {
  const d = ui.drag;
  // Under a finger the puck would be hidden, so it rides a little above the touch point.
  const lift = d.touch && !d.tap ? Math.min(1, (now - d.t0) / 140) * (46 / ui.scale / U) : 0;
  const at = [p[0] + d.off[0], p[1] + d.off[1] - lift];
  if (d.key === 'quiz') ui.quiz.p = VB.clampWhistle(cur.L, d.id, at);
  else if (d.key === 'w') VB.setWhistle(store, cur.L, d.id, at);
  else VB.setAnchor(store, d.key, at);
  if (d.key !== 'quiz') rebuild();
  kick();
}

function dragMove(e) {
  const d = ui.drag;
  if (!d || e.pointerId !== d.pid) return;
  if (!d.moved) {
    if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 5) return;
    d.moved = true; d.t0 = performance.now();
    layers.pucks.appendChild(nodes[d.id].g);        // the dragged puck goes on top
  }
  const p = courtPoint(e);
  if (p) dragTo(p, performance.now());
  e.preventDefault();
}

function dragEnd(e) {
  const d = ui.drag;
  if (!d || (e && e.pointerId !== d.pid)) return;
  ui.drag = null;
  try { svg.releasePointerCapture(d.pid); } catch (err) { /* already released */ }
  if (d.key === 'quiz') {
    if (!d.moved && d.tap && e && e.type === 'pointerup') { const p = courtPoint(e); if (p) ui.quiz.p = VB.clampWhistle(cur.L, d.id, p); }
    renderSheet();
  } else if (d.moved) {
    save();
    showHint(d.key === 'w' ? t('hint.savedW', { rot: rotName(cur.L.step), phase: phaseName(cur.L.weServe) }) : t('hint.savedP'), 2200);
    renderSheet();
  }
  lastInfoSig = '';
  kick();
}

function wireDrag() {
  svg.addEventListener('pointerdown', dragStart);
  svg.addEventListener('pointermove', dragMove);
  svg.addEventListener('pointerup', dragEnd);
  svg.addEventListener('pointercancel', dragEnd);
  svg.addEventListener('lostpointercapture', dragEnd);
  addEventListener('blur', () => dragEnd(null));
}
