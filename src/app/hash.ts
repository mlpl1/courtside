// A setup code in the page address (#vrb1…): offered in a banner, loaded only when the user agrees.
import VB from '../core.js';
import type { Setup } from '../core.js';
import { store, mutate } from './state.ts';
import { ui, setUi } from './uiState.ts';
import { changeScript } from './engine.ts';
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
  const probe = VB.defaultStore();
  VB.applySetup(probe, res.setup);
  if (VB.encodeSetup(probe) === VB.encodeSetup(store)) return; // this setup is already loaded
  setUi(u => {
    u.pending = res.setup;
  });
}

// The setup comes from the UI store (the banner's or the Team sheet's preview). The saved board gets its own copy:
// applySetup assigns objects as they are, and two stores holding one object see each other's changes.
export function doImport(setup: Setup): void {
  const own: Setup = JSON.parse(JSON.stringify(setup));
  mutate(s => {
    VB.applySetup(s, own);
  });
  setUi(u => {
    u.imp = { text: '', res: null, done: true };
    u.pending = null;
  });
  changeScript();
  toast(t('team.loaded'));
}
