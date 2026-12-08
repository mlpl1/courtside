// Texts in the page's language. They read the store, so anything shown with them follows a language or name change.
import { translator, missingKeyAsPath } from '@solid-primitives/i18n';
import VB from '../core.js';
import type { Id, Lang, LaneCode, Pair, Plan, Script, StageId } from '../core.js';
import { store } from './state.ts';
import { catalogs, fill, LANGS, LOCALES, type Flat } from './i18n/catalogs.ts';

// The saved choice, else the browser's language when the board has it, else English.
export const lang = (): Lang => store.lang || LANGS.find(l => (navigator.language || 'en').toLowerCase().startsWith(l)) || 'en';
// The catalog follows lang(), which reads the store, so every text shown through t() updates on a language change.
// Keys are checked by tsc: a key that is not in the English catalog does not compile.
export const t = translator((): Flat => catalogs[lang()], fill, missingKeyAsPath);
export const code = (id: Id): string => t(`player.code.${id}`);
export const nameOf = (id: Id): string => store.names[id] || code(id); // how a player is called in sentences
// how a player is listed in a picker: "Marta (OH2)", or the role when there is no name
export const pickName = (id: Id): string => (store.names[id] ? store.names[id] + ' (' + code(id) + ')' : t(`player.role.${id}`));
export const rotName = (step: number): string => t('court.rotation', { z: VB.ROT_ZONES[VB.normStep(step)] });
export const phaseName = (weServe: boolean): string => t(weServe ? 'court.phase.serve' : 'court.phase.recv');
export function listOf(items: string[]): string {
  try {
    return new Intl.ListFormat(LOCALES[lang()], { style: 'long', type: 'conjunction' }).format(items);
  } catch {
    return items.length < 2 ? items.join('') : items.slice(0, -1).join(', ') + ' ' + t('app.and') + ' ' + items[items.length - 1];
  }
}
export const planName = (p: Plan): string => p.name || t('team.plans.unnamed'); // a plan with no name of its own
// a UTC day number (see today() in edit.ts) as a short date: "7 Dec", "7 dic"
export const dayText = (day: number): string =>
  new Intl.DateTimeFormat(LOCALES[lang()], { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(day * 86400000);
export const metres = (v: number): string => v.toLocaleString(LOCALES[lang()], { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/* ---------- what the court and the strip under it say ---------- */
export const firstSentence = (s: string): string => {
  const i = s.indexOf('. ');
  return i < 0 ? s : s.slice(0, i + 1);
};
export const pairText = (kind: 'fault' | 'level', p: Pair): string =>
  t(`verdict.${kind}.${p.kind}`, { A: nameOf(p.A), B: nameOf(p.B), za: t('court.zone', { z: p.a }), zb: t('court.zone', { z: p.b }) });
export const stageTitle = (cur: Script, st: StageId): string => t(cur.scenario === 'free' && st === 'pass' ? 'rally.stage.freepass' : `rally.stage.${st}`);
const at = (lane: LaneCode | null): string => t(`rally.laneAt.${lane ?? '-'}`); // a set or attack always has a lane
export function stageText(cur: Script, st: StageId): string {
  const L = cur.L,
    N = nameOf,
    S = N('S'),
    names: Record<string, string> = {};
  for (const k in cur.slots) names[k] = N(cur.slots[k]);
  if (cur.scenario === 'start' && st === 'whistle') {
    if (L.weServe && cur.mode !== 'recv') return t(`rally.explain.serve.${cur.mode}`); // when we serve, the mode is the serve rule
    return cur.passers.length ? t('rally.explain.recv.whistle', { passers: listOf(cur.passers.map(N)), S }) : t('rally.explain.recv.whistle0', { S });
  }
  if (st === 'pass') return t(cur.scenario === 'free' ? 'rally.explain.free.pass' : 'rally.explain.recv.pass', { passer: N(cur.passer as Id) });
  if (st === 'set') return t('rally.explain.set', { S, hitter: N(cur.hitter as Id), at: at(cur.lane) });
  if (st === 'attack') return t('rally.explain.attack', { hitter: N(cur.hitter as Id), at: at(cur.lane) });
  if (st === 'over') return L.mbServing ? t('rally.explain.over.mb', { MB: N(L.backMB), BM: names.BM }) : t('rally.explain.over.base', names);
  if (st === 'base') return t('rally.explain.base');
  if (st === 'block') return VB.hasOwnDefence(store, cur.side) ? t(`rally.explain.blockOwn.${cur.side}`) : t(`rally.explain.block.${cur.side}`, names);
  if (st === 'dig') return t('rally.explain.dig', { digger: N(cur.digger as Id), S });
  if (st === 'free') return t('rally.explain.free.ball', { S });
  return '';
}

// ARIA states are the strings "true" / "false".
export const tf = (b: boolean): 'true' | 'false' => (b ? 'true' : 'false');
