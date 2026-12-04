// The timeline: play, step, scrub, and gliding from one rally script to the next. It runs outside Solid's reactivity
// (60 updates a second) and exposes a few signals that change rarely: the script version, the stage, playing, the verdict.
import { createSignal, snapshot } from 'solid-js';
import VB from '../core.js';
import type { Id, Pt, Script, ScriptView } from '../core.js';
import type { Timeline, CourtRefs, Info } from './types.ts';
import { store, save } from './state.ts';
import { ui } from './uiState.ts';
import { draw, routes } from './court/draw.ts';
import { applyScale } from './court/geometry.ts';

export const reduceMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const SEG = reduceMotion ? 1 : 1000, HOLD = reduceMotion ? 800 : 320;

export const tl: Timeline = {
  t: 0,                                 // position on the timeline: stage index, fractional while moving
  play: null, tween: null, morph: null, drag: null, raf: 0,
  hint: null, hintUntil: 0,             // a short note shown in place of the stage text
  ver: 0,                               // bumped whenever the script is rebuilt
  scale: 0.35, R: 55, hitR: 80, ballR: 13
};
export const court: { refs: CourtRefs | null; wrap: HTMLElement | null; scrub: HTMLInputElement | null } = { refs: null, wrap: null, scrub: null };   // DOM the engine writes to, registered by the components
export let cur: Script;                  // the rally script on screen (built before the first render)
export let drawn: Partial<Record<Id, Pt>> = {};                  // where each visible puck is right now, in metres
export const setDrawn = (d: Partial<Record<Id, Pt>>): void => { drawn = d; };

const [version, setVersion] = createSignal(0);
const [stage, setStage] = createSignal(0);
const [playing, setPlayingSignal] = createSignal(false);
const sameInfo = (a: Info, b: Info): boolean => a.state === b.state && a.badge === b.badge && a.title === b.title && a.text === b.text;
const [info, setInfoSignal] = createSignal<Info>({ state: 'play', badge: '', title: '', text: '' }, { equals: sameInfo });
export { version, stage, playing, info };
export const setInfo = (m: Info): void => { setInfoSignal(m); };
export const script = (): Script => { version(); return cur; };                  // the script, for components (tracks rebuilds)

export function view(): ScriptView {
  const q = ui.quiz;
  if (q.on && q.q) return { step: q.q.step, weServe: q.q.weServe, scenario: 'start' };
  const m = store.match, v = store.view;
  return { step: m.step, weServe: m.weServe, scenario: v.scenario, side: v.side, setTo: v.setTo, passer: v.passer };
}
export function rebuild() { cur = VB.buildScript(snapshot(store), view()); tl.ver++; setVersion(tl.ver); }
export const lastStage = () => cur.stages.length - 1;
export const stageNow = () => Math.max(0, Math.min(lastStage(), Math.round(tl.t)));
export const atWhistle = () => cur.checkStage === 0 && tl.t < 0.02;

function tick(now: number): void {
  tl.raf = 0;
  let active = false;
  if (tl.morph) { if (now - tl.morph.start >= tl.morph.dur) tl.morph = null; else active = true; }
  if (tl.play) {
    const tau = now - tl.play.start, idx = Math.floor(tau / (SEG + HOLD));
    if (idx >= lastStage()) { tl.t = lastStage(); setPlaying(false); }
    else { tl.t = idx + Math.min(1, (tau - idx * (SEG + HOLD)) / SEG); active = true; }
  } else if (tl.tween) {
    const k = (now - tl.tween.start) / tl.tween.dur;
    if (k >= 1) { tl.t = tl.tween.to; tl.tween = null; }
    else { tl.t = tl.tween.from + (tl.tween.to - tl.tween.from) * k; active = true; }
  }
  if (tl.hint && now >= tl.hintUntil) tl.hint = null;
  if (court.refs) draw(now);
  setStage(stageNow());
  if (active) kick();
}
export function kick() { if (!tl.raf) tl.raf = requestAnimationFrame(tick); }

export function setPlaying(on: boolean): void {
  if (on && ui.quiz.on) return;                    // the quiz shows one frozen moment
  if (on) {
    tl.tween = null;
    if (tl.t >= lastStage() - 0.001) tl.t = 0;
    const i = Math.floor(tl.t);
    tl.play = { start: performance.now() - i * (SEG + HOLD) - (tl.t - i) * SEG };
  } else tl.play = null;
  setPlayingSignal(on);
  kick();
}
export function goStage(i: number): void {
  if (ui.quiz.on) return;
  setPlaying(false);
  const to = Math.max(0, Math.min(lastStage(), i));
  if (Math.abs(to - tl.t) < 0.001) { kick(); return; }
  tl.tween = { from: tl.t, to, start: performance.now(), dur: reduceMotion ? 1 : Math.max(380, Math.abs(to - tl.t) * 850) };
  kick();
}
export const stepNext = () => goStage(Math.floor(tl.t + 0.001) + 1);
export const stepPrev = () => goStage(Math.ceil(tl.t - 0.001) - 1);
export function scrubTo(v: number): void {
  if (ui.quiz.on) return;
  setPlaying(false);
  tl.tween = null; tl.morph = null; tl.t = v;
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

// A different rally (rotation, serve, scenario): pucks glide from where they are to its first stage.
export function changeScript(glide?: boolean): void {
  setPlaying(false);
  tl.tween = null; tl.drag = null; tl.hint = null;
  const from = copyDrawn();
  tl.t = 0;
  rebuild();
  tl.morph = glide !== false && !reduceMotion ? { from, start: performance.now(), dur: 700 } : null;
  save();
  kick();
}
// Same rally, new details (a lane, who gets the set, a setting): keep the place on the timeline.
export function refreshScript(): void {
  const from = copyDrawn();
  setPlaying(false);
  tl.tween = null;
  rebuild();
  tl.t = Math.min(Math.round(tl.t), lastStage());
  tl.morph = reduceMotion ? null : { from, start: performance.now(), dur: 450 };
  save();
  kick();
}
// A new rally that starts frozen at the whistle (quiz questions).
export function resetTimeline() {
  setPlaying(false);
  tl.tween = null; tl.morph = null; tl.t = 0;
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
