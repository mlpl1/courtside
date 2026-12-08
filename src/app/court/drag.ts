// Dragging pucks. One handler on the court picks the nearest puck, so the touch target is larger than the disc.
import VB from '../../core.js';
import type { Id, Pt } from '../../core.js';
import { store, mutate } from '../state.ts';
import { editSetup } from '../edit.ts';
import { ui, setUi } from '../uiState.ts';
import { tl, court, cur, drawn, rebuild, kick, setPlaying, showHint, stageNow, liftNow } from '../engine.ts';
import { t, nameOf, rotName, phaseName, callNameOf } from '../text.ts';
import { U, dist } from './geometry.ts';

// What a finished drag saved: one formation, the call on screen (a team call, so for every plan), or a team spot.
function savedHint(key: string, toCall: boolean): string {
  if (key === 'w') return t('verdict.hint.savedW', { rot: rotName(cur.L.step), phase: phaseName(cur.L.weServe) });
  if (!toCall) return t('verdict.hint.savedP');
  return t('verdict.hint.savedCall', { call: callNameOf(cur.call) });
}

export function wireDrag(svg: SVGSVGElement): () => void {
  function courtPoint(e: { clientX: number; clientY: number }): Pt | null {
    const m = svg.getScreenCTM();
    if (!m) return null;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const p = pt.matrixTransform(m.inverse());
    return [p.x / U, p.y / U];
  }
  function nearestPuck(p: Pt, ids: Id[]): Id | null {
    let best: Id | null = null,
      bd = tl.hitR / U;
    for (const id of ids) {
      const at = drawn[id];
      if (!at) continue;
      const d = dist(at, p);
      if (d < bd) {
        bd = d;
        best = id;
      }
    }
    return best;
  }

  function dragStart(e: PointerEvent): void {
    if (tl.drag || (e.pointerType === 'mouse' && e.button !== 0)) return;
    tl.settle = null;
    const p = courtPoint(e);
    if (!p) return;
    const q = ui.quiz;
    if (q.on) {
      if (!q.q || q.res) return;
      const hit = nearestPuck(p, [q.q.id]);
      tl.drag = {
        id: q.q.id,
        key: 'quiz',
        i: 0,
        pid: e.pointerId,
        off: hit ? [drawn[hit]![0] - p[0], drawn[hit]![1] - p[1]] : [0, 0],
        touch: e.pointerType === 'touch',
        moved: false,
        sx: e.clientX,
        sy: e.clientY,
        t0: performance.now(), // the lift is timed from the touch
        tap: !hit
      };
    } else {
      const id = nearestPuck(p, cur.L.court);
      if (!id) return;
      if (store.player) {
        showHint(t('verdict.hint.player'));
        return;
      }
      setPlaying(false);
      tl.tween = null;
      tl.morph = null;
      const i = stageNow();
      tl.t = i; // a drag always edits a whole stage, never a moment in between
      const pose = cur.poses[i][id]!;
      if (!pose.key) {
        showHint(t('verdict.hint.locked', { name: nameOf(id) }));
        return;
      }
      const at = pose.p;
      tl.drag = {
        id,
        key: pose.key,
        i,
        pid: e.pointerId,
        off: [at[0] - p[0], at[1] - p[1]],
        touch: e.pointerType === 'touch',
        moved: false,
        sx: e.clientX,
        sy: e.clientY,
        t0: performance.now(), // the lift is timed from the touch
        tap: false
      };
    }
    try {
      svg.setPointerCapture(e.pointerId);
    } catch {
      /* capture is a convenience */
    }
    e.preventDefault();
    kick();
  }

  function dragTo(p: Pt, now: number): void {
    const d = tl.drag!;
    // Under a finger the puck would be hidden, so it rides a little above the touch point. Until the first move the
    // lift is only drawn (draw.ts); from then on it is part of where the puck is put.
    const at: Pt = [p[0] + d.off[0], p[1] + d.off[1] - liftNow(now)];
    if (d.key === 'quiz') {
      const L = cur.L;
      setUi(u => {
        u.quiz.p = VB.clampQuiz(L, ui.quiz.q!, at);
      });
    } else if (d.key === 'w') {
      const L = cur.L;
      mutate(s => {
        VB.setWhistle(s, L, d.id, at);
      });
    } else
      mutate(s => {
        VB.setAnchor(s, d.key, at);
      });
    if (d.key !== 'quiz') rebuild();
    kick();
  }

  function dragMove(e: PointerEvent): void {
    const d = tl.drag;
    if (!d || e.pointerId !== d.pid) return;
    if (!d.moved) {
      if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 5) return;
      d.moved = true;
      court.refs!.layers.pucks.appendChild(court.refs!.nodes[d.id].g); // the dragged puck goes on top
    }
    const p = courtPoint(e);
    if (p) dragTo(p, performance.now());
    e.preventDefault();
  }

  function dragEnd(e: PointerEvent | null): void {
    const d = tl.drag;
    if (!d || (e && e.pointerId !== d.pid)) return;
    const now = performance.now(),
      lifted = d.moved ? 0 : liftNow(now); // touched and let go without moving: it drops back to where it was
    tl.drag = null;
    if (lifted) tl.settle = { id: d.id, lift: lifted, start: now };
    try {
      svg.releasePointerCapture(d.pid);
    } catch {
      /* already released */
    }
    if (d.key === 'quiz') {
      if (!d.moved && d.tap && e && e.type === 'pointerup') {
        const p = courtPoint(e);
        if (p) {
          const L = cur.L;
          setUi(u => {
            u.quiz.p = VB.clampQuiz(L, ui.quiz.q!, p);
          });
        }
      }
    } else if (d.moved) {
      const toCall = VB.isCallKey(d.key);
      editSetup(() => {}, 'quiet', toCall ? 'call' : undefined);
      showHint(savedHint(d.key, toCall), 2200);
    }
    kick();
  }

  const blur = () => dragEnd(null);
  svg.addEventListener('pointerdown', dragStart);
  svg.addEventListener('pointermove', dragMove);
  svg.addEventListener('pointerup', dragEnd);
  svg.addEventListener('pointercancel', dragEnd);
  svg.addEventListener('lostpointercapture', dragEnd);
  addEventListener('blur', blur);
  return () => {
    svg.removeEventListener('pointerdown', dragStart);
    svg.removeEventListener('pointermove', dragMove);
    svg.removeEventListener('pointerup', dragEnd);
    svg.removeEventListener('pointercancel', dragEnd);
    svg.removeEventListener('lostpointercapture', dragEnd);
    removeEventListener('blur', blur);
  };
}
