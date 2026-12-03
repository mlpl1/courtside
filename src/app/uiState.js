// State that is not saved: which sheet is open, the quiz, the new-set form, the import box, armed confirmations,
// a setup found in the address waiting for a decision. Changed only through setUi(), applied at once like mutate().
import { createStore, createSignal, flush } from 'solid-js';

const [ui, setUiStore] = createStore({
  sheet: null,                                   // 'rally' | 'score' | 'team' | 'quiz' | 'rules' | null
  quiz: { on: false, who: 'any', q: null, p: null, res: null, right: 0, total: 0 },
  newSet: { step: 0, weServe: true, target: 25 },
  imp: { text: '', res: null, done: false },
  armed: null,
  pending: null,
  hashSeen: null
});
export { ui };
export function setUi(fn) { flush(() => setUiStore(d => { fn(d); })); }

// two-column layout, as in styles.css
const wideQuery = typeof matchMedia === 'function' ? matchMedia('(min-width: 900px), (min-width: 700px) and (max-height: 600px)') : null;
const [wide, setWide] = createSignal(!!(wideQuery && wideQuery.matches));
if (wideQuery) wideQuery.addEventListener('change', e => flush(() => setWide(e.matches)));
export const isWide = wide;
