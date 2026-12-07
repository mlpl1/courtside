// The one way to change the setup (names, team settings, lanes, spots, imports). It runs the change through
// mutate, stamps the open plan's date when the change is to the plan, and tells the engine what follows.
import VB from '../core.js';
import type { Store } from '../core.js';
import { mutate, save } from './state.ts';
import { changeScript, refreshScript, kick } from './engine.ts';

export const today = (): number => Math.floor(Date.now() / 86400000);

// 'rally': a different rally on screen. 'details': the same rally, new details. 'quiet': nothing on the court changes.
export function editSetup(fn: (d: Store) => void, how: 'rally' | 'details' | 'quiet', plan?: boolean): void {
  mutate(s => {
    fn(s);
    if (plan) VB.openPlan(s).at = today();
  });
  if (how === 'rally') changeScript();
  else if (how === 'details') refreshScript();
  else {
    save();
    kick();
  }
}
