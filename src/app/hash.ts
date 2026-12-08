// A setup code in the page address (#vrb3…, and still #vrb1… or #vrb2… from older links): offered in a banner, loaded only when the user agrees.
import VB from '../core.js';
import type { Setup } from '../core.js';
import { store } from './state.ts';
import { viewChange } from './edit.ts';
import { ui, setUi } from './uiState.ts';
import { t } from './text.ts';
import { toast } from './toast.ts';

export function checkHash(): void {
  let h = '';
  try {
    h = decodeURIComponent(location.hash.replace(/^#/, ''));
  } catch {
    return;
  }
  if (!/^vrb\d[0-9A-Za-z]+$/.test(h) || h === ui.hashSeen) return;
  setUi(u => {
    u.hashSeen = h;
  });
  const res = VB.decodeSetup(h);
  if (!res.ok) {
    toast(t(`team.error.${res.error}`), 4500);
    return;
  }
  // this setup is already loaded (a team link counts as loaded only on a board already in player view)
  if (VB.sameSetup(store, res.setup) && (!res.setup.player || store.player)) return;
  setUi(u => {
    u.pending = res.setup;
  });
}

// The setup comes from the UI store (the banner's or the Team sheet's preview). The saved board gets its own copy:
// applySetup assigns objects as they are, and two stores holding one object see each other's changes.
export function doImport(setup: Setup): void {
  const own: Setup = JSON.parse(JSON.stringify(setup));
  viewChange(s => VB.applySetup(s, own), 'rally');
  setUi(u => {
    u.imp = { text: '', res: null, done: true };
    u.pending = null;
  });
  toast(t('team.loaded'));
}
