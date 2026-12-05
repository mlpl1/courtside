// The quiz from the keyboard: with the court focused, the arrow keys move the puck (Shift: small steps) and Enter checks
// the answer, or goes to the next question once it is checked. Positions are in metres: the net at y = 0, the left
// sideline at x = 0, as the court is drawn.
import VB from '../../core.js';
import type { Pt } from '../../core.js';
import { ui, setUi } from '../uiState.ts';
import { cur, kick } from '../engine.ts';
import { quizCheck, quizNext } from '../actions.ts';

const STEP = 0.5, // the quiz accepts an answer within 1 m, so two presses cover it
  FINE = 0.1,
  START: Pt = [4.5, 4.5]; // the first arrow puts the puck in the middle of our half
const r2 = (v: number): number => Math.round(v * 100) / 100; // steps of 0.1 m would otherwise drift
const MOVES: Record<string, Pt> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };

export function quizKey(e: KeyboardEvent): void {
  const q = ui.quiz;
  if (!q.on || !q.q) return;
  if (e.key === 'Enter') {
    e.preventDefault();
    if (q.res) quizNext();
    else if (q.p) quizCheck();
    return;
  }
  const dir = MOVES[e.key];
  if (!dir || q.res) return;
  e.preventDefault();
  const d = e.shiftKey ? FINE : STEP;
  const at: Pt = q.p ? [r2(q.p[0] + dir[0] * d), r2(q.p[1] + dir[1] * d)] : START;
  const id = q.q.id;
  setUi(u => {
    u.quiz.p = VB.clampWhistle(cur.L, id, at);
  });
  kick();
}
