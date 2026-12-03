// Texts in the page's language. They read the store, so anything shown with them follows a language or name change.
import { translator, missingKeyAsPath } from '@solid-primitives/i18n';
import VB from '../core.js';
import type { Id, Lang, Pair, Script } from '../core.js';
import { store } from './state.ts';
import { catalogs, fill, type Catalog } from './i18n/catalogs.ts';

export const lang = (): Lang => store.lang || ((navigator.language || 'en').toLowerCase().indexOf('it') === 0 ? 'it' : 'en');
// The catalog follows lang(), which reads the store, so every text shown through t() updates on a language change.
const typed = translator((): Catalog => catalogs[lang()], fill, missingKeyAsPath);
export const t = typed as unknown as (key: string, params?: Record<string, unknown>) => string;   // typed keys: next step
export const code = (id: Id): string => t('code.' + id);
export const nameOf = (id: Id): string => store.names[id] || code(id);                 // how a player is called in sentences
export const rotName = (step: number): string => t('rot', { z: VB.ROT_ZONES[VB.normStep(step)] });
export const phaseName = (weServe: boolean): string => t(weServe ? 'phase.serve' : 'phase.recv');
export function listOf(items: string[]): string {
  try { return new Intl.ListFormat(lang() === 'it' ? 'it' : 'en-GB', { style: 'long', type: 'conjunction' }).format(items); }
  catch (e) { return items.length < 2 ? items.join('') : items.slice(0, -1).join(', ') + ' ' + t('list.and') + ' ' + items[items.length - 1]; }
}
export const metres = (v: number): string => v.toLocaleString(lang() === 'it' ? 'it-IT' : 'en-GB', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/* ---------- what the court and the strip under it say ---------- */
export const firstSentence = (s: string): string => { const i = s.indexOf('. '); return i < 0 ? s : s.slice(0, i + 1); };
export const pairText = (kind: string, p: Pair): string => t('v.' + kind + '.' + p.kind, { A: nameOf(p.A), B: nameOf(p.B), za: t('zone', { z: p.a }), zb: t('zone', { z: p.b }) });
export const stageTitle = (cur: Script, st: string): string => t(cur.scenario === 'free' && st === 'pass' ? 'stage.freepass' : 'stage.' + st);
export function stageText(cur: Script, st: string): string {
  const L = cur.L, N = nameOf, S = N('S'), names: Record<string, string> = {};
  for (const k in cur.slots) names[k] = N(cur.slots[k]);
  if (cur.scenario === 'start' && st === 'whistle') {
    if (L.weServe) return t('txt.serve.' + cur.mode);
    return cur.passers.length ? t('txt.recv.whistle', { passers: listOf(cur.passers.map(N)), S }) : t('txt.recv.whistle0', { S });
  }
  if (st === 'pass') return t(cur.scenario === 'free' ? 'txt.free.pass' : 'txt.recv.pass', { passer: N(cur.passer as Id) });
  if (st === 'set') return t('txt.set', { S, hitter: N(cur.hitter as Id), at: t('at.' + cur.lane) });
  if (st === 'attack') return t('txt.attack', { hitter: N(cur.hitter as Id), at: t('at.' + cur.lane) });
  if (st === 'over') return L.mbServing ? t('txt.over.mb', { MB: N(L.backMB), BM: names.BM }) : t('txt.over', names);
  if (st === 'base') return t('txt.base');
  if (st === 'block') return t('txt.block.' + cur.side, names);
  if (st === 'dig') return t('txt.dig', { digger: N(cur.digger as Id), S });
  if (st === 'free') return t('txt.free', { S });
  return '';
}

// ARIA states are the strings "true" / "false".
export const tf = (b: boolean): 'true' | 'false' => (b ? 'true' : 'false');
