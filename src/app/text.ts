// Texts in the page's language. They read the store, so anything shown with them follows a language or name change.
import { translator, missingKeyAsPath } from '@solid-primitives/i18n';
import VB from '../core.js';
import type { Call, Id, QuizQuestion, Lang, LaneCode, Pair, Plan, Script, StageId } from '../core.js';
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
// the same, by id (an unknown id reads as an unnamed plan)
export const planNameOf = (id: string): string => {
  const p = store.plans.find(x => x.id === id);
  return p ? planName(p) : t('team.plans.unnamed');
};
// a block call with no name of its own, by its place in the team's list: the first is the standard defence
export const callName = (c: Call, i: number): string => c.name || (i === 0 ? t('rally.callDefault') : t('team.calls.base') + ' ' + (i + 1));
// the same, by id (a script's call ids are always the team's; anything else reads as the first call)
export function callNameOf(id: string): string {
  const isIt = (c: Call) => c.id === id,
    i = Math.max(0, store.calls.findIndex(isIt));
  return callName(store.calls[i], i);
}
// a UTC day number (see today() in edit.ts) as a short date: "7 Dec", "7 dic"
export const dayText = (day: number): string =>
  new Intl.DateTimeFormat(LOCALES[lang()], { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(day * 86400000);
export const metres = (v: number): string => v.toLocaleString(LOCALES[lang()], { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/* ---------- what the court and the strip under it say ---------- */
// the quiz question: at the whistle, about a block call, or about a plan's choice of call
export function quizAsk(q: QuizQuestion): string {
  const base = { rot: rotName(q.step), phase: phaseName(q.weServe), name: nameOf(q.id) };
  if (q.kind === 'call' && q.side) return t(`quiz.qCall.${q.side}`, { ...base, call: callNameOf(q.call!) });
  if (q.kind === 'plan' && q.side) {
    return t(`quiz.qPlan.${q.side}`, { ...base, plan: planNameOf(q.plan!) });
  }
  return t('quiz.q', base);
}
export const firstSentence = (s: string): string => {
  const i = s.indexOf('. ');
  return i < 0 ? s : s.slice(0, i + 1);
};
export const pairText = (kind: 'fault' | 'level', p: Pair): string =>
  t(`verdict.${kind}.${p.kind}`, { A: nameOf(p.A), B: nameOf(p.B), za: t('court.zone', { z: p.a }), zb: t('court.zone', { z: p.b }) });
export const stageTitle = (cur: Script, st: StageId): string => t(cur.scenario === 'free' && st === 'pass' ? 'rally.stage.freepass' : `rally.stage.${st}`);
const at = (lane: LaneCode | null): string => t(`rally.laneAt.${lane ?? '-'}`); // a set or attack always has a lane
// Block and defence: what the call on screen does, read from the same pose the pucks are drawn from, then its note.
function defenceText(cur: Script): string {
  const onScreen = (c: Call) => c.id === cur.call,
    i = Math.max(0, store.calls.findIndex(onScreen)); // cur.call is always one of the team's calls
  const call = store.calls[i],
    g = VB.readDefence(cur.poses[cur.stages.findIndex(s => s.id === 'block')], cur.side),
    who = (ids: Id[]) => ({ who: listOf(ids.map(nameOf)), n: ids.length });
  // against a wing attack the defenders on that wing's side take the line, the others the cross-court ball
  const keys = cur.side === 'C' ? (['left', 'right'] as const) : (['line', 'cross'] as const),
    groups = cur.side === 'R' ? [g.right, g.left] : [g.left, g.right];
  const out = [t(`rally.explain.def.open.${cur.side}`), t('rally.explain.def.call', { call: callName(call, i) })];
  if (cur.call !== cur.planCall) {
    // said first, so nobody learns another call as the plan's (the strip under the court shows only this sentence)
    out.unshift(t('rally.explain.def.notPlan', { plan: planName(VB.openPlan(store)), call: callNameOf(cur.planCall) }));
  }
  out.push(g.block.length ? t('rally.explain.def.block', who(g.block)) : t('rally.explain.def.blockNone'));
  if (g.tip.length) out.push(t('rally.explain.def.tip', who(g.tip)));
  keys.forEach((key, k) => {
    if (groups[k].length) out.push(t(`rally.explain.def.${key}`, who(groups[k])));
  });
  if (g.deep.length) out.push(t('rally.explain.def.deep', { who: nameOf(g.deep[0]) }));
  if (call.note) out.push(call.note);
  return out.join(' ');
}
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
  if (st === 'block') return defenceText(cur);
  if (st === 'dig') return t('rally.explain.dig', { digger: N(cur.digger as Id), S });
  if (st === 'free') return t('rally.explain.free.ball', { S });
  return '';
}

// ARIA states are the strings "true" / "false".
export const tf = (b: boolean): 'true' | 'false' => (b ? 'true' : 'false');
