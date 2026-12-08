// Game plans: named sets of attack lanes, each choosing a team block call per attack side; the board shows the open one.
// Checked against src/core.d.ts by `npm test` (tsconfig.core.json).

// "vs Team A" -> "vs Team A 2" -> "vs Team A 3": the smallest number not in names yet (plan names, or call names). The
// base is cut to make room, never the number.
/** @param {import('../core.d.ts').CoreInternal} VB @param {string[]} names @param {string} shown */
export function nextName(VB, names, shown) {
  const base = Array.from(VB.cleanPlanName(shown).replace(/\s+\d+$/, '')),
    taken = new Set(names);
  for (let n = 2; ; n++) {
    const tail = ' ' + n,
      name =
        base
          .slice(0, VB.PLAN_NAME_MAX - tail.length)
          .join('')
          .trimEnd() + tail;
    if (!taken.has(name)) return name;
  }
}

/** @param {import('../core.d.ts').CoreInternal} VB */
export default function (VB) {
  VB.PLAN_NAME_MAX = 24; // longer than a player name: "training: tip coverage" must fit
  VB.cleanPlanName = v => (typeof v === 'string' ? Array.from(v.trim()).slice(0, VB.PLAN_NAME_MAX).join('').trim() : '');

  VB.openPlan = store => store.plans.find(p => p.id === store.plan) || store.plans[0];

  // withCall: the defence spots of the call on screen count too (what "Reset spots" clears with their attack on screen)
  VB.hasOwnSpots = (store, withCall = false) =>
    Object.keys(store.pat).length > 0 || (withCall && Object.keys(VB.shownCall(store, store.view.side, store.view.call).def).length > 0);
  VB.hasOwnLanes = (store, L, ctx) => !!VB.openPlan(store).lanes[L.step + ctx];
  VB.hasOwnDefence = (store, side) => Object.keys(VB.shownCall(store, side, store.view.call).def).some(k => k.startsWith('def' + side + '.'));

  VB.nextPlanName = (store, shown) =>
    nextName(
      VB,
      store.plans.map(p => p.name),
      shown
    );

  VB.addPlan = function (store, name, day) {
    const open = VB.openPlan(store),
      used = new Set(store.plans.map(p => p.id));
    let n = 1;
    while (used.has('p' + n)) n++;
    const plan = {
      id: 'p' + n,
      name: VB.cleanPlanName(name),
      at: day,
      use: /** @type {import('../core.d.ts').Plan['use']} */ (JSON.parse(JSON.stringify(open.use))),
      lanes: /** @type {import('../core.d.ts').Plan['lanes']} */ (JSON.parse(JSON.stringify(open.lanes)))
    };
    store.plans.push(plan);
    store.plan = plan.id;
    return plan;
  };

  VB.removePlan = function (store, id) {
    const i = store.plans.findIndex(p => p.id === id);
    if (i < 0 || store.plans.length < 2) return false;
    const wasOpen = VB.openPlan(store).id === id;
    store.plans.splice(i, 1);
    if (wasOpen) store.plan = store.plans[Math.min(i, store.plans.length - 1)].id;
    return true;
  };

  VB.choosePlan = function (store, id) {
    if (!store.plans.some(p => p.id === id)) return false;
    store.plan = id;
    return true;
  };

  VB.renamePlan = function (store, id, raw) {
    const plan = store.plans.find(p => p.id === id);
    if (!plan) return false;
    plan.name = VB.cleanPlanName(raw);
    return true;
  };
}
