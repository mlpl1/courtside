/* Timeline: play, step, scrub, and gliding from one script to the next. */
const SEG = reduceMotion ? 1 : 1000, HOLD = reduceMotion ? 800 : 320;

function tick(now) {
  ui.raf = 0;
  let active = false;
  if (ui.morph) { if (now - ui.morph.start >= ui.morph.dur) ui.morph = null; else active = true; }
  if (ui.play) {
    const tau = now - ui.play.start, idx = Math.floor(tau / (SEG + HOLD));
    if (idx >= lastStage()) { ui.t = lastStage(); setPlaying(false); }
    else { ui.t = idx + Math.min(1, (tau - idx * (SEG + HOLD)) / SEG); active = true; }
  } else if (ui.tween) {
    const k = (now - ui.tween.start) / ui.tween.dur;
    if (k >= 1) { ui.t = ui.tween.to; ui.tween = null; }
    else { ui.t = ui.tween.from + (ui.tween.to - ui.tween.from) * k; active = true; }
  }
  if (ui.hint && now >= ui.hintUntil) ui.hint = null;
  draw(now);
  if (active) kick();
}
function kick() { if (!ui.raf) ui.raf = requestAnimationFrame(tick); }

function setPlaying(on) {
  if (on && ui.quiz.on) return;                    // the quiz shows one frozen moment
  if (on) {
    ui.tween = null;
    if (ui.t >= lastStage() - 0.001) ui.t = 0;
    const i = Math.floor(ui.t);
    ui.play = { start: performance.now() - i * (SEG + HOLD) - (ui.t - i) * SEG };
  } else ui.play = null;
  $('playIcon').innerHTML = on ? '<path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/>' : '<path d="M8 5l12 7-12 7z"/>';
  $('btnPlay').setAttribute('aria-label', t(on ? 'aria.pause' : 'aria.play'));
  kick();
}
function goStage(i) {
  if (ui.quiz.on) return;
  setPlaying(false);
  const to = Math.max(0, Math.min(lastStage(), i));
  if (Math.abs(to - ui.t) < 0.001) { kick(); return; }
  ui.tween = { from: ui.t, to, start: performance.now(), dur: reduceMotion ? 1 : Math.max(380, Math.abs(to - ui.t) * 850) };
  kick();
}
function showHint(text, ms) {
  ui.hint = text;
  ui.hintUntil = performance.now() + (ms || 2400);
  lastInfoSig = '';
  kick();
  setTimeout(kick, (ms || 2400) + 60);
}

// A different rally (rotation, serve, scenario): pucks glide from where they are to its first stage.
function changeScript(glide) {
  setPlaying(false);
  ui.tween = null; ui.drag = null; ui.hint = null;
  const from = {};
  for (const id in drawn) from[id] = drawn[id].slice();
  ui.t = 0;
  rebuild();
  ui.morph = glide !== false && !reduceMotion ? { from, start: performance.now(), dur: 700 } : null;
  lastInfoSig = '';
  renderAll();
  save();
}
// Same rally, new details (a lane, who gets the set, a setting): keep the place on the timeline.
function refreshScript() {
  const from = {};
  for (const id in drawn) from[id] = drawn[id].slice();
  setPlaying(false);
  ui.tween = null;
  rebuild();
  ui.t = Math.min(Math.round(ui.t), lastStage());
  ui.morph = reduceMotion ? null : { from, start: performance.now(), dur: 450 };
  lastInfoSig = '';
  renderAll();
  save();
}
