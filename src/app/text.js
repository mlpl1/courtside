// Texts in the page's language. They read the store, so anything shown with them follows a language or name change.
import VB from '../core.js';
import { store } from './state.js';

export const lang = () => store.lang || ((navigator.language || 'en').toLowerCase().indexOf('it') === 0 ? 'it' : 'en');
export const t = (key, params) => VB.t(lang(), key, params);
export const code = id => t('code.' + id);
export const nameOf = id => store.names[id] || code(id);                 // how a player is called in sentences
export const rotName = step => t('rot', { z: VB.ROT_ZONES[VB.normStep(step)] });
export const phaseName = weServe => t(weServe ? 'phase.serve' : 'phase.recv');
export function listOf(items) {
  try { return new Intl.ListFormat(lang() === 'it' ? 'it' : 'en-GB', { style: 'long', type: 'conjunction' }).format(items); }
  catch (e) { return items.length < 2 ? items.join('') : items.slice(0, -1).join(', ') + ' ' + t('list.and') + ' ' + items[items.length - 1]; }
}
export const metres = v => v.toLocaleString(lang() === 'it' ? 'it-IT' : 'en-GB', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
