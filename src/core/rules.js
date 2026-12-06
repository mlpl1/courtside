// Checked against src/core.d.ts by `npm test` (tsconfig.core.json): every VB member must match its declared type.
/**
 * @typedef {import('../core.d.ts').Id} Id
 * @typedef {import('../core.d.ts').Starter} Starter
 * @typedef {import('../core.d.ts').Zone} Zone
 * @typedef {import('../core.d.ts').Pt} Pt
 */
/** @param {import('../core.d.ts').CoreInternal} VB */
export default function (VB) {
  /* ---------- rotation ---------- */
  // Zones: front row 4-3-2 (left to right, facing the net), back row 5-6-1. Zone 1 serves.
  // Frozen: the setup code stores names and formations by position in these lists.
  VB.STARTERS = Object.freeze(/** @type {Starter[]} */ (['S', 'OH1', 'MB1', 'OPP', 'OH2', 'MB2']));
  VB.IDS = Object.freeze([...VB.STARTERS, 'L']);
  VB.START = { S: 1, OH1: 2, MB1: 3, OPP: 4, OH2: 5, MB2: 6 };
  VB.FRONT = [2, 3, 4];
  VB.ROT_ZONES = [1, 6, 5, 4, 3, 2]; // setter's zone at step 0..5
  const CLOCKWISE = { 2: 1, 1: 6, 6: 5, 5: 4, 4: 3, 3: 2 };

  VB.normStep = step => ((Math.trunc(step) % 6) + 6) % 6;
  VB.roleOfId = id => id.replace(/\d/, ''); // S, OH, MB, OPP, L

  VB.zonesAt = function (step) {
    const z = Object.assign({}, VB.START);
    for (let i = VB.normStep(step); i > 0; i--) for (const id in z) z[id] = CLOCKWISE[z[id]];
    return z;
  };

  /* ---------- who is on court ---------- */
  // set: { libero: boolean }.
  // House rule: a middle who rotates to zone 1 serves and stays on while we hold serve;
  // the libero replaces him only once the serve is lost. Otherwise the libero is in for the back-row middle.
  VB.lineup = function (step, weServe, set) {
    step = VB.normStep(step);
    weServe = !!weServe;
    const zones = VB.zonesAt(step);
    const isFrontZone = z => VB.FRONT.includes(z);
    // every role and zone is held by exactly one starter, so these finds always find
    const pick = (role, front) => /** @type {Starter} */ (VB.STARTERS.find(id => VB.roleOfId(id) === role && isFrontZone(zones[id]) === front));
    const server = /** @type {Starter} */ (VB.STARTERS.find(id => zones[id] === 1));
    const backMB = pick('MB', false),
      frontMB = pick('MB', true);
    const mbServing = weServe && server === backMB;
    const useLibero = set?.libero !== false;
    const liberoIn = useLibero && !mbServing;
    const liberoFor = liberoIn ? backMB : null;
    const byZone = /** @type {Record<Zone, Id>} */ ({});
    for (const id of VB.STARTERS) byZone[zones[id]] = id === liberoFor ? 'L' : id;
    const court = /** @type {Zone[]} */ ([1, 2, 3, 4, 5, 6]).map(z => byZone[z]);
    const bench = /** @type {Id[]} */ (!useLibero ? [] : liberoIn ? [backMB] : ['L']);
    const starterOf = cid => (cid === 'L' ? liberoFor : cid);
    const zoneOf = cid => zones[starterOf(cid)];
    return {
      step,
      weServe,
      zones,
      byZone,
      court,
      bench,
      server,
      serverCourt: byZone[1],
      backMB,
      frontMB,
      frontOH: pick('OH', true),
      backOH: pick('OH', false),
      setterFront: isFrontZone(zones.S),
      mbServing,
      liberoIn,
      liberoFor,
      starterOf,
      zoneOf,
      roleOf: cid => VB.roleOfId(cid),
      isFront: cid => isFrontZone(zoneOf(cid))
    };
  };

  /* ---------- positions at the service hit (rule 7.4, judged by the feet: 7.4.3) ---------- */
  // Each puck stands for two feet side by side, toes to the net.
  // A player is out of position only when BOTH feet are past the reference foot of the other player,
  // so being level is legal. With equal footprints that is one foot length in depth, one stance width sideways.
  VB.FOOT = { len: 0.3, stance: 0.46 };
  VB.COURT = { w: 9, d: 9 };
  VB.SERVICE = { y0: 9.17, y1: 10.2 }; // puck centre range behind the end line
  VB.COL_PAIRS = [
    [4, 5],
    [3, 6],
    [2, 1]
  ]; // [front zone, back zone behind it]
  VB.ROW_PAIRS = [
    [4, 3],
    [3, 2],
    [4, 2],
    [5, 6],
    [6, 1],
    [5, 1]
  ]; // [left zone, right zone] of one row
  const EPS = 1e-9;
  const HW = VB.FOOT.stance / 2,
    HL = VB.FOOT.len / 2;
  VB.round2 = v => Math.round(v * 100) / 100;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  // Which check applies: the receiving team is always checked; the serving team depends on the setting.
  //   free  = 2025-28 rule, no check        order = 2025-28 rule, neutral reminder of the rotation order
  //   old   = pre-2025 rule, checked, server exempt
  VB.overlapMode = (weServe, serveMode) => (!weServe ? 'recv' : serveMode === 'old' ? 'old' : serveMode === 'order' ? 'order' : 'free');

  const pairState = (d, lim) => (d < -lim - EPS ? 'fault' : d < lim - EPS ? 'level' : 'clear');
  const RANK = { clear: 0, level: 1, fault: 2 };
  VB.worstOf = pairs => pairs.reduce((w, p) => (RANK[p.state] > RANK[w] ? p.state : w), /** @type {import('../core.d.ts').PairState} */ ('clear'));

  // pos: { courtId: [x, y] } in metres. Returns every checked pair with its state.
  VB.checkOverlap = function (L, pos, mode) {
    if (mode === 'free') return { applies: false, soft: false, pairs: [], worst: null };
    const serving = mode !== 'recv';
    /** @type {import('../core.d.ts').Pair[]} */
    const pairs = [];
    const add = (kind, a, b) => {
      if (serving && (a === 1 || b === 1)) return; // the server is exempt
      const A = L.byZone[a],
        B = L.byZone[b];
      const d = kind === 'col' ? pos[B][1] - pos[A][1] : pos[B][0] - pos[A][0];
      pairs.push({ kind, a, b, A, B, d, state: pairState(d, kind === 'col' ? VB.FOOT.len : VB.FOOT.stance) });
    };
    for (const [a, b] of VB.COL_PAIRS) add('col', a, b);
    for (const [a, b] of VB.ROW_PAIRS) add('row', a, b);
    return { applies: true, soft: mode === 'order', pairs, worst: VB.worstOf(pairs) };
  };

  // Where the centre of one puck may be while everyone else stays put.
  //   legal = no fault (level included)   clear = not even level   (null when empty)
  VB.legalRegion = function (L, pos, cid, mode) {
    const court = { x0: HW, x1: VB.COURT.w - HW, y0: HL, y1: VB.COURT.d - HL };
    if (mode !== 'recv' && cid === L.byZone[1]) {
      const box = { x0: HW, x1: VB.COURT.w - HW, y0: VB.SERVICE.y0, y1: VB.SERVICE.y1 };
      return { zone: 'service', free: true, legal: box, clear: box };
    }
    if (mode === 'free') return { zone: 'court', free: true, legal: court, clear: court };
    const z = L.zoneOf(cid),
      serving = mode !== 'recv';
    const legal = Object.assign({}, court),
      clear = Object.assign({}, court);
    const skip = (a, b) => serving && (a === 1 || b === 1);
    const at = zone => /** @type {Pt} */ (pos[L.byZone[zone]]); // every player on court has a position
    VB.COL_PAIRS.forEach(([a, b]) => {
      if (skip(a, b)) return;
      if (a === z) {
        const y = at(b)[1];
        legal.y1 = Math.min(legal.y1, y + VB.FOOT.len);
        clear.y1 = Math.min(clear.y1, y - VB.FOOT.len);
      }
      if (b === z) {
        const y = at(a)[1];
        legal.y0 = Math.max(legal.y0, y - VB.FOOT.len);
        clear.y0 = Math.max(clear.y0, y + VB.FOOT.len);
      }
    });
    VB.ROW_PAIRS.forEach(([a, b]) => {
      if (skip(a, b)) return;
      if (a === z) {
        const x = at(b)[0];
        legal.x1 = Math.min(legal.x1, x + VB.FOOT.stance);
        clear.x1 = Math.min(clear.x1, x - VB.FOOT.stance);
      }
      if (b === z) {
        const x = at(a)[0];
        legal.x0 = Math.max(legal.x0, x - VB.FOOT.stance);
        clear.x0 = Math.max(clear.x0, x + VB.FOOT.stance);
      }
    });
    const ok = r => r.x1 >= r.x0 && r.y1 >= r.y0;
    return { zone: 'court', free: false, legal: ok(legal) ? legal : null, clear: ok(clear) ? clear : null };
  };

  // At the service hit everyone except the server must be inside the court (7.4); the server is behind the end line.
  VB.clampWhistle = function (L, cid, p) {
    const x = clamp(p[0], HW, VB.COURT.w - HW);
    const y = L.weServe && cid === L.byZone[1] ? clamp(p[1], VB.SERVICE.y0, VB.SERVICE.y1) : clamp(p[1], HL, VB.COURT.d - HL);
    return [VB.round2(x), VB.round2(y)];
  };
}
