// Keyboard shortcuts: ←/→ stage, ↑/↓ rotation, space play, W/L a rally won or lost, U undo, Esc closes a sheet.
import { store } from './state.ts';
import { ui } from './uiState.ts';
import { playing, setPlaying, stepNext, stepPrev } from './engine.ts';
import { closeSheet, recordRally, undoRally, setStep } from './actions.ts';

export function wireKeyboard(): void {
  document.addEventListener('keydown', e => {
    const f = e.target as HTMLElement | null,
      tag = f?.tagName;
    if ((tag === 'INPUT' && (f as HTMLInputElement).type !== 'range') || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === 'escape') {
      closeSheet();
      return;
    }
    if (ui.quiz.on) return;
    if (k === 'arrowright') {
      e.preventDefault();
      stepNext();
    } else if (k === 'arrowleft') {
      e.preventDefault();
      stepPrev();
    } else if (k === 'arrowdown') {
      e.preventDefault();
      setStep(store.match.step + 1);
    } else if (k === 'arrowup') {
      e.preventDefault();
      setStep(store.match.step + 5);
    } else if (k === ' ' && tag !== 'BUTTON') {
      e.preventDefault();
      setPlaying(!playing());
    } else if (k === 'w') recordRally(true);
    else if (k === 'l') recordRally(false);
    else if (k === 'u') undoRally();
  });
}
