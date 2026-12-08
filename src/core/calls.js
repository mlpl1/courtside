// Block calls: the team's named sets of defence spots (defR.*, defC.*, defL.*), the same in every plan. Each plan
// chooses a call per attack side; the board shows that one unless another is picked (view.call, device only).
// Checked against src/core.d.ts by `npm test` (tsconfig.core.json).
import { nextName } from './plans.js';
/**
 * @typedef {import('../core.d.ts').Call} Call
 * @typedef {import('../core.d.ts').Plan} Plan
 * @typedef {import('../core.d.ts').Side} Side
 */
const SIDES = /** @type {Side[]} */ (['R', 'C', 'L']);

/** @param {import('../core.d.ts').CoreInternal} VB */
export default function (VB) {
  VB.CALLS_MAX = 8; // "New call" stops here; an upgrade from plans may keep more, so nothing placed is lost
  VB.CALL_NOTE_MAX = 140;
  VB.cleanCallNote = v => (typeof v === 'string' ? Array.from(v.trim()).slice(0, VB.CALL_NOTE_MAX).join('').trim() : '');
  VB.isCallKey = key => /^def[RCL]\./.test(key);

  const byId = (store, id) => store.calls.find(c => c.id === id);
  VB.planCall = (store, side) => byId(store, VB.openPlan(store).use[side]) || store.calls[0];
  VB.shownCall = (store, side, pick) => byId(store, pick) || VB.planCall(store, side);

  // A new call starts as a copy of the one on screen, and goes on screen.
  VB.addCall = function (store, name, day) {
    if (store.calls.length >= VB.CALLS_MAX) return null;
    const from = VB.shownCall(store, store.view.side, store.view.call),
      used = new Set(store.calls.map(c => c.id));
    let n = 1;
    while (used.has('c' + n)) n++;
    /** @type {Call} */
    const call = { id: 'c' + n, name: VB.cleanPlanName(name), note: '', at: day, def: JSON.parse(JSON.stringify(from.def)) };
    store.calls.push(call);
    store.view.call = call.id;
    return call;
  };

  // The plans that used it fall back to the first call; ids are reused, so no plan may keep pointing at it.
  VB.removeCall = function (store, id) {
    const i = store.calls.findIndex(c => c.id === id);
    if (i < 0 || store.calls.length < 2) return false;
    store.calls.splice(i, 1);
    for (const p of store.plans) for (const side of SIDES) if (p.use[side] === id) delete p.use[side];
    if (store.view.call === id) store.view.call = null;
    return true;
  };

  VB.renameCall = function (store, id, raw) {
    const call = byId(store, id);
    if (!call) return false;
    call.name = VB.cleanPlanName(raw);
    return true;
  };
  VB.setCallNote = function (store, id, raw) {
    const call = byId(store, id);
    if (!call) return false;
    call.note = VB.cleanCallNote(raw);
    return true;
  };

  VB.useCall = function (store, side, id) {
    if (!byId(store, id)) return false;
    VB.openPlan(store).use[side] = id;
    return true;
  };

  // "Call" -> "Call 2" -> "Call 3": like a plan copy's name. An unnamed call past the first already shows as
  // "Call <position>" (callName in src/app/text.ts), so that name is taken too.
  VB.nextCallName = (store, base) =>
    nextName(
      VB,
      store.calls.map((c, i) => c.name || (i > 0 ? base + ' ' + (i + 1) : '')),
      base
    );

  // Plans from before block calls kept their own defence spots. Each plan with any becomes a team call named after it
  // (plans with the same spots share one) and uses it on every side; the others use the first call, today's default
  // defence. Every plan shows exactly the spots it showed before, even if that makes more than CALLS_MAX calls.
  VB.callsFromPlans = function (legacy) {
    /** @type {Call[]} */
    const calls = [{ id: 'c1', name: '', note: '', at: 0, def: {} }];
    const seen = new Map();
    const plans = legacy.map(p => {
      /** @type {Plan['use']} */
      let use = {};
      const keys = Object.keys(p.def).sort();
      if (keys.length) {
        const key = JSON.stringify(keys.map(k => [k, p.def[k]]));
        let id = seen.get(key);
        if (!id) {
          id = 'c' + (calls.length + 1);
          calls.push({ id, name: p.name, note: '', at: p.at, def: p.def });
          seen.set(key, id);
        }
        use = { R: id, C: id, L: id };
      }
      return { id: p.id, name: p.name, at: p.at, use, lanes: p.lanes };
    });
    return { calls, plans };
  };
}
