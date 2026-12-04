// Texts in the page's language. They read the store, so anything shown with them follows a language or name change.
import { translator, missingKeyAsPath } from '@solid-primitives/i18n';
import VB from '../core.js';
import type { Id, Lang, LaneCode, Pair, Script, StageId } from '../core.js';
import { store } from './state.ts';
import { catalogs, fill, LANGS, LOCALES, type Flat } from './i18n/catalogs.ts';

// The saved choice, else the browser's language when the board has it, else English.
export const lang = (): Lang => store.lang || LANGS.find(l => (navigator.language || 'en').toLowerCase().startsWith(l)) || 'en';
// The catalog follows lang(), which reads the store, so every text shown through t() updates on a language change.
// Keys are checked by tsc: a key that is not in the English catalog does not compile.
export const t = translator((): Flat => catalogs[lang()], fill, missingKeyAsPath);
export const code = (id: Id): string => t(`code.${id}`);
export const nameOf = (id: Id): string => store.names[id] || code(id);                 // how a player is called in sentences
export const rotName = (step: number): string => t('rot', { z: VB.ROT_ZONES[VB.normStep(step)] });
export const phaseName = (weServe: boolean): string => t(weServe ? 'phase.serve' : 'phase.recv');
export function listOf(items: string[]): string {
  try { return new Intl.ListFormat(LOCALES[lang()], { style: 'long', type: 'conjunction' }).format(items); }
  catch (e) { return items.length < 2 ? items.join('') : items.slice(0, -1).join(', ') + ' ' + t('list.and') + ' ' + items[items.length - 1]; }
}
export const metres = (v: number): string => v.toLocaleString(LOCALES[lang()], { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/* ---------- what the court and the strip under it say ---------- */
export const firstSentence = (s: string): string => { const i = s.indexOf('. '); return i < 0 ? s : s.slice(0, i + 1); };
export const pairText = (kind: 'fault' | 'level', p: Pair): string => t(`v.${kind}.${p.kind}`, { A: nameOf(p.A), B: nameOf(p.B), za: t('zone', { z: p.a }), zb: t('zone', { z: p.b }) });
export const stageTitle = (cur: Script, st: StageId): string => t(cur.scenario === 'free' && st === 'pass' ? 'stage.freepass' : `stage.${st}`);
const at = (lane: LaneCode | null): string => t(`at.${lane ?? '-'}`);    // a set or attack always has a lane
export function stageText(cur: Script, st: StageId): string {
  const L = cur.L, N = nameOf, S = N('S'), names: Record<string, string> = {};
  for (const k in cur.slots) names[k] = N(cur.slots[k]);
  if (cur.scenario === 'start' && st === 'whistle') {
    if (L.weServe && cur.mode !== 'recv') return t(`txt.serve.${cur.mode}`);   // when we serve, the mode is the serve rule
    return cur.passers.length ? t('txt.recv.whistle', { passers: listOf(cur.passers.map(N)), S }) : t('txt.recv.whistle0', { S });
  }
  if (st === 'pass') return t(cur.scenario === 'free' ? 'txt.free.pass' : 'txt.recv.pass', { passer: N(cur.passer as Id) });
  if (st === 'set') return t('txt.set', { S, hitter: N(cur.hitter as Id), at: at(cur.lane) });
  if (st === 'attack') return t('txt.attack', { hitter: N(cur.hitter as Id), at: at(cur.lane) });
  if (st === 'over') return L.mbServing ? t('txt.over.mb', { MB: N(L.backMB), BM: names.BM }) : t('txt.over.base', names);
  if (st === 'base') return t('txt.base');
  if (st === 'block') return t(`txt.block.${cur.side}`, names);
  if (st === 'dig') return t('txt.dig', { digger: N(cur.digger as Id), S });
  if (st === 'free') return t('txt.free.ball', { S });
  return '';
}

// ARIA states are the strings "true" / "false".
export const tf = (b: boolean): 'true' | 'false' => (b ? 'true' : 'false');
