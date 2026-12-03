// The small message that slides in at the bottom.
import { createSignal } from 'solid-js';

const [toastText, setToastText] = createSignal('');
const [toastOn, setToastOn] = createSignal(false);
export { toastText, toastOn };
let timer: ReturnType<typeof setTimeout> | undefined;
export function toast(text: string, ms?: number): void {
  setToastText(text);
  setToastOn(true);
  clearTimeout(timer);
  timer = setTimeout(() => setToastOn(false), ms || 2600);
}
