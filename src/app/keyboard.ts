// Keyboard shortcuts: ←/→ stage, ↑/↓ rotation (on the scrubber: stage too), space play, W/L a rally won or lost, U undo,
// Esc closes a sheet (also from a text field).
import { store } from './state.ts';
import { frozen } from './uiState.ts';
import { playing, setPlaying, stepNext, stepPrev } from './engine.ts';
import { closeSheet, recordRally, undoRally, setStep } from './actions.ts';

export function wireKeyboard(): void {
  document.addEventListener('keydown', e => {
    const f = e.target as HTMLElement | null,
      tag = f?.tagName,
      slider = tag === 'INPUT' && (f as HTMLInputElement).type === 'range'; // the scrubber
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === 'escape') {
      closeSheet(); // also from a text field in the sheet
      return;
    }
    if ((tag === 'INPUT' && !slider) || tag === 'TEXTAREA' || tag === 'SELECT') return; // typing
    if (frozen()) return;
    // On the scrubber every arrow steps through the rally (its own 0.01 step is far too fine for keys); elsewhere ↑/↓ change the rotation.
    if (k === 'arrowright' || (slider && k === 'arrowup')) {
      e.preventDefault();
      stepNext();
    } else if (k === 'arrowleft' || (slider && k === 'arrowdown')) {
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
