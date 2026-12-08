// The one way to change the setup (names, team settings, calls, lanes, spots, imports). It runs the change through
// mutate, stamps the date of the open plan or of the call on screen when the change is to it, and tells the engine what follows.
import VB from '../core.js';
import type { Store } from '../core.js';
import { store, mutate, save } from './state.ts';
import { frozen } from './uiState.ts';
import { changeScript, refreshScript, kick } from './engine.ts';

export const today = (): number => Math.floor(Date.now() / 86400000);

// The setup can be changed unless the quiz is on or the board is in player view (a shared link's plans, view only).
export const canEdit = (): boolean => !frozen() && !store.player;

// 'rally': a different rally on screen. 'details': the same rally, new details. 'quiet': nothing on the court changes.
// stamp: 'plan' dates the open plan, 'call' the call on screen (both count for the banner's "this link is older").
export function editSetup(fn: (d: Store) => void, how: 'rally' | 'details' | 'quiet', stamp?: 'plan' | 'call'): void {
  if (!canEdit()) return;
  viewChange(s => {
    fn(s);
    if (stamp === 'plan') VB.openPlan(s).at = today();
    else if (stamp === 'call') VB.shownCall(s, s.view.side, s.view.call).at = today();
  }, how);
}

// A change to what the board shows, not to the setup: allowed in player view (which plan is open, the lines toggle,
// a setup loaded from a link). No guard and no plan date.
export function viewChange(fn: (d: Store) => void, how: 'rally' | 'details' | 'quiet'): void {
  mutate(fn);
  if (how === 'rally') changeScript();
  else if (how === 'details') refreshScript();
  else {
    save();
    kick();
  }
}
