// The timeline: play, step, scrub, and gliding from one rally script to the next. It runs outside Solid's reactivity
// (60 updates a second) and exposes a few signals that change rarely: the script version, the stage, playing, the verdict.
import { createSignal, snapshot } from 'solid-js';
import VB from '../core.js';
import type { Id, Pt, Script, ScriptView } from '../core.js';
import type { Timeline, CourtRefs, Info } from './types.ts';
import { store, save } from './state.ts';
import { ui, frozen, isCallsQuestion } from './uiState.ts';
import { draw, routes } from './court/draw.ts';
import { applyScale, clamp01, easeOut, U } from './court/geometry.ts';

// Reduced motion: steps land at once and hold longer, rally changes jump. Followed live, as the setting can change.
const motionQuery = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
export let reduceMotion = !!motionQuery?.matches;
const seg = () => (reduceMotion ? 1 : 1000),
  hold = () => (reduceMotion ? 800 : 320);
motionQuery?.addEventListener('change', e => {
  const wasPlaying = !!tl.play;
  reduceMotion = e.matches;
  if (tl.tween) tl.t = tl.tween.to; // a step under way lands, rather than stopping between two stages
  tl.tween = null;
  tl.morph = null;
  tl.settle = null;
  if (wasPlaying) setPlaying(true); // carries on from the same moment with the new timing
  kick();
});

// A touched puck rides above the finger (it would hide under it), rising over LIFT_MS from the touch, also while
// the finger is still; let go without moving, it drops back over SETTLE_MS.
export const LIFT_MS = 150,
  SETTLE_MS = 150,
  LIFT_PX = 46;
export function liftNow(now: number): number {
  const d = tl.drag;
  if (!d?.touch || d.tap) return 0;
  const k = reduceMotion ? 1 : easeOut(clamp01((now - d.t0) / LIFT_MS));
  return (k * LIFT_PX) / tl.scale / U;
}
export function settleNow(now: number): number {
  const s = tl.settle;
  if (!s || reduceMotion) return 0;
  return s.lift * (1 - easeOut(clamp01((now - s.start) / SETTLE_MS)));
}

export const tl: Timeline = {
  t: 0, // position on the timeline: stage index, fractional while moving
  play: null,
  tween: null,
  morph: null,
  drag: null,
  settle: null,
  raf: 0,
  hint: null,
  hintUntil: 0, // a short note shown in place of the stage text
  ver: 0, // bumped whenever the script is rebuilt
  scale: 0.35,
  R: 55,
  hitR: 80,
  ballR: 13
};
export const court: { refs: CourtRefs | null; wrap: HTMLElement | null; scrub: HTMLInputElement | null } = { refs: null, wrap: null, scrub: null }; // DOM the engine writes to, registered by the components
export let cur: Script; // the rally script on screen (built before the first render)
export let drawn: Partial<Record<Id, Pt>> = {}; // where each visible puck is right now, in metres
export const setDrawn = (d: Partial<Record<Id, Pt>>): void => {
  drawn = d;
};

const [version, setVersion] = createSignal(0);
const [stage, setStage] = createSignal(0);
const [playing, setPlayingSignal] = createSignal(false);
const sameInfo = (a: Info, b: Info): boolean => a.state === b.state && a.badge === b.badge && a.title === b.title && a.text === b.text;
const [info, setInfoSignal] = createSignal<Info>({ state: 'play', badge: '', title: '', text: '' }, { equals: sameInfo });
export { version, stage, playing, info };
export const setInfo = (m: Info): void => {
  setInfoSignal(m);
};
export const script = (): Script => {
  version();
  return cur;
}; // the script, for components (tracks rebuilds)

export function view(): ScriptView {
  const q = ui.quiz;
  if (q.on && q.q) {
    const asked = q.q;
    // a calls question is frozen at the block stage of their attack; a whistle question at the whistle
    if (isCallsQuestion(asked)) return { step: asked.step, weServe: asked.weServe, scenario: 'attack', side: asked.side, call: asked.call };
    return { step: asked.step, weServe: asked.weServe, scenario: 'start' };
  }
  const m = store.match,
    v = store.view;
  return { step: m.step, weServe: m.weServe, scenario: v.scenario, side: v.side, setTo: v.setTo, passer: v.passer, call: v.call };
}
export function rebuild() {
  cur = VB.buildScript(snapshot(store), view());
  tl.ver++;
  setVersion(tl.ver);
}
export const lastStage = () => cur.stages.length - 1;
export const stageNow = () => Math.max(0, Math.min(lastStage(), Math.round(tl.t)));
export const atWhistle = () => cur.checkStage === 0 && tl.t < 0.02;

function tick(now: number): void {
  tl.raf = 0;
  let active = false;
  if (tl.morph) {
    if (now - tl.morph.start >= tl.morph.dur) tl.morph = null;
    else active = true;
  }
  if (tl.settle) {
    if (now - tl.settle.start >= SETTLE_MS) tl.settle = null;
    else active = true;
  }
  if (tl.drag && !tl.drag.moved && now - tl.drag.t0 < LIFT_MS + 40) active = true; // the lift goes on under a still finger
  if (tl.play) {
    const tau = now - tl.play.start,
      idx = Math.floor(tau / (seg() + hold()));
    if (idx >= lastStage()) {
      tl.t = lastStage();
      setPlaying(false);
    } else {
      tl.t = idx + Math.min(1, (tau - idx * (seg() + hold())) / seg());
      active = true;
    }
  } else if (tl.tween) {
    const k = (now - tl.tween.start) / tl.tween.dur;
    if (k >= 1) {
      tl.t = tl.tween.to;
      tl.tween = null;
    } else {
      tl.t = tl.tween.from + (tl.tween.to - tl.tween.from) * k;
      active = true;
    }
  }
  if (tl.hint && now >= tl.hintUntil) tl.hint = null;
  if (court.refs) draw(now);
  setStage(stageNow());
  if (active) kick();
}
export function kick() {
  if (!tl.raf) tl.raf = requestAnimationFrame(tick);
}

export function setPlaying(on: boolean): void {
  if (on && frozen()) return; // the quiz shows one frozen moment
  if (on) {
    tl.tween = null;
    if (tl.t >= lastStage() - 0.001) tl.t = 0;
    const i = Math.floor(tl.t);
    tl.play = { start: performance.now() - i * (seg() + hold()) - (tl.t - i) * seg() };
  } else tl.play = null;
  setPlayingSignal(on);
  kick();
}
export function goStage(i: number): void {
  if (frozen()) return;
  setPlaying(false);
  const to = Math.max(0, Math.min(lastStage(), i));
  if (Math.abs(to - tl.t) < 0.001) {
    kick();
    return;
  }
  tl.tween = { from: tl.t, to, start: performance.now(), dur: reduceMotion ? 1 : Math.max(380, Math.abs(to - tl.t) * 850) };
  kick();
}
// During a glide a step counts from where the glide is going, so two quick presses go two stages.
export const stepNext = () => goStage((tl.tween ? tl.tween.to : Math.floor(tl.t + 0.001)) + 1);
export const stepPrev = () => goStage((tl.tween ? tl.tween.to : Math.ceil(tl.t - 0.001)) - 1);
export function scrubTo(v: number): void {
  if (frozen()) return;
  setPlaying(false);
  tl.tween = null;
  tl.morph = null;
  tl.t = v;
  kick();
}
export function showHint(text: string, ms?: number): void {
  tl.hint = text;
  tl.hintUntil = performance.now() + (ms || 2400);
  kick();
  setTimeout(kick, (ms || 2400) + 60);
}

const copyDrawn = (): Partial<Record<Id, Pt>> => {
  const from: Partial<Record<Id, Pt>> = {};
  for (const id of Object.keys(drawn) as Id[]) from[id] = (drawn[id] as Pt).slice() as Pt;
  return from;
};

const moving = (): boolean => !!(tl.play || tl.tween || tl.morph);
// A glide that starts while the pucks are moving carries on from their speed (ease-out, shorter) instead of
// starting again from rest.
const glideFrom = (from: Partial<Record<Id, Pt>>, dur: number, short: number, interrupted: boolean): Timeline['morph'] =>
  reduceMotion ? null : { from, start: performance.now(), dur: interrupted ? short : dur, out: interrupted };

// A different rally (rotation, serve, scenario): pucks glide from where they are to its first stage.
export function changeScript(glide?: boolean): void {
  const interrupted = moving();
  setPlaying(false);
  tl.tween = null;
  tl.drag = null;
  tl.hint = null;
  const from = copyDrawn();
  tl.t = 0;
  rebuild();
  tl.morph = glide !== false ? glideFrom(from, 700, 450, interrupted) : null;
  save();
  kick();
}
// Same rally, new details (a lane, who gets the set, a setting): keep the place on the timeline.
export function refreshScript(): void {
  const from = copyDrawn(),
    interrupted = moving();
  setPlaying(false);
  tl.tween = null;
  rebuild();
  tl.t = Math.min(Math.round(tl.t), lastStage());
  tl.morph = glideFrom(from, 450, 300, interrupted);
  save();
  kick();
}
// A new rally that starts frozen: at the whistle (stage 0), or at the block of their attack for calls questions (stage 1).
export function resetTimeline(at = 0) {
  setPlaying(false);
  tl.tween = null;
  tl.morph = null;
  tl.t = at;
  rebuild();
  kick();
}

export function resize() {
  if (!court.refs || !court.wrap) return;
  const s = applyScale(court.refs, court.wrap);
  if (!s) return;
  Object.assign(tl, s);
  routes.key = null;
  kick();
}
