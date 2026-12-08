// State that is not saved: which sheet is open, the quiz, the new-set form, the import box, armed confirmations,
// a setup found in the address waiting for a decision. Changed only through setUi(), applied at once like mutate().
import { createStore, createSignal, flush } from 'solid-js';
import type { QuizQuestion } from '../core.js';
import type { UiState } from './types.ts';

const [ui, setUiStore] = createStore<UiState>({
  sheet: null,
  quiz: { on: false, who: 'any', kinds: 'both', q: null, p: null, res: null, right: 0, total: 0 },
  newSet: { step: 0, weServe: true, target: 25 },
  imp: { text: '', res: null, done: false },
  armed: null,
  pending: null,
  hashSeen: null
});
export { ui };
// the quiz is on: the board shows one frozen moment and nothing on it can be played or changed
export const frozen = (): boolean => ui.quiz.on;
// a question about a block call or a plan's choice of call (not the whistle): frozen at their attack's block, ball shown
export const isCallsQuestion = (q: QuizQuestion | null | undefined): boolean => q?.kind === 'call' || q?.kind === 'plan';
export function setUi(fn: (draft: UiState) => void): void {
  flush(() =>
    setUiStore(d => {
      fn(d);
    })
  );
}

// two-column layout: must match @custom-variant wide in styles.css (the breakpoints browser check compares them)
const wideQuery = typeof matchMedia === 'function' ? matchMedia('(min-width: 900px), (min-width: 700px) and (max-height: 600px)') : null;
const [wide, setWide] = createSignal(!!wideQuery?.matches);
if (wideQuery) wideQuery.addEventListener('change', e => flush(() => setWide(e.matches)));
export const isWide = wide;
