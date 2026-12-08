// Checked against src/core.d.ts by `npm test` (tsconfig.core.json): every VB member must match its declared type.
/**
 * @typedef {import('../core.d.ts').Id} Id
 * @typedef {import('../core.d.ts').Starter} Starter
 * @typedef {import('../core.d.ts').Pt} Pt
 * @typedef {import('../core.d.ts').Role} Role
 * @typedef {import('../core.d.ts').LaneCode} LaneCode
 */
/** @param {import('../core.d.ts').CoreInternal} VB */
export default function (VB) {
  // What the court drawing shows, in metres (our half plus a strip of the opponent's court and the service zone).
  VB.VIEW = { x0: -0.6, x1: 9.6, y0: -1.6, y1: 10.75 };
  VB.BENCH = [0.75, 10.05];
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const r2 = p => /** @type {Pt} */ ([VB.round2(p[0]), VB.round2(p[1])]);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /* ---------- whistle formations (per rotation, by starter) ---------- */
  // Serve receive with four passers (both outsides, opposite, libero in the back-row middle's spot).
  // The front-row middle stays short near the net; the setter hides as close to the target as the rule allows.
  const RECV = [
    /* S1 */ { OPP: [1.3, 5.0], MB1: [4.6, 1.8], OH1: [7.7, 5.0], OH2: [3.4, 6.3], MB2: [5.6, 6.3], S: [8.5, 5.9] },
    /* S6 */ { OH2: [1.5, 5.3], OPP: [5.3, 4.2], MB1: [8.0, 1.6], MB2: [3.6, 6.5], S: [5.9, 5.2], OH1: [7.6, 6.2] },
    /* S5 */ { MB2: [0.9, 1.3], OH2: [2.6, 5.3], OPP: [8.1, 5.2], S: [1.6, 2.4], OH1: [4.6, 6.5], MB1: [6.6, 6.5] },
    /* S4 */ { S: [3.3, 0.9], MB2: [4.7, 1.5], OH2: [7.9, 5.2], OH1: [1.6, 5.6], MB1: [3.9, 6.5], OPP: [6.2, 6.5] },
    /* S3 */ { OH1: [1.5, 5.2], S: [5.5, 0.9], MB2: [7.9, 1.5], MB1: [3.7, 6.5], OPP: [5.9, 6.5], OH2: [8.0, 5.6] },
    /* S2 */ { MB1: [1.0, 1.5], OH1: [3.4, 5.2], S: [7.0, 0.9], OPP: [1.4, 6.3], OH2: [5.6, 6.5], MB2: [7.8, 5.8] }
  ];
  // Rotation order on our serve (reminder start, or the pre-2025 rule).
  const ORDER = { 4: [1.5, 1.3], 3: [4.5, 1.3], 2: [7.5, 1.3], 5: [1.5, 6.4], 6: [4.5, 6.4] };
  const SERVER = [7.4, 9.75];

  /* ---------- spots after the whistle (by role slot, shared by all rotations) ---------- */
  // Slots: FL/FM/FR = front left/middle/right, BL/BM/BR = back left/middle/right (zones 4-3-2 / 5-6-1 by job, not by rotation).
  // Lanes: L, C, R at the net; BC (pipe) and BR (zone 1) from behind the 3 m line.
  VB.ANCHORS = {
    target: [6.2, 0.9],
    'ap.L': [0.8, 3.6],
    'ap.C': [4.7, 3.1],
    'ap.R': [8.3, 3.6],
    'ap.BR': [7.8, 5.5],
    'ap.BC': [4.5, 5.6],
    'hit.L': [1.1, 0.7],
    'hit.C': [5.2, 0.7],
    'hit.R': [8.0, 0.7],
    'hit.BR': [7.5, 3.5],
    'hit.BC': [4.5, 3.5],
    // coverage: S = setter, M = front-row middle when he is not the hitter, 1..3 = the others, nearest first
    // (1 close behind the hitter, 2 deep in the middle, 3 the off-side hitter at mid court)
    'cov.L.S': [2.8, 1.9],
    'cov.L.M': [4.3, 1.1],
    'cov.L.1': [1.4, 3.3],
    'cov.L.2': [4.2, 5.6],
    'cov.L.3': [6.4, 4.4],
    'cov.C.S': [6.5, 1.8],
    'cov.C.M': [3.6, 1.6],
    'cov.C.1': [4.7, 3.3],
    'cov.C.2': [6.7, 4.1],
    'cov.C.3': [3.4, 5.6],
    'cov.R.S': [6.6, 2.1],
    'cov.R.M': [4.9, 1.1],
    'cov.R.1': [7.6, 3.3],
    'cov.R.2': [4.8, 5.6],
    'cov.R.3': [2.6, 4.4],
    'cov.BR.S': [6.3, 2.3],
    'cov.BR.M': [4.8, 1.3],
    'cov.BR.1': [8.4, 5.0],
    'cov.BR.2': [5.7, 4.7],
    'cov.BR.3': [3.4, 6.2],
    'cov.BC.S': [6.1, 2.3],
    'cov.BC.M': [4.5, 1.3],
    'cov.BC.1': [2.9, 3.6],
    'cov.BC.2': [6.3, 4.6],
    'cov.BC.3': [4.5, 5.9],
    'base.FL': [1.2, 0.9],
    'base.FM': [4.5, 0.8],
    'base.FR': [7.8, 0.9],
    'base.BL': [1.4, 6.6],
    'base.BM': [4.5, 7.9],
    'base.BR': [7.6, 6.6],
    // block and defence against an attack arriving at our right (their zone 4), centre (their quick), left (their zone 2)
    'defR.FL': [3.4, 2.9],
    'defR.FM': [7.25, 0.45],
    'defR.FR': [8.3, 0.45],
    'defR.BL': [1.7, 6.2],
    'defR.BM': [5.2, 8.2],
    'defR.BR': [8.2, 4.6],
    'defC.FL': [2.9, 0.45],
    'defC.FM': [3.95, 0.45],
    'defC.FR': [6.9, 2.5],
    'defC.BL': [1.6, 5.6],
    'defC.BM': [4.5, 8.0],
    'defC.BR': [7.4, 5.6],
    'defL.FL': [0.7, 0.45],
    'defL.FM': [1.75, 0.45],
    'defL.FR': [5.6, 2.9],
    'defL.BL': [0.8, 4.6],
    'defL.BM': [3.8, 8.2],
    'defL.BR': [7.3, 6.2],
    'free.FL': [1.3, 3.7],
    'free.FM': [4.4, 3.3],
    'free.FR': [8.0, 3.7],
    'free.BL': [2.2, 6.3],
    'free.BM': [4.6, 7.3],
    'free.BR': [6.9, 6.3]
  };
  for (const p of Object.values(VB.ANCHORS)) Object.freeze(p);
  Object.freeze(VB.ANCHORS); // spots are changed in store.pat and the team's calls, never here
  const SLOT_KEYS = ['FL', 'FM', 'FR', 'BL', 'BM', 'BR'];
  const FRONT_LANES = Object.freeze(/** @type {LaneCode[]} */ (['L', 'C', 'R'])),
    BACK_LANES = Object.freeze(/** @type {LaneCode[]} */ (['BC', 'BR', '-']));
  VB.FRONT_LANES = FRONT_LANES;
  VB.BACK_LANES = BACK_LANES;
  // Ball: where the opponent plays from (seen from our side) and where our attacks land.
  const THEIR_SET = [2.8, -0.8];
  const THEIR_HIT = { R: [8.0, -0.5], C: [3.8, -0.5], L: [1.0, -0.5] };
  const OVER = { L: [6.6, -1.3], C: [3.6, -1.2], R: [2.4, -1.3], BR: [3.0, -1.4], BC: [6.0, -1.4] };

  // Defence spots live in the team's block calls (the one on screen), every other spot in the team's store.pat.
  const shown = store => VB.shownCall(store, store.view.side, store.view.call).def;
  const spots = (store, key) => (VB.isCallKey(key) ? shown(store) : store.pat);
  const read = (saved, key) => /** @type {Pt} */ ((saved?.[key] ? saved[key] : VB.ANCHORS[key]).slice());
  VB.anchor = (store, key) => read(VB.isCallKey(key) ? (store?.calls ? shown(store) : undefined) : store?.pat, key);
  VB.clampAnchor = function (key, p) {
    if (!(key in VB.ANCHORS)) return null;
    const minY = key.indexOf('hit.B') === 0 ? 3.2 : 0.3; // back-row attacks take off behind the 3 m line
    return r2([clamp(p[0], VB.VIEW.x0 + 0.3, VB.VIEW.x1 - 0.3), clamp(p[1], minY, 10.2)]);
  };
  VB.setAnchor = function (store, key, p) {
    const q = VB.clampAnchor(key, p);
    if (!q) return false;
    spots(store, key)[key] = q;
    return true;
  };
  // withCall: the call on screen's spots too; the team's other calls are never touched
  VB.resetAnchors = function (store, prefix, withCall = false) {
    for (const bag of withCall ? [store.pat, shown(store)] : [store.pat])
      for (const k of Object.keys(bag)) if (!prefix || k.indexOf(prefix) === 0) delete bag[k];
  };

  // Who does what in a block-stage pose, read only from where each player stands (y from the net, x across our court),
  // so the sentence under the court can never say something the pucks don't show. Each group runs left to right.
  const NET = 1.0, // at the net: blocking
    TIP = 4.0, // off the net, in front of or near the 3 m line: the tip
    DEEP = 7.0, // the deepest of the rest, if this far back, "stays deep" (only one player does)
    MID = 4.5; // the rest defend the left or the right side
  VB.readDefence = function (pose, _side) {
    const all = Object.entries(pose).map(([id, { p }]) => ({ id: /** @type {Id} */ (id), x: p[0], y: p[1] }));
    const rest = all.filter(a => a.y >= TIP);
    const deepest = rest.reduce((d, a) => (!d || a.y > d.y ? a : d), /** @type {(typeof rest)[number] | null} */ (null));
    const deep = deepest && deepest.y >= DEEP ? deepest : null;
    const ids = keep =>
      all
        .filter(keep)
        .sort((a, b) => a.x - b.x)
        .map(a => a.id);
    return {
      block: ids(a => a.y <= NET),
      tip: ids(a => a.y > NET && a.y < TIP),
      left: ids(a => a.y >= TIP && a !== deep && a.x < MID),
      right: ids(a => a.y >= TIP && a !== deep && a.x >= MID),
      deep: deep ? [deep.id] : []
    };
  };

  // Who takes which slot once the ball is in play.
  // Libero (or the back-row middle he replaces) in zone 5, back-row outside in zone 6, unless the team plays libero 6.
  // House rule: a serving middle always takes zone 5 and the outside zone 6.
  VB.slots = function (L, set) {
    const back = L.liberoIn ? 'L' : L.backMB;
    const five = L.mbServing || !set || set.liberoZone !== 6;
    return {
      FL: L.frontOH,
      FM: L.frontMB,
      FR: L.setterFront ? 'S' : 'OPP',
      BL: five ? back : L.backOH,
      BM: five ? L.backOH : back,
      BR: L.setterFront ? 'OPP' : 'S'
    };
  };

  VB.whistleKey = (step, weServe, serveMode) => VB.normStep(step) + (!weServe ? 'r' : serveMode === 'free' ? 'sB' : 'sO');

  // Default whistle formation as { starter: [x, y] }. pat = saved anchor overrides (the free serve start follows base defence).
  VB.defaultWhistle = function (step, weServe, serveMode, set, pat) {
    step = VB.normStep(step);
    const out = {};
    if (!weServe) {
      for (const id of VB.STARTERS) out[id] = RECV[step][id].slice();
      return out;
    }
    const L = VB.lineup(step, true, set);
    if (serveMode === 'free') {
      const slots = VB.slots(L, set);
      for (const k of SLOT_KEYS) out[L.starterOf(slots[k])] = VB.anchor({ pat: pat || {} }, 'base.' + k);
    } else {
      for (const id of VB.STARTERS) if (L.zones[id] !== 1) out[id] = ORDER[L.zones[id]].slice();
    }
    out[L.server] = SERVER.slice();
    return out;
  };

  VB.whistle = function (store, step, weServe) {
    const mode = store.set.serveMode;
    const out = VB.defaultWhistle(step, weServe, mode, store.set, store.pat);
    const ov = store.wf[VB.whistleKey(step, weServe, mode)] || {};
    for (const id of VB.STARTERS) if (ov[id]) out[id] = /** @type {Pt} */ (ov[id].slice());
    return out;
  };
  VB.setWhistle = function (store, L, cid, p) {
    const key = VB.whistleKey(L.step, L.weServe, store.set.serveMode);
    store.wf[key] = store.wf[key] || {};
    store.wf[key][/** @type {Starter} */ (L.starterOf(cid))] = VB.clampWhistle(L, cid, p); // cid is on court, so it has a starter
  };
  VB.resetWhistle = function (store, step, weServe) {
    delete store.wf[VB.whistleKey(step, weServe, store.set.serveMode)];
  };
  VB.hasWhistle = (store, step, weServe) => !!store.wf[VB.whistleKey(step, weServe, store.set.serveMode)];

  // Passers = everyone but the setter who waits for the serve behind the front zone.
  VB.passers = function (store, L) {
    const wf = VB.whistle(store, L.step, false);
    return L.court.filter(c => c !== 'S' && /** @type {Pt} */ (wf[/** @type {Starter} */ (L.starterOf(c))])[1] >= 3.5);
  };

  /* ---------- attack lanes (per rotation; 'r' = first attack after receive, 't' = transition and free ball) ---------- */
  VB.attackers = L => [
    { role: 'OH', id: L.frontOH, front: true },
    { role: 'MB', id: L.frontMB, front: true },
    { role: 'OPP', id: 'OPP', front: !L.setterFront },
    { role: 'OHb', id: L.backOH, front: false }
  ];
  const laneOk = (a, lane) => (a.front ? FRONT_LANES : BACK_LANES).includes(lane);

  VB.defaultLanes = function (store, L, ctx) {
    const oppFront = !L.setterFront;
    if (ctx !== 'r') return { OH: 'L', MB: 'C', OPP: oppFront ? 'R' : 'BR', OHb: '-' };
    const wf = VB.whistle(store, L.step, false);
    const right = /** @type {Pt} */ (wf[L.frontOH])[0] > 4.5; // he attacks from the side he passes on
    // A back-row opposite attacks from zone 1 only when he already waits on the right half.
    return { OH: right ? 'R' : 'L', MB: 'C', OPP: oppFront ? (right ? 'L' : 'R') : /** @type {Pt} */ (wf.OPP)[0] > 4.5 ? 'BR' : '-', OHb: '-' };
  };
  VB.lanes = function (store, L, ctx) {
    const def = VB.defaultLanes(store, L, ctx),
      saved = VB.openPlan(store).lanes[L.step + ctx];
    if (!saved) return def;
    const atk = VB.attackers(L),
      out = /** @type {Record<Role, LaneCode>} */ ({});
    for (const a of atk) {
      const lane = saved[a.role];
      if (!lane || !laneOk(a, lane)) return def;
      out[a.role] = lane;
    }
    const used = atk.map(a => out[a.role]).filter(l => l !== '-');
    return new Set(used).size === used.length ? out : def;
  };
  VB.setLane = function (store, L, ctx, role, lane) {
    const atk = VB.attackers(L),
      me = atk.find(a => a.role === role);
    if (!me || !laneOk(me, lane)) return false;
    const cur = VB.lanes(store, L, ctx),
      prev = cur[role];
    if (lane !== '-') for (const a of atk) if (a.role !== role && cur[a.role] === lane) cur[a.role] = prev;
    cur[role] = lane;
    VB.openPlan(store).lanes[L.step + ctx] = cur;
    return true;
  };
  VB.resetLanes = function (store, L, ctx) {
    delete VB.openPlan(store).lanes[L.step + ctx];
  };

  /* ---------- rally scripts ---------- */
  // view: { step, weServe, scenario: 'start' | 'attack' | 'free', side: 'R' | 'C' | 'L', setTo: role, passer: courtId,
  //         call: the call on screen, null = the open plan's call for the side }
  // Returns one pose per stage ({ courtId: { p, key } }; key = where a drag on that puck is saved, null = follows another spot)
  // and the ball's position at each stage.
  VB.buildScript = function (store, view) {
    const set = store.set;
    const step = VB.normStep(view.step || 0),
      weServe = !!view.weServe;
    const scenario = view.scenario === 'attack' || view.scenario === 'free' ? view.scenario : 'start';
    const side = view.side === 'C' || view.side === 'L' ? view.side : 'R';
    const L = VB.lineup(step, weServe, set);
    const slots = VB.slots(L, set);
    const call = VB.shownCall(store, side, view.call ?? null); // the script's side and pick, not the store's view
    const A = key => (VB.isCallKey(key) ? read(call.def, key) : VB.anchor(store, key));
    const put = (o, cid, p, key) => {
      o[cid] = { p: r2(p), key: key || null };
    };
    const ctx = scenario === 'start' ? 'r' : 't';
    const lanes = VB.lanes(store, L, ctx);
    const atk = VB.attackers(L);
    const laneOf = {};
    atk.forEach(a => {
      if (lanes[a.role] !== '-') laneOf[a.id] = lanes[a.role];
    });
    const hasAttack = !(scenario === 'start' && weServe);
    /** @type {Role | null} */ let hitterRole = null;
    /** @type {Id | null} */ let hitter = null;
    /** @type {LaneCode | null} */ let lane = null;
    if (hasAttack) {
      const role = view.setTo && lanes[view.setTo] && lanes[view.setTo] !== '-' ? view.setTo : 'OH';
      hitterRole = role;
      hitter = /** @type {import('../core.d.ts').Attacker} */ (atk.find(a => a.role === role)).id; // every role is one of the four attackers
      lane = lanes[role];
    }

    const bySlot = prefix => {
      const o = {};
      for (const k of SLOT_KEYS) put(o, slots[k], A(prefix + k), prefix + k);
      return o;
    };
    const moveUp = (p, minY) => [p[0] + (4.5 - p[0]) * 0.12, Math.min(p[1], Math.max(minY, p[1] - 1.0))];
    const setPose = (prev, minY) => {
      const o = {},
        taken = [];
      for (const c of L.court) {
        if (c === 'S') put(o, c, A('target'), 'target');
        else if (laneOf[c]) put(o, c, A('ap.' + laneOf[c]), 'ap.' + laneOf[c]);
        else continue;
        taken.push(o[c].p);
      }
      const crowded = p => taken.some(q => dist(q, p) < 0.95);
      const apart = p => {
        // step away from a hitter's run-up
        let q = p.slice();
        for (let i = 0; i < 3; i++)
          for (const t of taken) {
            const d = dist(q, t);
            if (d < 0.95) q = d > 1e-6 ? [t[0] + ((q[0] - t[0]) / d) * 0.95, t[1] + ((q[1] - t[1]) / d) * 0.95] : [t[0] + 0.95, t[1]];
          }
        return q;
      };
      for (const c of L.court) {
        // the others close in a little
        if (o[c]) continue;
        const up = moveUp(prev[c].p, minY);
        put(o, c, !crowded(up) ? up : !crowded(prev[c].p) ? prev[c].p : apart(up), null);
      }
      return o;
    };
    const attackPose = prev => {
      const o = {},
        k = 'cov.' + lane + '.';
      put(o, hitter, A('hit.' + lane), 'hit.' + lane);
      put(o, 'S', A(k + 'S'), k + 'S');
      const rest = /** @type {Id[]} */ (L.court.filter(c => c !== hitter && c !== 'S'));
      const open = ['1', '2', '3'];
      if (L.frontMB !== hitter) {
        put(o, L.frontMB, A(k + 'M'), k + 'M');
        rest.splice(rest.indexOf(L.frontMB), 1);
      } else open.unshift('M');
      for (const s of open) {
        // nearest player takes each remaining spot
        const q = A(k + s);
        let best = rest[0];
        for (const c of rest) if (dist(prev[c].p, q) < dist(prev[best].p, q)) best = c;
        put(o, best, q, k + s);
        rest.splice(rest.indexOf(best), 1);
      }
      return o;
    };
    // The ball is drawn at the edge of whoever plays it (net side), so it never hides a puck's label.
    const EDGE = -0.62;
    const near = (p, dy) => [p[0], p[1] + dy];
    const tgt = () => {
      const t = A('target');
      return [t[0] - 0.5, t[1] - 0.35];
    };
    const tail = prev => {
      // set, attack with coverage, back to base
      const s = setPose(prev, scenario === 'start' ? 3.6 : 3.8),
        a = attackPose(s);
      return { poses: [s, a, bySlot('base.')], ball: [tgt(), near(A('hit.' + lane), -0.55), OVER[lane].slice()], arcs: [lane === 'C' ? 0.45 : 1.0, 0.2] };
    };

    let ids,
      poses,
      ball,
      arcs,
      /** @type {Id | null} */ passer = null,
      /** @type {Id[]} */ passers = [],
      /** @type {Id | null} */ digger = null;
    if (scenario === 'start') {
      const wf = VB.whistle(store, step, weServe),
        w = {};
      for (const c of L.court) put(w, c, wf[/** @type {Starter} */ (L.starterOf(c))], 'w');
      if (weServe) {
        ids = ['whistle', 'over'];
        poses = [w, bySlot('base.')];
        ball = [near(w[L.byZone[1]].p, EDGE), [3.4, -2.4]];
        arcs = [1.0];
      } else {
        passers = VB.passers(store, L);
        passer = view.passer && view.passer !== 'S' && L.court.includes(view.passer) ? view.passer : L.liberoIn ? 'L' : L.backOH;
        const pass = {};
        for (const c of L.court) {
          if (c === 'S') put(pass, c, A('target'), 'target');
          else if (c !== passer && !passers.includes(c) && laneOf[c]) put(pass, c, A('ap.' + laneOf[c]), 'ap.' + laneOf[c]);
          else put(pass, c, w[c].p, null);
        }
        const t = tail(pass);
        ids = ['whistle', 'pass', 'set', 'attack', 'over'];
        poses = [w, pass].concat(t.poses);
        ball = [[5.0, -2.4], near(w[passer].p, EDGE)].concat(t.ball);
        arcs = [1.0, 1.0].concat(t.arcs);
      }
    } else if (scenario === 'attack') {
      const def = bySlot('def' + side + '.');
      digger = slots[side === 'R' ? 'BL' : 'BM']; // cross-court or deep middle, never the setter
      const t = tail(def);
      ids = ['base', 'block', 'dig', 'set', 'attack', 'over'];
      poses = [bySlot('base.'), def, bySlot('def' + side + '.')].concat(t.poses);
      ball = [THEIR_SET.slice(), THEIR_HIT[side].slice(), near(def[digger].p, EDGE)].concat(t.ball);
      arcs = [side === 'C' ? 0.4 : 0.9, 0.15, 0.9].concat(t.arcs);
    } else {
      const free = () => {
        const o = {};
        for (const k of SLOT_KEYS) {
          if (slots[k] === 'S') put(o, 'S', A('target'), 'target');
          else put(o, slots[k], A('free.' + k), 'free.' + k);
        }
        return o;
      };
      const f = free();
      passer = L.liberoIn ? 'L' : L.backOH;
      const t = tail(f);
      ids = ['base', 'free', 'pass', 'set', 'attack', 'over'];
      poses = [bySlot('base.'), f, free()].concat(t.poses);
      ball = [[6.6, -1.0], [5.0, -1.1], near(f[passer].p, EDGE)].concat(t.ball);
      arcs = [0.5, 1.3, 1.0].concat(t.arcs);
    }
    const bench = {};
    for (const id of L.bench) bench[id] = VB.BENCH.slice();
    return {
      L,
      scenario,
      side,
      ctx,
      slots,
      lanes,
      mode: VB.overlapMode(weServe, set.serveMode),
      checkStage: scenario === 'start' ? 0 : -1,
      stages: ids.map(id => ({ id })),
      poses,
      ball,
      arcs,
      hitter,
      hitterRole,
      lane,
      passer,
      passers,
      digger,
      bench,
      call: call.id,
      planCall: VB.planCall(store, side).id
    };
  };
}
