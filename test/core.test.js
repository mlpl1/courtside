import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import VB from '../src/core.js';

const SET = { libero: true, liberoZone: 5, serveMode: 'free', lines: true };
const STEPS = [0, 1, 2, 3, 4, 5];
const BOTH = [true, false];

/* ---------- Task 1: rotation, lineup, house rule ---------- */

test('own defence is read from the call on screen, own lanes from the open plan', () => {
  const s = VB.defaultStore();
  const L = VB.lineup(2, false, s.set);
  const callSpots = () => Object.keys(VB.shownCall(s, 'L', s.view.call).def);
  assert.equal(VB.hasOwnSpots(s, true), false);
  VB.setAnchor(s, 'defL.FM', [1.7, 0.5]);
  assert.deepEqual(callSpots(), ['defL.FM']);
  assert.equal(VB.hasOwnSpots(s), false, 'a call spot is not a team spot');
  assert.equal(VB.hasOwnSpots(s, true), true);
  VB.setLane(s, L, 't', 'OHb', 'BC');
  assert.equal(VB.hasOwnLanes(s, L, 't'), true);
  VB.addPlan(s, 'B', 1);
  VB.resetLanes(s, L, 't');
  assert.equal(VB.hasOwnLanes(s, L, 't'), false);
  VB.choosePlan(s, 'p1');
  assert.equal(VB.hasOwnLanes(s, L, 't'), true, 'the reset in plan B left plan A alone');
  VB.resetAnchors(s);
  assert.deepEqual(callSpots(), ['defL.FM'], 'a reset without the call leaves the call alone');
  VB.resetAnchors(s, undefined, true);
  assert.deepEqual(callSpots(), []);
});

test('step 0 is the starting order', () => {
  assert.deepEqual(VB.zonesAt(0), { S: 1, OH1: 2, MB1: 3, OPP: 4, OH2: 5, MB2: 6 });
});

test('each step moves every player one zone clockwise', () => {
  const next = { 2: 1, 1: 6, 6: 5, 5: 4, 4: 3, 3: 2 };
  for (const s of STEPS) {
    const a = VB.zonesAt(s),
      b = VB.zonesAt(s + 1);
    for (const id in a) assert.equal(b[id], next[a[id]], `${id} from step ${s}`);
  }
});

test('six rotations return to the start', () => {
  assert.deepEqual(VB.zonesAt(6), VB.zonesAt(0));
  assert.deepEqual(VB.zonesAt(13), VB.zonesAt(1));
});

test('rotations are named by the setter zone: 1, 6, 5, 4, 3, 2', () => {
  assert.deepEqual(
    STEPS.map(s => VB.zonesAt(s).S),
    [1, 6, 5, 4, 3, 2]
  );
  assert.deepEqual(VB.ROT_ZONES, [1, 6, 5, 4, 3, 2]);
});

test('the serving order is S, OH1, MB1, OPP, OH2, MB2', () => {
  assert.deepEqual(
    STEPS.map(s => VB.lineup(s, true, SET).server),
    ['S', 'OH1', 'MB1', 'OPP', 'OH2', 'MB2']
  );
});

test('six distinct players are on court in every rotation', () => {
  for (const s of STEPS)
    for (const w of BOTH) {
      const L = VB.lineup(s, w, SET);
      assert.equal(L.court.length, 6);
      assert.equal(new Set(L.court).size, 6);
      assert.deepEqual(Object.keys(L.byZone).map(Number).sort(), [1, 2, 3, 4, 5, 6]);
    }
});

test('house rule: the libero is in for the back-row middle, except while that middle serves', () => {
  for (const s of STEPS)
    for (const w of BOTH) {
      const L = VB.lineup(s, w, SET);
      const backMB = ['MB1', 'MB2'].find(id => [1, 5, 6].includes(L.zones[id]));
      assert.equal(L.backMB, backMB);
      if (w && L.zones[backMB] === 1) {
        assert.equal(L.mbServing, true, `S${L.zones.S} serve`);
        assert.equal(L.liberoIn, false);
        assert.equal(L.liberoFor, null);
        assert.ok(L.court.includes(backMB));
        assert.deepEqual(L.bench, ['L']);
      } else {
        assert.equal(L.mbServing, false);
        assert.equal(L.liberoIn, true);
        assert.equal(L.liberoFor, backMB);
        assert.ok(!L.court.includes(backMB));
        assert.ok(L.court.includes('L'));
        assert.deepEqual(L.bench, [backMB]);
        assert.equal(L.zoneOf('L'), L.zones[backMB]);
      }
    }
});

test('the libero never stands in a front-row zone and never serves', () => {
  for (const s of STEPS)
    for (const w of BOTH) {
      const L = VB.lineup(s, w, SET);
      if (!L.liberoIn) continue;
      assert.ok([1, 5, 6].includes(L.zoneOf('L')));
      if (w) assert.notEqual(L.byZone[1], 'L');
    }
});

test('a middle serves only in S5 and S2', () => {
  const serving = STEPS.filter(s => VB.lineup(s, true, SET).mbServing).map(s => VB.zonesAt(s).S);
  assert.deepEqual(serving, [5, 2]);
  assert.equal(
    STEPS.some(s => VB.lineup(s, false, SET).mbServing),
    false
  );
});

test('with the libero switched off both middles stay on court and nobody is benched', () => {
  for (const s of STEPS)
    for (const w of BOTH) {
      const L = VB.lineup(s, w, { ...SET, libero: false });
      assert.equal(L.liberoIn, false);
      assert.ok(L.court.includes('MB1') && L.court.includes('MB2'));
      assert.deepEqual(L.bench, []);
    }
});

test('lineup names the role groups used by formations', () => {
  const L = VB.lineup(3, false, SET); // S4: S4 OH1-5 MB1-6 OPP-1 OH2-2 MB2-3
  assert.equal(L.setterFront, true);
  assert.equal(L.frontOH, 'OH2');
  assert.equal(L.backOH, 'OH1');
  assert.equal(L.frontMB, 'MB2');
  assert.equal(L.backMB, 'MB1');
  assert.equal(L.starterOf('L'), 'MB1');
  assert.equal(L.starterOf('OH1'), 'OH1');
  assert.equal(L.roleOf('L'), 'L');
  assert.equal(L.roleOf('OH2'), 'OH');
  assert.equal(L.roleOf('MB2'), 'MB');
  assert.equal(L.zoneOf('OPP'), 1);
  assert.equal(L.isFront('OH2'), true);
  assert.equal(L.isFront('L'), false);
});

/* ---------- Task 2: feet overlap check and legal region ---------- */

// A formation that is clear everywhere: front row y 1.5, back row y 6.5, columns x 1.5 / 4.5 / 7.5.
const GRID = { 4: [1.5, 1.5], 3: [4.5, 1.5], 2: [7.5, 1.5], 5: [1.5, 6.5], 6: [4.5, 6.5], 1: [7.5, 6.5] };
function gridPos(L, tweak) {
  const pos = {};
  for (const z in GRID) pos[L.byZone[z]] = GRID[z].slice();
  for (const z in tweak || {}) pos[L.byZone[z]] = tweak[z].slice();
  return pos;
}
const pairOf = (res, a, b) => res.pairs.find(p => p.a === a && p.b === b);

test('feet constants match the design: foot 0.30 m, stance 0.46 m', () => {
  assert.equal(VB.FOOT.len, 0.3);
  assert.equal(VB.FOOT.stance, 0.46);
  assert.deepEqual(VB.COL_PAIRS, [
    [4, 5],
    [3, 6],
    [2, 1]
  ]);
  assert.deepEqual(VB.ROW_PAIRS, [
    [4, 3],
    [3, 2],
    [4, 2],
    [5, 6],
    [6, 1],
    [5, 1]
  ]);
});

test('a clear grid has nine clear pairs for the receiving team', () => {
  const L = VB.lineup(0, false, SET);
  const res = VB.checkOverlap(L, gridPos(L), 'recv');
  assert.equal(res.applies, true);
  assert.equal(res.soft, false);
  assert.equal(res.pairs.length, 9);
  assert.ok(res.pairs.every(p => p.state === 'clear'));
  assert.equal(res.worst, 'clear');
});

test('front/back: a back-row player is at fault only when both feet are ahead of the front player (more than a foot length)', () => {
  const L = VB.lineup(0, false, SET);
  const state = backY => pairOf(VB.checkOverlap(L, gridPos(L, { 2: [7.5, 2.0], 1: [7.5, backY] }), 'recv'), 2, 1).state;
  assert.equal(state(1.69), 'fault'); // d = -0.31
  assert.equal(state(1.7), 'level'); // d = -0.30: heel level with the front player's toes
  assert.equal(state(2.0), 'level'); // same line
  assert.equal(state(2.29), 'level'); // d = 0.29: feet still overlap in depth
  assert.equal(state(2.3), 'clear'); // d = 0.30
});

test('left/right: a player is at fault only when both feet are past the other player (more than a stance width)', () => {
  const L = VB.lineup(0, false, SET);
  const state = leftX => pairOf(VB.checkOverlap(L, gridPos(L, { 4: [leftX, 1.5], 3: [4.5, 1.5] }), 'recv'), 4, 3).state;
  assert.equal(state(4.97), 'fault'); // d = -0.47
  assert.equal(state(4.96), 'level'); // d = -0.46
  assert.equal(state(4.5), 'level');
  assert.equal(state(4.05), 'level'); // d = 0.45
  assert.equal(state(4.04), 'clear'); // d = 0.46
});

test('rule 7.4.3.2 compares a side player with every other player of the row, so 4-2 and 5-1 count', () => {
  const L = VB.lineup(0, false, SET);
  const res = VB.checkOverlap(L, gridPos(L, { 4: [5.4, 1.5], 3: [5.0, 1.5], 2: [4.6, 1.5], 1: [7.5, 6.5] }), 'recv');
  assert.equal(pairOf(res, 4, 3).state, 'level');
  assert.equal(pairOf(res, 3, 2).state, 'level');
  assert.equal(pairOf(res, 4, 2).state, 'fault');
  assert.equal(res.worst, 'fault');
});

test('the receiving team has no exempt player', () => {
  const L = VB.lineup(0, false, SET);
  const res = VB.checkOverlap(L, gridPos(L, { 1: [7.5, 0.8] }), 'recv'); // zone 1 well ahead of zone 2
  assert.equal(pairOf(res, 2, 1).state, 'fault');
});

test('pre-2025 rule on our serve: checked, the server is exempt', () => {
  const L = VB.lineup(0, true, SET);
  const res = VB.checkOverlap(L, gridPos(L, { 1: [2.0, 9.8] }), 'old');
  assert.equal(res.applies, true);
  assert.equal(res.soft, false);
  assert.equal(res.pairs.length, 6);
  assert.ok(res.pairs.every(p => p.a !== 1 && p.b !== 1));
  assert.equal(res.worst, 'clear');
});

test('2025-28 rule on our serve: free mode does not check, order mode checks as a neutral reminder', () => {
  const L = VB.lineup(0, true, SET);
  const swapped = gridPos(L, { 4: [7.5, 1.5], 2: [1.5, 1.5] });
  const free = VB.checkOverlap(L, swapped, 'free');
  assert.equal(free.applies, false);
  assert.deepEqual(free.pairs, []);
  assert.equal(free.worst, null);
  const order = VB.checkOverlap(L, swapped, 'order');
  assert.equal(order.applies, true);
  assert.equal(order.soft, true);
  assert.equal(order.worst, 'fault');
});

test('overlapMode picks the check from who serves and the serve setting', () => {
  assert.equal(VB.overlapMode(false, 'free'), 'recv');
  assert.equal(VB.overlapMode(false, 'old'), 'recv');
  assert.equal(VB.overlapMode(true, 'free'), 'free');
  assert.equal(VB.overlapMode(true, 'order'), 'order');
  assert.equal(VB.overlapMode(true, 'old'), 'old');
});

// Deterministic pseudo-random numbers for property tests.
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const inside = (r, p, m = 0) => !!r && p[0] >= r.x0 + m && p[0] <= r.x1 - m && p[1] >= r.y0 + m && p[1] <= r.y1 - m;
const outside = (r, p, m = 0) => !r || p[0] < r.x0 - m || p[0] > r.x1 + m || p[1] < r.y0 - m || p[1] > r.y1 + m;

test('the shaded region agrees with the check: clear inside the inner box, level in the band, fault outside', () => {
  const rnd = rng(42);
  for (const s of STEPS) {
    const L = VB.lineup(s, false, SET);
    const base = gridPos(L);
    for (const cid of L.court) {
      const reg = VB.legalRegion(L, base, cid, 'recv');
      assert.equal(reg.zone, 'court');
      assert.ok(inside(reg.legal, base[cid]), `${cid} own spot is legal`);
      assert.ok(inside(reg.clear, base[cid]), `${cid} own spot is clear`);
      const z = L.zoneOf(cid);
      for (let i = 0; i < 150; i++) {
        const p = [0.3 + rnd() * 8.4, 0.2 + rnd() * 8.6];
        const mine = VB.checkOverlap(L, { ...base, [cid]: p }, 'recv').pairs.filter(q => q.a === z || q.b === z);
        const states = mine.map(q => q.state);
        if (inside(reg.clear, p, 0.001))
          assert.ok(
            states.every(x => x === 'clear'),
            `${cid} clear at ${p}`
          );
        else if (inside(reg.legal, p, 0.001) && outside(reg.clear, p, 0.001))
          assert.ok(!states.includes('fault') && states.includes('level'), `${cid} level at ${p}`);
        else if (outside(reg.legal, p, 0.001)) assert.ok(states.includes('fault'), `${cid} fault at ${p}`);
      }
    }
  }
});

test('on our serve the server may stand only in the service zone; in free mode the others get the whole court', () => {
  const L = VB.lineup(0, true, SET);
  const base = gridPos(L, { 1: [7.4, 9.8] });
  for (const mode of ['free', 'order', 'old']) {
    const reg = VB.legalRegion(L, base, L.byZone[1], mode);
    assert.equal(reg.zone, 'service');
    assert.ok(reg.legal.y0 > 9 && reg.legal.x0 >= 0 && reg.legal.x1 <= 9);
  }
  const free = VB.legalRegion(L, base, L.byZone[4], 'free');
  assert.equal(free.free, true);
  assert.ok(free.legal.x0 < 0.3 && free.legal.x1 > 8.7 && free.legal.y0 < 0.2 && free.legal.y1 > 8.8);
  const old = VB.legalRegion(L, base, L.byZone[2], 'old'); // zone 2 is not tied to the exempt server
  assert.ok(old.legal.y1 > 8.8);
});

test('at the whistle pucks are kept inside the court, and the server behind the end line', () => {
  const recv = VB.lineup(0, false, SET);
  assert.deepEqual(VB.clampWhistle(recv, 'S', [9.9, 9.9]), [8.77, 8.85]);
  assert.deepEqual(VB.clampWhistle(recv, 'OPP', [-1, -1]), [0.23, 0.15]);
  const serve = VB.lineup(0, true, SET);
  const p = VB.clampWhistle(serve, 'S', [4.0, 5.0]);
  assert.equal(p[0], 4.0);
  assert.ok(p[1] > 9.15);
  assert.deepEqual(VB.clampWhistle(serve, 'OPP', [4.0, 9.9]), [4.0, 8.85]);
});

/* ---------- Task 3: formations, anchors, lanes, rally scripts ---------- */

const mkStore = () => VB.defaultStore();
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const courtPos = (L, wf) => {
  const pos = {};
  for (const cid of L.court) pos[cid] = wf[L.starterOf(cid)];
  return pos;
};
const minGap = pos => {
  const ids = Object.keys(pos);
  let m = Infinity;
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) m = Math.min(m, dist(pos[ids[i]], pos[ids[j]]));
  return m;
};
const inCourt = p => p[0] >= 0.23 && p[0] <= 8.77 && p[1] >= 0.15 && p[1] <= 8.85;
const inService = p => p[0] >= 0.23 && p[0] <= 8.77 && p[1] >= VB.SERVICE.y0 && p[1] <= VB.SERVICE.y1;

test('all six default receive formations are clear by a wide margin, inside the court and uncrowded', () => {
  const store = mkStore();
  for (const s of STEPS) {
    const L = VB.lineup(s, false, store.set);
    const pos = courtPos(L, VB.whistle(store, s, false));
    const res = VB.checkOverlap(L, pos, 'recv');
    assert.equal(res.pairs.length, 9);
    for (const p of res.pairs) {
      assert.equal(p.state, 'clear', `S${L.zones.S} receive ${p.A}-${p.B}`);
      assert.ok(p.d >= (p.kind === 'col' ? 0.5 : 0.8) - 1e-9, `S${L.zones.S} receive margin ${p.A}-${p.B} ${p.d}`);
    }
    for (const cid of L.court) assert.ok(inCourt(pos[cid]), `S${L.zones.S} ${cid} inside`);
    assert.ok(minGap(pos) >= 0.9, `S${L.zones.S} receive gap ${minGap(pos)}`);
  }
});

test('default serving formations: rotation order is clear under the pre-2025 rule, free start stands on the defence spots', () => {
  for (const s of STEPS) {
    for (const mode of ['old', 'order', 'free']) {
      const store = mkStore();
      store.set.serveMode = mode;
      const L = VB.lineup(s, true, store.set);
      const pos = courtPos(L, VB.whistle(store, s, true));
      const server = L.byZone[1];
      assert.ok(inService(pos[server]), `S${L.zones.S} ${mode} server in the service zone`);
      for (const cid of L.court) if (cid !== server) assert.ok(inCourt(pos[cid]), `S${L.zones.S} ${mode} ${cid} inside`);
      assert.ok(minGap(pos) >= 0.9, `S${L.zones.S} ${mode} gap`);
      if (mode !== 'free') {
        const res = VB.checkOverlap(L, pos, 'old');
        assert.ok(
          res.pairs.every(p => p.state === 'clear' && p.d >= 0.8),
          `S${L.zones.S} ${mode} order clear`
        );
      } else {
        const slots = VB.slots(L, store.set);
        for (const k in slots) if (slots[k] !== server) assert.deepEqual(pos[slots[k]], VB.anchor(store, 'base.' + k));
      }
    }
  }
});

test('the default receive uses four passers: both outsides, the opposite and the libero', () => {
  const store = mkStore();
  for (const s of STEPS) {
    const L = VB.lineup(s, false, store.set);
    assert.deepEqual(VB.passers(store, L).slice().sort(), ['L', 'OH1', 'OH2', 'OPP']);
  }
});

test('whistle formations are saved per rotation and serve/receive, by starter, and clamped', () => {
  const store = mkStore();
  const L = VB.lineup(3, false, store.set); // S4 receive: libero is in for MB1 in zone 6
  VB.setWhistle(store, L, 'L', [4.2, 7.0]);
  VB.setWhistle(store, L, 'OPP', [12, 12]);
  const wf = VB.whistle(store, 3, false);
  assert.deepEqual(wf.MB1, [4.2, 7.0]);
  assert.deepEqual(wf.OPP, [8.77, 8.85]);
  assert.deepEqual(VB.whistle(store, 2, false).MB1, VB.defaultWhistle(2, false, 'free', store.set).MB1);
  assert.deepEqual(VB.whistle(store, 3, true).MB1, VB.defaultWhistle(3, true, 'free', store.set).MB1);
  assert.equal(VB.whistleKey(3, false, 'free'), '3r');
  assert.equal(VB.whistleKey(3, true, 'free'), '3sB');
  assert.equal(VB.whistleKey(3, true, 'order'), '3sO');
  assert.equal(VB.whistleKey(3, true, 'old'), '3sO');
  VB.resetWhistle(store, 3, false);
  assert.deepEqual(VB.whistle(store, 3, false), VB.defaultWhistle(3, false, 'free', store.set));
});

test('defence slots: libero zone 5, back-row outside zone 6, setter or opposite zone 1', () => {
  const store = mkStore();
  let sl = VB.slots(VB.lineup(0, false, store.set), store.set); // S1: setter back
  assert.deepEqual(sl, { FL: 'OH1', FM: 'MB1', FR: 'OPP', BL: 'L', BM: 'OH2', BR: 'S' });
  sl = VB.slots(VB.lineup(3, false, store.set), store.set); // S4: setter front
  assert.deepEqual(sl, { FL: 'OH2', FM: 'MB2', FR: 'S', BL: 'L', BM: 'OH1', BR: 'OPP' });
});

test('house rule in defence: a serving middle takes zone 5 and the back-row outside zone 6', () => {
  const store = mkStore();
  assert.deepEqual(VB.slots(VB.lineup(2, true, store.set), store.set), { FL: 'OH2', FM: 'MB2', FR: 'OPP', BL: 'MB1', BM: 'OH1', BR: 'S' });
  assert.deepEqual(VB.slots(VB.lineup(5, true, store.set), store.set), { FL: 'OH1', FM: 'MB1', FR: 'S', BL: 'MB2', BM: 'OH2', BR: 'OPP' });
  store.set.liberoZone = 6; // other teams: libero 6, outside 5
  assert.deepEqual(VB.slots(VB.lineup(0, false, store.set), store.set), { FL: 'OH1', FM: 'MB1', FR: 'OPP', BL: 'OH2', BM: 'L', BR: 'S' });
  assert.deepEqual(VB.slots(VB.lineup(2, true, store.set), store.set), { FL: 'OH2', FM: 'MB2', FR: 'OPP', BL: 'MB1', BM: 'OH1', BR: 'S' });
});

test('front-row slots never hold a back-row player or the libero', () => {
  const store = mkStore();
  for (const s of STEPS)
    for (const w of BOTH) {
      const L = VB.lineup(s, w, store.set),
        sl = VB.slots(L, store.set);
      for (const k of ['FL', 'FM', 'FR']) assert.ok(L.isFront(sl[k]) && sl[k] !== 'L', `S${L.zones.S} ${k} ${sl[k]}`);
      for (const k of ['BL', 'BM', 'BR']) assert.ok(!L.isFront(sl[k]));
      assert.equal(new Set(Object.values(sl)).size, 6);
    }
});

test('default attack lanes: on receive the front-row outside attacks from the side he passes on', () => {
  const store = mkStore();
  const lanes = (s, ctx) => VB.lanes(store, VB.lineup(s, false, store.set), ctx);
  assert.deepEqual(lanes(0, 'r'), { OH: 'R', MB: 'C', OPP: 'L', OHb: '-' }); // S1
  assert.deepEqual(lanes(3, 'r'), { OH: 'R', MB: 'C', OPP: 'BR', OHb: '-' }); // S4
  assert.deepEqual(lanes(1, 'r'), { OH: 'L', MB: 'C', OPP: 'R', OHb: '-' }); // S6
  assert.deepEqual(lanes(4, 'r'), { OH: 'L', MB: 'C', OPP: 'BR', OHb: '-' }); // S3
  assert.deepEqual(lanes(5, 'r'), { OH: 'L', MB: 'C', OPP: '-', OHb: '-' }); // S2: the opposite waits far left, too far to attack from zone 1
  assert.deepEqual(lanes(2, 'r'), { OH: 'L', MB: 'C', OPP: 'R', OHb: '-' }); // S5
  assert.deepEqual(lanes(0, 't'), { OH: 'L', MB: 'C', OPP: 'R', OHb: '-' });
  assert.deepEqual(lanes(3, 't'), { OH: 'L', MB: 'C', OPP: 'BR', OHb: '-' });
});

test('the default receive lane follows the outside when his whistle spot is moved to the left', () => {
  const store = mkStore();
  const L = VB.lineup(3, false, store.set); // S4: OH2 front, passes right
  VB.setWhistle(store, L, 'OH2', [5.6, 5.2]);
  assert.equal(VB.lanes(store, L, 'r').OH, 'R');
  VB.setWhistle(store, L, 'OH2', [4.2, 5.2]);
  assert.equal(VB.lanes(store, L, 'r').OH, 'L');
});

test('choosing a lane that a teammate holds swaps the two, per rotation and context', () => {
  const store = mkStore();
  const L = VB.lineup(0, false, store.set);
  assert.equal(VB.setLane(store, L, 'r', 'OH', 'L'), true);
  assert.deepEqual(VB.lanes(store, L, 'r'), { OH: 'L', MB: 'C', OPP: 'R', OHb: '-' });
  assert.deepEqual(VB.lanes(store, L, 't'), { OH: 'L', MB: 'C', OPP: 'R', OHb: '-' });
  assert.deepEqual(VB.lanes(store, VB.lineup(3, false, store.set), 'r').OH, 'R'); // other rotations untouched
  assert.equal(VB.setLane(store, L, 'r', 'OH', 'BR'), false); // a front-row player has no back-row lane
  assert.equal(VB.setLane(store, L, 'r', 'OHb', 'BC'), true);
  assert.equal(VB.lanes(store, L, 'r').OHb, 'BC');
  const L4 = VB.lineup(3, false, store.set);
  assert.equal(VB.setLane(store, L4, 'r', 'OHb', 'BR'), true); // takes the opposite's back-row lane
  assert.deepEqual(VB.lanes(store, L4, 'r'), { OH: 'R', MB: 'C', OPP: '-', OHb: 'BR' });
});

const VIEWS = [];
for (const step of STEPS)
  for (const weServe of BOTH) {
    VIEWS.push({ step, weServe, scenario: 'start', side: 'R', setTo: 'OH' });
    for (const side of ['R', 'C', 'L']) for (const setTo of ['OH', 'MB', 'OPP', 'OHb']) VIEWS.push({ step, weServe, scenario: 'attack', side, setTo });
    for (const setTo of ['OH', 'MB', 'OPP', 'OHb']) {
      VIEWS.push({ step, weServe, scenario: 'free', side: 'R', setTo });
      if (!weServe) VIEWS.push({ step, weServe, scenario: 'start', side: 'R', setTo });
    }
  }
const stageIds = sc => sc.stages.map(s => s.id);
const at = (sc, id) => sc.poses[stageIds(sc).lastIndexOf(id)];

test('every rally script has the expected stages', () => {
  const store = mkStore();
  const ids = v => stageIds(VB.buildScript(store, v));
  assert.deepEqual(ids({ step: 0, weServe: false, scenario: 'start' }), ['whistle', 'pass', 'set', 'attack', 'over']);
  assert.deepEqual(ids({ step: 0, weServe: true, scenario: 'start' }), ['whistle', 'over']);
  assert.deepEqual(ids({ step: 0, weServe: true, scenario: 'attack', side: 'R' }), ['base', 'block', 'dig', 'set', 'attack', 'over']);
  assert.deepEqual(ids({ step: 0, weServe: false, scenario: 'free' }), ['base', 'free', 'pass', 'set', 'attack', 'over']);
});

test('every stage of every script places exactly the six players on court, inside the view, without collisions', () => {
  const store = mkStore();
  for (const v of VIEWS) {
    const sc = VB.buildScript(store, v),
      tag = JSON.stringify(v);
    assert.equal(sc.poses.length, sc.stages.length);
    assert.equal(sc.ball.length, sc.stages.length);
    assert.equal(sc.arcs.length, sc.stages.length - 1);
    sc.poses.forEach((pose, i) => {
      assert.deepEqual(Object.keys(pose).sort(), sc.L.court.slice().sort(), tag);
      const pos = {};
      for (const cid in pose) {
        const p = pose[cid].p;
        assert.ok(Number.isFinite(p[0]) && Number.isFinite(p[1]), tag);
        assert.ok(p[0] >= VB.VIEW.x0 && p[0] <= VB.VIEW.x1 && p[1] >= 0 && p[1] <= VB.VIEW.y1, `${tag} ${cid} ${p}`);
        pos[cid] = p;
      }
      assert.ok(minGap(pos) >= 0.5, `${tag} stage ${sc.stages[i].id} gap ${minGap(pos)}`);
    });
    for (const b of sc.ball) assert.ok(b[0] >= 0 && b[0] <= 9 && b[1] >= -2.5 && b[1] <= 10.5, `${tag} ball ${b}`);
  }
});

test('scripts end in base defence, with the setter at the target for the set and the hitter on his lane', () => {
  const store = mkStore();
  for (const v of VIEWS) {
    const sc = VB.buildScript(store, v),
      tag = JSON.stringify(v);
    const slots = VB.slots(sc.L, store.set);
    const last = sc.poses[sc.poses.length - 1];
    for (const k in slots) assert.deepEqual(last[slots[k]].p, VB.anchor(store, 'base.' + k), tag);
    if (!stageIds(sc).includes('set')) {
      assert.equal(sc.hitter, null);
      continue;
    }
    assert.deepEqual(at(sc, 'set').S.p, VB.anchor(store, 'target'), tag);
    assert.ok(sc.hitter && sc.hitter !== 'L' && sc.hitter !== 'S', tag);
    assert.deepEqual(at(sc, 'attack')[sc.hitter].p, VB.anchor(store, 'hit.' + sc.lane), tag);
    assert.deepEqual(at(sc, 'set')[sc.hitter].p, VB.anchor(store, 'ap.' + sc.lane), tag);
    if (!sc.L.isFront(sc.hitter)) assert.ok(at(sc, 'attack')[sc.hitter].p[1] >= 3.2, `${tag} back-row attack behind the 3 m line`);
    else assert.ok(['L', 'C', 'R'].includes(sc.lane), tag);
  }
});

test('the ball never sits on top of a puck label: it is drawn at the edge of the player who plays it', () => {
  const store = mkStore();
  for (const v of VIEWS) {
    const sc = VB.buildScript(store, v);
    sc.ball.forEach((b, i) => {
      for (const cid in sc.poses[i]) assert.ok(dist(b, sc.poses[i][cid].p) >= 0.5, `${JSON.stringify(v)} stage ${sc.stages[i].id} ball on ${cid}`);
    });
  }
});

test('set-to falls back to the front-row outside when the chosen player has no lane', () => {
  const store = mkStore();
  const sc = VB.buildScript(store, { step: 0, weServe: false, scenario: 'start', setTo: 'OHb' });
  assert.equal(sc.hitterRole, 'OH');
  assert.equal(sc.hitter, 'OH1');
  assert.equal(sc.lane, 'R');
  VB.setLane(store, sc.L, 'r', 'OHb', 'BC');
  const pipe = VB.buildScript(store, { step: 0, weServe: false, scenario: 'start', setTo: 'OHb' });
  assert.equal(pipe.hitter, 'OH2');
  assert.equal(pipe.lane, 'BC');
});

test('receive: the serve goes to the libero by default, passers hold their whistle spot, the setter runs to the target', () => {
  const store = mkStore();
  for (const s of STEPS) {
    const sc = VB.buildScript(store, { step: s, weServe: false, scenario: 'start' });
    const w = at(sc, 'whistle'),
      pass = at(sc, 'pass');
    assert.equal(sc.passer, 'L');
    assert.equal(sc.mode, 'recv');
    assert.equal(sc.checkStage, 0);
    for (const cid of sc.passers) {
      assert.deepEqual(pass[cid].p, w[cid].p);
      assert.equal(pass[cid].key, null);
    }
    assert.deepEqual(pass.S.p, VB.anchor(store, 'target'));
    assert.ok(dist(sc.ball[1], w.L.p) < 0.75 && sc.ball[1][1] < w.L.p[1] - 0.5, 'the ball arrives in front of the passer, clear of the puck label');
    for (const cid in w) assert.equal(w[cid].key, 'w');
  }
  const short = VB.buildScript(store, { step: 0, weServe: false, scenario: 'start', passer: 'MB1' });
  assert.equal(short.passer, 'MB1'); // a short serve taken by the middle
  assert.deepEqual(at(short, 'pass').MB1.p, at(short, 'whistle').MB1.p);
  assert.equal(VB.buildScript(store, { step: 0, weServe: false, scenario: 'start', passer: 'S' }).passer, 'L');
});

test('they attack: block and defence by side, a dig that never falls to the setter, then transition', () => {
  const store = mkStore();
  for (const s of STEPS)
    for (const w of BOTH)
      for (const side of ['R', 'C', 'L']) {
        const sc = VB.buildScript(store, { step: s, weServe: w, scenario: 'attack', side, setTo: 'OH' });
        const slots = VB.slots(sc.L, store.set);
        const block = at(sc, 'block');
        for (const k in slots) {
          assert.deepEqual(block[slots[k]].p, VB.anchor(store, `def${side}.${k}`));
          assert.equal(block[slots[k]].key, `def${side}.${k}`);
        }
        assert.notEqual(sc.digger, 'S');
        assert.ok(!sc.L.isFront(sc.digger));
        assert.ok(dist(sc.ball[2], at(sc, 'dig')[sc.digger].p) < 0.75);
        assert.equal(sc.lane, 'L');
        assert.equal(sc.checkStage, -1);
      }
});

test('our serve: in free mode nobody but the server moves after the whistle', () => {
  const store = mkStore();
  for (const s of STEPS) {
    const sc = VB.buildScript(store, { step: s, weServe: true, scenario: 'start' });
    assert.equal(sc.mode, 'free');
    const server = sc.L.byZone[1];
    for (const cid of sc.L.court) if (cid !== server) assert.deepEqual(sc.poses[0][cid].p, sc.poses[1][cid].p);
    assert.ok(sc.poses[0][server].p[1] > 9);
    assert.ok(dist(sc.ball[0], sc.poses[0][server].p) < 0.75);
  }
});

test('house rule in the script: the serving middle defends zone 5 and the libero waits on the bench', () => {
  const store = mkStore();
  const sc = VB.buildScript(store, { step: 2, weServe: true, scenario: 'start' }); // S5: MB1 serves
  const over = at(sc, 'over');
  assert.deepEqual(over.MB1.p, VB.anchor(store, 'base.BL'));
  assert.deepEqual(over.OH1.p, VB.anchor(store, 'base.BM'));
  assert.ok(!('L' in over));
  assert.deepEqual(Object.keys(sc.bench), ['L']);
  const recv = VB.buildScript(store, { step: 2, weServe: false, scenario: 'start' }); // serve lost: libero in for MB1
  assert.ok('L' in at(recv, 'whistle') && !('MB1' in at(recv, 'whistle')));
  assert.deepEqual(Object.keys(recv.bench), ['MB1']);
});

test('a spot dragged after the whistle is saved by role and shows in every rotation', () => {
  const store = mkStore();
  VB.setAnchor(store, 'base.BL', [2.0, 7.2]);
  for (const s of STEPS)
    for (const w of BOTH) {
      const sc = VB.buildScript(store, { step: s, weServe: w, scenario: 'start' });
      const slots = VB.slots(sc.L, store.set);
      assert.deepEqual(at(sc, 'over')[slots.BL].p, [2.0, 7.2]);
    }
  VB.resetAnchors(store, 'base.');
  assert.deepEqual(VB.anchor(store, 'base.BL'), VB.ANCHORS['base.BL']);
});

/* ---------- Task 5: saved state, setup code, quiz ---------- */

test('the default store is valid, and sanitising it changes nothing', () => {
  const store = VB.defaultStore();
  assert.equal(store.set.serveMode, 'free');
  assert.equal(store.set.liberoZone, 5);
  assert.equal(store.match.us, 0);
  assert.deepEqual(VB.sanitizeStore(JSON.parse(JSON.stringify(store))), store);
});

test('sanitising survives anything storage can hand back', () => {
  const def = VB.defaultStore();
  for (const junk of [
    undefined,
    null,
    42,
    'text',
    [],
    { v: 99 },
    { names: 7, set: 'x', wf: [], pat: null, lanes: 3, match: 'no', view: [] },
    { set: { serveMode: 'nope', liberoZone: 9, libero: 'yes', target: 21 }, match: { step: 17, us: -4, them: 'a', log: 'x', hist: {} } }
  ]) {
    assert.deepEqual(VB.sanitizeStore(junk), def);
  }
});

test('sanitising keeps valid saved data and repairs the rest', () => {
  const SNAP = JSON.stringify({ step: 4, weServe: false, us: 7, them: 8, sets: { us: 1, them: 0 }, n: 15, logLen: 0 });
  const s = VB.sanitizeStore({
    lang: 'it',
    names: { S: '  Marta  ', OH1: '<img src=x onerror=alert(1)>', MB1: '', OPP: 12, ZZ: 'ghost', L: '🏐🏐🏐🏐🏐🏐🏐🏐🏐🏐🏐🏐🏐🏐🏐🏐' },
    set: { serveMode: 'order', liberoZone: 6, libero: false, lines: false, target: 15 },
    wf: { '3r': { OH2: [4.2, 5.2], OPP: [99, 99], S: ['a', 1], XX: [1, 1] }, '9r': { S: [1, 1] }, '0sO': { S: [4.0, 2.0] }, bad: 1 },
    pat: { 'base.BL': [2, 7.2], 'hit.BR': [7.5, 1.0], nope: [1, 1], target: 'x' },
    lanes: { '0r': { OH: 'L', MB: 'C', OPP: 'R', OHb: '-' }, '1r': { OH: 'Q' }, zz: {} },
    match: {
      step: 4,
      weServe: false,
      us: 7,
      them: 9,
      target: 25,
      sets: { us: 1, them: 0 },
      n: 16,
      log: [{ n: 16, us: 7, them: 9, code: 'their', step: 4, rot: 3, server: 'OH2', libero: null, libFor: 'MB1' }, { code: 'hack' }],
      hist: [SNAP, '{"step":4}', 5, 'not json']
    },
    view: { scenario: 'attack', side: 'L', setTo: 'MB', passer: 'OH1' }
  });
  assert.equal(s.lang, 'it');
  assert.deepEqual(s.names, { S: 'Marta', OH1: '<img src=x one', L: '🏐'.repeat(14) });
  assert.deepEqual(s.set, { serveMode: 'order', liberoZone: 6, libero: false, lines: false }); // an old saved target is dropped
  assert.deepEqual(s.wf, { '3r': { OH2: [4.2, 5.2], OPP: [8.77, 8.85] }, '0sO': { S: [4.0, 9.17] } });
  assert.deepEqual(s.pat, { 'base.BL': [2, 7.2], 'hit.BR': [7.5, 3.2] });
  assert.deepEqual(VB.openPlan(s).lanes, { '0r': { OH: 'L', MB: 'C', OPP: 'R', OHb: '-' } });
  assert.equal(s.match.step, 4);
  assert.equal(s.match.us, 7);
  assert.equal(s.match.log.length, 1);
  assert.deepEqual(s.match.hist, [SNAP]); // only complete snapshots are kept, so undo cannot corrupt the score
  assert.deepEqual(s.view, { scenario: 'attack', side: 'L', setTo: 'MB', passer: 'OH1', call: null }); // a store saved before calls shows the plan's
});

test('an undo step that points past the saved log is dropped, so undo cannot leave holes in it', () => {
  const m = VB.newMatch({});
  VB.rally(m, true, SET);
  const raw = JSON.parse(JSON.stringify({ match: m }));
  raw.match.log.push({ bogus: true }); // damaged: dropped by sanitising, so the log keeps 1 entry
  const snap = (logLen, n) => JSON.stringify({ step: 0, weServe: true, us: 1, them: 0, sets: { us: 0, them: 0 }, n, logLen });
  raw.match.hist.push(snap(5, 1), snap(1, 9), snap(1, 1));
  const s = VB.sanitizeStore(raw);
  assert.deepEqual(
    s.match.hist.map(h => JSON.parse(h).logLen),
    [0, 1],
    'logLen 5 and n 9 point past the match'
  );
  while (VB.undo(s.match)) for (let i = 0; i < s.match.log.length; i++) assert.ok(i in s.match.log, 'no hole at ' + i);
});

function randomSetup(rnd) {
  const store = VB.defaultStore();
  const pool = ['Marta', 'Gió', 'Łukasz', "O'Neil", '<b>x</b>', '🏐Ale', 'Anna-Maria', 'Zoë', '李', ''];
  for (const id of VB.IDS) {
    const n = pool[Math.floor(rnd() * pool.length)];
    if (n) store.names[id] = n;
  }
  store.set.serveMode = ['free', 'order', 'old'][Math.floor(rnd() * 3)];
  store.set.liberoZone = rnd() < 0.5 ? 5 : 6;
  store.set.libero = rnd() < 0.8;
  for (let i = 0; i < 8; i++) {
    const L = VB.lineup(Math.floor(rnd() * 6), rnd() < 0.5, store.set);
    VB.setWhistle(store, L, L.court[Math.floor(rnd() * 6)], [rnd() * 9, rnd() * 10.5]);
  }
  const keys = Object.keys(VB.ANCHORS);
  for (let i = 0; i < 6; i++) VB.setAnchor(store, keys[Math.floor(rnd() * keys.length)], [rnd() * 9, rnd() * 9]);
  for (let i = 0; i < 4; i++) {
    const L = VB.lineup(Math.floor(rnd() * 6), false, store.set);
    VB.setLane(store, L, rnd() < 0.5 ? 'r' : 't', ['OH', 'MB', 'OPP', 'OHb'][Math.floor(rnd() * 4)], ['L', 'C', 'R', 'BC', 'BR', '-'][Math.floor(rnd() * 6)]);
  }
  const defKeys = keys.filter(k => VB.isCallKey(k));
  for (let extra = Math.floor(rnd() * 4); extra > 0; extra--) {
    VB.addCall(store, ['', '0', 'Diagonal', '1 ✓'][Math.floor(rnd() * 4)], Math.floor(rnd() * 20000));
    if (rnd() < 0.5) VB.setCallNote(store, store.view.call, ['the block takes the line', 'BR covers the cross 李'][Math.floor(rnd() * 2)]);
    for (let i = 0; i < 3; i++) VB.setAnchor(store, defKeys[Math.floor(rnd() * defKeys.length)], [rnd() * 9, rnd() * 9]);
  }
  store.view.call = null;
  for (let extra = Math.floor(rnd() * 4); extra > 0; extra--) {
    VB.addPlan(store, ['', 'B', 'Tip coverage', '李 ✓'][Math.floor(rnd() * 4)], Math.floor(rnd() * 20000));
    for (const side of ['R', 'C', 'L']) if (rnd() < 0.5) VB.useCall(store, side, store.calls[Math.floor(rnd() * store.calls.length)].id);
    const L = VB.lineup(Math.floor(rnd() * 6), false, store.set);
    VB.setLane(store, L, rnd() < 0.5 ? 'r' : 't', 'MB', ['L', 'C', 'R', 'BC', 'BR', '-'][Math.floor(rnd() * 6)]);
  }
  VB.choosePlan(store, store.plans[Math.floor(rnd() * store.plans.length)].id);
  return store;
}
const setupOf = s => ({
  names: s.names,
  set: { serveMode: s.set.serveMode, liberoZone: s.set.liberoZone, libero: s.set.libero },
  wf: s.wf,
  pat: s.pat,
  calls: s.calls,
  plans: s.plans,
  plan: s.plan,
  player: false
});

// the framing of a setup code, copied from encodeSetup so the tests can build and open payloads of their own
const B62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
function fletcher(bytes) {
  let a = 0,
    b = 0;
  for (const x of bytes) {
    a = (a + x) % 255;
    b = (b + a) % 255;
  }
  return [b, a];
}
function frame(payload, prefix = 'vrb2') {
  const bytes = Array.from(new TextEncoder().encode(JSON.stringify(payload)));
  let n = BigInt(
      '0x01' +
        bytes
          .concat(fletcher(bytes))
          .map(x => x.toString(16).padStart(2, '0'))
          .join('')
    ),
    out = '';
  while (n > 0n) {
    out = B62[Number(n % 62n)] + out;
    n /= 62n;
  }
  return prefix + out;
}
function unframe(code) {
  let n = 0n;
  for (const ch of code.slice(4)) n = n * 62n + BigInt(B62.indexOf(ch));
  let hex = n.toString(16);
  if (hex.length % 2) hex = '0' + hex;
  const all = hex.match(/../g).map(h => parseInt(h, 16));
  return new TextDecoder().decode(Uint8Array.from(all.slice(1, -2)));
}
// the worst realistic case: 8 calls with every defence spot moved and a full note, every lane set changed in 3 plans,
// the 12 formations and every team spot moved
function fullStore() {
  const store = VB.defaultStore(),
    rnd = rng(21);
  const point = () => [1 + rnd() * 7, 1 + rnd() * 7];
  for (let step = 0; step < 6; step++)
    for (const weServe of [false, true]) {
      const L = VB.lineup(step, weServe, store.set);
      VB.setWhistle(store, L, L.court[0], [4.5 + rnd(), 3 + rnd()]);
    }
  for (const id of VB.STARTERS) for (const key of Object.keys(store.wf)) store.wf[key][id] = store.wf[key][id] || point();
  const keys = Object.keys(VB.ANCHORS);
  for (const k of keys) if (!VB.isCallKey(k)) VB.setAnchor(store, k, point());
  for (let i = 0; i < VB.CALLS_MAX; i++) {
    if (i) VB.addCall(store, 'Call ' + (i + 1), 20500);
    VB.setCallNote(store, VB.shownCall(store, store.view.side, store.view.call).id, 'n'.repeat(VB.CALL_NOTE_MAX));
    for (const k of keys) if (VB.isCallKey(k)) VB.setAnchor(store, k, point());
  }
  for (let i = 0; i < 3; i++) {
    if (i) VB.addPlan(store, 'Plan ' + i, 20500);
    for (const side of ['R', 'C', 'L']) VB.useCall(store, side, store.calls[Math.floor(rnd() * store.calls.length)].id);
    for (let step = 0; step < 6; step++) {
      const L = VB.lineup(step, false, store.set);
      for (const ctx of ['r', 't'])
        for (const r of ['OH', 'MB', 'OPP', 'OHb']) VB.setLane(store, L, ctx, r, ['L', 'C', 'R', 'BC', 'BR', '-'][Math.floor(rnd() * 6)]);
    }
  }
  return store;
}

test('a setup code round-trips the team and several plans, and the open one', () => {
  const rnd = rng(7);
  for (let i = 0; i < 60; i++) {
    const store = randomSetup(rnd);
    const code = VB.encodeSetup(store, 20500);
    assert.match(code, /^vrb3[0-9A-Za-z]+$/);
    const res = VB.decodeSetup(code);
    assert.equal(res.ok, true, res.error);
    assert.deepEqual(res.setup, { ...setupOf(store), day: 20500 });
    const target = VB.defaultStore();
    target.match.us = 5;
    target.lang = 'it';
    target.set.lines = false;
    VB.applySetup(target, res.setup);
    assert.deepEqual(setupOf(target), setupOf(store));
    assert.equal(target.match.us, 5); // score, language and view settings stay with the receiver
    assert.equal(target.lang, 'it');
    assert.equal(target.set.lines, false);
  }
});
test('a version 1 code made by an earlier build still decodes, as one plan on the standard call', () => {
  const s = V1.setup;
  assert.ok(!Object.keys(s.pat).some(VB.isCallKey), 'the fixture moved no defence spot');
  assert.deepEqual(VB.decodeSetup(V1.code), {
    ok: true,
    setup: {
      names: s.names,
      set: s.set,
      wf: s.wf,
      pat: s.pat,
      calls: VB.defaultStore().calls,
      plans: [{ id: 'p1', name: '', at: 0, use: {}, lanes: s.lanes }],
      plan: 'p1',
      day: 0,
      player: false
    }
  });
});
test('a version 1 code with a defence spot loads it into a call the plan uses, not the team spots', () => {
  const at = k => VB.SETUP_ANCHORS.indexOf(k);
  const code = frame([0, 1, 0, { [at('base.BL')]: [100, 200], [at('defR.BL')]: [300, 400] }, { '0r': 'LCRB' }], 'vrb1');
  const res = VB.decodeSetup(code);
  assert.equal(res.ok, true, res.error);
  assert.deepEqual(res.setup.pat, { 'base.BL': [1, 2] });
  assert.deepEqual(res.setup.calls[1], { id: 'c2', name: '', note: '', at: 0, def: { 'defR.BL': [3, 4] } });
  assert.deepEqual(res.setup.plans, [
    { id: 'p1', name: '', at: 0, use: { R: 'c2', C: 'c2', L: 'c2' }, lanes: { '0r': { OH: 'L', MB: 'C', OPP: 'R', OHb: 'BR' } } }
  ]);
  assert.equal(res.setup.plan, 'p1');
});
test('neither the share day nor the open plan makes the same setup look different', () => {
  const store = randomSetup(rng(5));
  VB.addPlan(store, 'B', 1);
  const setup = VB.decodeSetup(VB.encodeSetup(store, 20500)).setup;
  assert.equal(VB.sameSetup(store, setup), true);
  VB.choosePlan(store, 'p1');
  assert.equal(VB.sameSetup(store, setup), true, 'the teammate switched plans since');
  VB.setAnchor(store, 'defR.BL', [1, 9]);
  assert.equal(VB.sameSetup(store, setup), false);
});
test('a version 2 or 3 code with fields from a later step still decodes', () => {
  const v2 = JSON.parse(unframe(V2.code));
  assert.equal(v2.length, 8);
  assert.deepEqual(VB.decodeSetup(frame([...v2, 'later'])), VB.decodeSetup(V2.code));
  const store = randomSetup(rng(9));
  const payload = JSON.parse(unframe(VB.encodeSetup(store, 3)));
  assert.deepEqual(VB.decodeSetup(frame([...payload, 1, 'later'], 'vrb3')), VB.decodeSetup(VB.encodeSetup(store, 3)));
});
test('eight full calls and three full plans still make a link a chat app takes', () => {
  const code = VB.encodeSetup(fullStore(), 20500);
  console.log('eight full calls and three full plans:', code.length, 'characters');
  assert.ok(code.length < 8000, String(code.length));
});

test('an untouched board gives a short code', () => {
  const code = VB.encodeSetup(VB.defaultStore());
  assert.ok(code.length < 80, String(code.length)); // 76 in version 3: the standard call and the plan's three unset choices
  assert.deepEqual(VB.decodeSetup(code).setup, { ...setupOf(VB.defaultStore()), day: 0 });
});

test('a code survives being pasted with spaces, line breaks, or inside a link', () => {
  const store = randomSetup(rng(11));
  const code = VB.encodeSetup(store);
  const broken = code.slice(0, 20) + ' \n ' + code.slice(20, 50) + '\r\n\t' + code.slice(50);
  assert.deepEqual(VB.decodeSetup(broken).setup, { ...setupOf(store), day: 0 });
  assert.deepEqual(VB.decodeSetup('  https://example.org/board#' + code + '  ').setup, { ...setupOf(store), day: 0 });
  assert.deepEqual(VB.decodeSetup('#' + code).setup, { ...setupOf(store), day: 0 });
});

// A code made by an earlier build, frozen in test/fixtures/setup-v1.json: names, settings, formations, spots early,
// middle and last in the anchor list, and lanes. If this fails, codes people have already shared no longer import.
const V1 = JSON.parse(readFileSync(new URL('./fixtures/setup-v1.json', import.meta.url), 'utf8'));
test('a view-only code carries the flag; an owner code and a version 1 code do not', () => {
  const store = randomSetup(rng(21));
  assert.equal(VB.decodeSetup(VB.encodeSetup(store, 20500, true)).setup.player, true);
  assert.equal(VB.decodeSetup(VB.encodeSetup(store, 20500)).setup.player, false);
  assert.equal(VB.decodeSetup(V1.code).setup.player, false);
});
test('applying a setup keeps me and the open plan by name, and records the share day', () => {
  const owner = VB.defaultStore();
  VB.renamePlan(owner, 'p1', 'vs Team A');
  VB.addPlan(owner, 'Training', 1);
  const mine = VB.defaultStore();
  mine.me = 'OH2';
  VB.applySetup(mine, VB.decodeSetup(VB.encodeSetup(owner, 20500, true)).setup);
  assert.equal(mine.player, true);
  assert.equal(mine.from, 20500);
  VB.choosePlan(mine, mine.plans.find(p => p.name === 'vs Team A').id);
  VB.addPlan(owner, 'Final', 2); // the owner's newer link opens 'Final'
  VB.applySetup(mine, VB.decodeSetup(VB.encodeSetup(owner, 20501, true)).setup);
  assert.equal(mine.me, 'OH2');
  assert.equal(VB.openPlan(mine).name, 'vs Team A');
  assert.equal(mine.from, 20501);
});
test('player view is sticky: a team link turns it on, an owner code does not turn it off', () => {
  const owner = randomSetup(rng(22));
  const mine = VB.defaultStore();
  VB.applySetup(mine, VB.decodeSetup(VB.encodeSetup(owner, 20500, true)).setup);
  assert.equal(mine.player, true);
  VB.applySetup(mine, VB.decodeSetup(VB.encodeSetup(owner, 20501)).setup);
  assert.equal(mine.player, true); // only "Leave player view" turns it off
  const editor = VB.defaultStore();
  VB.applySetup(editor, VB.decodeSetup(VB.encodeSetup(owner, 20500)).setup);
  assert.equal(editor.player, false);
});
test('a store saved by step 1 loads with player view off and nobody highlighted', () => {
  const s = VB.sanitizeStore({ v: 2, plans: [{ id: 'p1', name: '', at: 0, def: {}, lanes: {} }], plan: 'p1' });
  assert.equal(s.player, false);
  assert.equal(s.me, null);
  assert.equal(s.from, 0);
  const junk = VB.sanitizeStore({ v: 2, plans: [], player: 'yes', me: 'ZZ', from: -3 });
  assert.deepEqual([junk.player, junk.me, junk.from], [false, null, 0]);
});
test('every spot is in the anchor list of the setup code, which only grows at the end', () => {
  const listed = new Set(VB.SETUP_ANCHORS);
  assert.deepEqual(
    Object.keys(VB.ANCHORS).filter(k => !listed.has(k)),
    [],
    'a new anchor must be appended to the list in setup.js'
  );
  assert.deepEqual(
    VB.SETUP_ANCHORS.filter(k => !(k in VB.ANCHORS)),
    [],
    'a listed anchor was renamed or removed: old codes would lose that spot'
  );
  assert.equal(new Set(VB.SETUP_ANCHORS).size, VB.SETUP_ANCHORS.length, 'no anchor listed twice');
});
test('the tables the setup code depends on cannot be changed at run time', () => {
  for (const t of [VB.IDS, VB.STARTERS, VB.FRONT_LANES, VB.BACK_LANES, VB.SETUP_ANCHORS, VB.ANCHORS, VB.ANCHORS.target]) assert.ok(Object.isFrozen(t));
});

test('damaged, truncated or foreign codes are refused and say why', () => {
  const code = VB.encodeSetup(randomSetup(rng(13)));
  assert.deepEqual(VB.decodeSetup(''), { ok: false, error: 'format' });
  assert.deepEqual(VB.decodeSetup('hello world'), { ok: false, error: 'format' });
  assert.deepEqual(VB.decodeSetup(null), { ok: false, error: 'format' });
  assert.deepEqual(VB.decodeSetup('vrb4' + code.slice(4)), { ok: false, error: 'version' });
  assert.deepEqual(VB.decodeSetup(code.slice(0, code.length - 7)), { ok: false, error: 'damaged' });
  assert.deepEqual(VB.decodeSetup('vrb1'), { ok: false, error: 'damaged' });
  let refused = 0;
  for (let i = 4; i < code.length; i += 3) {
    const flipped = code.slice(0, i) + (code[i] === 'a' ? 'b' : 'a') + code.slice(i + 1);
    if (flipped !== code && VB.decodeSetup(flipped).ok === false) refused++;
  }
  assert.ok(refused >= Math.floor((code.length - 4) / 3) - 1, 'single-character damage is caught');
});

test('quiz questions always ask about a player who is on court', () => {
  const rnd = rng(3),
    store = VB.defaultStore(),
    seen = new Set();
  for (let i = 0; i < 300; i++) {
    const q = VB.quizQuestion(store, rnd, 'any');
    const L = VB.lineup(q.step, q.weServe, store.set);
    assert.ok(L.court.includes(q.id), JSON.stringify(q));
    seen.add(q.step + (q.weServe ? 's' : 'r'));
  }
  assert.equal(seen.size, 12);
  for (let i = 0; i < 100; i++) {
    const q = VB.quizQuestion(store, rnd, 'L');
    assert.equal(q.id, 'L');
    assert.ok(VB.lineup(q.step, q.weServe, store.set).liberoIn);
    const m = VB.quizQuestion(store, rnd, 'MB1');
    assert.ok(VB.lineup(m.step, m.weServe, store.set).court.includes('MB1'));
  }
});

test('a quiz answer is right when it is legal and within a metre of the saved spot', () => {
  const store = VB.defaultStore();
  const q = { step: 0, weServe: false, id: 'S' }; // S1 receive: setter at [8.5, 5.9] behind OH1 [7.7, 5.0]
  let r = VB.quizCheck(store, q, [8.5, 5.9]);
  assert.deepEqual([r.ok, r.legal, r.state, r.dist], [true, true, 'clear', 0]);
  assert.deepEqual(r.target, [8.5, 5.9]);
  r = VB.quizCheck(store, q, [8.5, 6.8]);
  assert.deepEqual([r.ok, r.legal, r.dist], [true, true, 0.9]);
  r = VB.quizCheck(store, q, [8.0, 7.6]);
  assert.deepEqual([r.ok, r.legal], [false, true]); // legal, but not where the team puts her
  r = VB.quizCheck(store, q, [8.4, 4.2]);
  assert.deepEqual([r.ok, r.legal, r.state], [false, false, 'fault']); // ahead of the front-row player of her column
  assert.equal(r.faults.length, 1);
  assert.deepEqual([r.faults[0].a, r.faults[0].b], [2, 1]);
  r = VB.quizCheck(store, q, [8.3, 5.1]);
  assert.deepEqual([r.ok, r.legal, r.state], [true, true, 'level']);
});

test('quiz on our serve under the 2025-28 rule: only the distance counts', () => {
  const store = VB.defaultStore();
  const q = { step: 0, weServe: true, id: 'OH1' }; // free start: OH1 on base.FL
  const spot = VB.anchor(store, 'base.FL');
  let r = VB.quizCheck(store, q, spot);
  assert.deepEqual([r.ok, r.legal, r.state, r.dist], [true, true, null, 0]);
  r = VB.quizCheck(store, q, [7.8, 0.9]);
  assert.deepEqual([r.ok, r.legal, r.state], [false, true, null]);
});

test('calls questions ask about a player on court, on a call of the team, against one of their attacks', () => {
  const rnd = rng(5),
    store = VB.defaultStore();
  VB.addCall(store, '1', 1); // a second call
  const kinds = new Set(),
    sides = new Set(),
    calls = new Set();
  for (let i = 0; i < 300; i++) {
    const q = VB.quizQuestion(store, rnd, 'any', 'calls');
    assert.equal(q.kind, 'call'); // no plan has a choice yet
    assert.ok(VB.lineup(q.step, q.weServe, store.set).court.includes(q.id), JSON.stringify(q));
    assert.ok(store.calls.some(c => c.id === q.call));
    kinds.add(q.kind);
    sides.add(q.side);
    calls.add(q.call);
  }
  assert.deepEqual([...sides].sort(), ['C', 'L', 'R']);
  assert.equal(calls.size, 2);
  for (let i = 0; i < 100; i++) {
    const q = VB.quizQuestion(store, rnd, 'L', 'calls');
    assert.equal(q.id, 'L');
    assert.ok(VB.lineup(q.step, q.weServe, store.set).liberoIn);
  }
});

test('plan questions only come from a plan and side with a choice of an existing call', () => {
  const rnd = rng(7),
    store = VB.defaultStore();
  const second = VB.addCall(store, '1', 1);
  VB.useCall(store, 'R', second.id); // the open plan uses it against their zone 4
  store.plans[0].use.C = 'c9'; // a call that is gone: no plan question against the quick
  assert.deepEqual(VB.quizPlanChoices(store), [{ plan: store.plans[0].id, side: 'R', call: second.id }]);
  let plan = 0,
    call = 0;
  for (let i = 0; i < 400; i++) {
    const q = VB.quizQuestion(store, rnd, 'any', 'calls');
    if (q.kind === 'plan') {
      plan++;
      assert.deepEqual([q.plan, q.side, q.call], [store.plans[0].id, 'R', second.id]);
    } else call++;
  }
  assert.ok(plan > 120 && call > 120, `about half each: ${plan}/${call}`);
});

test('"both" mixes whistle and calls questions; left out, the quiz asks only at the whistle', () => {
  const rnd = rng(9),
    store = VB.defaultStore(),
    seen = { whistle: 0, call: 0 };
  for (let i = 0; i < 300; i++) seen[VB.quizQuestion(store, rnd, 'any', 'both').kind]++;
  assert.ok(seen.whistle > 100 && seen.call > 100, JSON.stringify(seen));
  for (let i = 0; i < 50; i++) assert.equal(VB.quizQuestion(store, rnd, 'any').kind, 'whistle');
});

test('a calls answer is right within a metre of the call spot the Rally sheet draws, and no rule applies', () => {
  const store = VB.defaultStore();
  const L = VB.lineup(2, false, store.set),
    id = VB.slots(L, store.set).FL;
  store.calls[0].def['defR.FL'] = [2, 1];
  const q = { kind: 'call', step: 2, weServe: false, id, side: 'R', call: store.calls[0].id };
  let r = VB.quizCheck(store, q, [2, 1]);
  assert.deepEqual([r.ok, r.legal, r.state, r.dist, r.faults.length], [true, true, null, 0, 0]);
  assert.deepEqual(r.target, [2, 1]);
  assert.deepEqual(r.target, VB.buildScript(store, { step: 2, weServe: false, scenario: 'attack', side: 'R', call: q.call }).poses[1][id].p);
  r = VB.quizCheck(store, q, [2, 1.9]);
  assert.deepEqual([r.ok, r.dist], [true, 0.9]);
  r = VB.quizCheck(store, q, [2, 2.2]);
  assert.deepEqual([r.ok, r.legal], [false, true]);
  // the call checked is the question's, not the plan's or the one on screen
  store.view.call = null;
  const other = { ...q, call: 'c-missing' }; // an unknown id falls back like the Rally sheet does
  assert.deepEqual(
    VB.quizCheck(store, other, [2, 1]).target,
    VB.buildScript(store, { step: 2, weServe: false, scenario: 'attack', side: 'R', call: 'c-missing' }).poses[1][id].p
  );
});

test('a calls answer is clamped like a defence spot, a whistle answer as today', () => {
  const store = VB.defaultStore(),
    L = VB.lineup(0, false, store.set);
  const far = [40, 40];
  assert.deepEqual(VB.clampQuiz(L, { kind: 'call', step: 0, weServe: false, id: 'S', side: 'R', call: 'c1' }, far), VB.clampAnchor('defR.FL', far));
  assert.deepEqual(VB.clampQuiz(L, { step: 0, weServe: false, id: 'S' }, far), VB.clampWhistle(L, 'S', far));
});

test('sameQuestion tells questions apart by kind, side and call as well', () => {
  const a = { kind: 'call', step: 1, weServe: true, id: 'S', side: 'R', call: 'c1' };
  assert.ok(VB.sameQuestion(a, { ...a }));
  assert.ok(!VB.sameQuestion(a, { ...a, side: 'C' }));
  assert.ok(!VB.sameQuestion(a, { ...a, call: 'c2' }));
  assert.ok(!VB.sameQuestion(null, a));
  assert.ok(VB.sameQuestion({ step: 1, weServe: true, id: 'S' }, { kind: 'whistle', step: 1, weServe: true, id: 'S' }));
});

/* ---------- game plans ---------- */
test('a board saved before plans upgrades to one plan on a call of its own, and every spot and lane reads the same', () => {
  const raw = {
    v: 1,
    names: { S: 'Marta' },
    pat: { 'base.BL': [2, 7.2], 'defR.BL': [2.6, 7.0], 'defC.FM': [4.1, 0.5] },
    lanes: { '0t': { OH: 'C', MB: 'L', OPP: 'R', OHb: '-' }, '3r': { OH: 'R', MB: 'C', OPP: '-', OHb: 'BR' } }
  };
  const s = VB.sanitizeStore(raw);
  assert.equal(s.v, 3);
  assert.equal(s.plans.length, 1);
  assert.deepEqual(s.plans[0], { id: 'p1', name: '', at: 0, use: { R: 'c2', C: 'c2', L: 'c2' }, lanes: raw.lanes });
  assert.deepEqual(s.calls[1].def, { 'defR.BL': [2.6, 7.0], 'defC.FM': [4.1, 0.5] });
  assert.equal(s.plan, 'p1');
  assert.deepEqual(s.pat, { 'base.BL': [2, 7.2] });
  for (const key of Object.keys(VB.ANCHORS)) assert.deepEqual(VB.anchor(s, key), raw.pat[key] ?? VB.ANCHORS[key], key);
  assert.deepEqual(VB.lanes(s, VB.lineup(3, false, s.set), 'r'), { OH: 'R', MB: 'C', OPP: '-', OHb: 'BR' });
});
test('sanitising repairs damaged plans', () => {
  const s = VB.sanitizeStore({
    v: 2,
    pat: { 'defR.BL': [1, 1], 'base.BL': [2, 7.2] },
    plan: 'p9',
    plans: [
      { id: 'p2', name: '  vs Team A  ', at: 20500, def: { 'defL.FM': [1.7, 0.5], 'base.FL': [1, 1] }, lanes: { zz: 1 } },
      { id: 'p2', name: 'dup' },
      { id: 'x', name: 'bad id' },
      7,
      { id: 'p3', name: '🏐'.repeat(40), at: -1 }
    ]
  });
  assert.deepEqual(s.pat, { 'base.BL': [2, 7.2] }, 'defence keys never stay in the team spots of a v2 store');
  assert.deepEqual(
    s.plans.map(p => p.id),
    ['p2', 'p3']
  );
  assert.deepEqual(s.plans[0], { id: 'p2', name: 'vs Team A', at: 20500, use: { R: 'c2', C: 'c2', L: 'c2' }, lanes: {} });
  assert.deepEqual(s.calls[1], { id: 'c2', name: 'vs Team A', note: '', at: 20500, def: { 'defL.FM': [1.7, 0.5] } });
  assert.deepEqual(s.plans[1].use, {}, 'a plan with no own spots uses the standard call');
  assert.equal(s.plans[1].name, '🏐'.repeat(24));
  assert.equal(s.plans[1].at, 0);
  assert.equal(s.plan, 'p2', 'a plan pointing nowhere opens the first one');
  assert.deepEqual(VB.sanitizeStore({ v: 2, plans: [] }).plans, VB.defaultStore().plans);
});
test('lanes and call choices belong to the open plan; defence spots to the team calls, the other spots to the team', () => {
  const s = VB.defaultStore();
  VB.addCall(s, 'Call 2', 0);
  VB.setAnchor(s, 'defR.BL', [2.6, 7.0]);
  s.view.call = null;
  VB.useCall(s, 'R', 'c2');
  VB.setAnchor(s, 'base.BL', [2, 7.2]);
  const L = VB.lineup(0, false, s.set);
  VB.setLane(s, L, 'r', 'OHb', 'BC');
  const b = VB.addPlan(s, 'vs Team A', 20500);
  assert.equal(s.plan, b.id);
  assert.deepEqual(b.use, { R: 'c2' }, 'a new plan starts as a copy');
  assert.deepEqual(VB.anchor(s, 'defR.BL'), [2.6, 7.0]);
  VB.useCall(s, 'R', 'c1');
  VB.setLane(s, L, 'r', 'OHb', '-');
  assert.deepEqual(VB.anchor(s, 'defR.BL'), VB.ANCHORS['defR.BL']);
  VB.setAnchor(s, 'defR.BL', [5, 5]);
  VB.choosePlan(s, 'p1');
  assert.deepEqual(VB.anchor(s, 'defR.BL'), [2.6, 7.0], 'the first plan keeps its own call');
  assert.equal(VB.lanes(s, L, 'r').OHb, 'BC');
  assert.deepEqual(s.pat, { 'base.BL': [2, 7.2] });
  VB.resetAnchors(s, undefined, true);
  assert.deepEqual(s.pat, {});
  assert.deepEqual(s.calls[1].def, {});
  assert.deepEqual(s.calls[0].def, { 'defR.BL': [5, 5] }, 'a reset touches the call on screen only');
});
test('removePlan opens a neighbour and refuses the last plan', () => {
  const s = VB.defaultStore();
  VB.addPlan(s, 'B', 1);
  VB.addPlan(s, 'C', 1);
  VB.choosePlan(s, 'p2');
  assert.equal(VB.removePlan(s, 'p2'), true);
  assert.equal(s.plan, 'p3');
  assert.equal(VB.removePlan(s, 'nope'), false);
  VB.removePlan(s, 'p3');
  assert.equal(VB.removePlan(s, 'p1'), false);
  assert.equal(s.plans.length, 1);
  assert.equal(VB.addPlan(s, 'D', 1).id, 'p2', 'ids reuse the smallest free number');
});
test('a new plan is named with the next free number, the base cut to fit and never the number', () => {
  const s = VB.defaultStore();
  assert.equal(VB.nextPlanName(s, 'My plan'), 'My plan 2');
  VB.addPlan(s, 'My plan 2', 0);
  assert.equal(VB.nextPlanName(s, 'My plan'), 'My plan 3');
  assert.equal(VB.nextPlanName(s, 'My plan 2'), 'My plan 3');
  const a = VB.defaultStore();
  VB.addPlan(a, 'vs Team A', 0);
  VB.addPlan(a, 'vs Team A 2', 0);
  assert.equal(VB.nextPlanName(a, 'vs Team A 2'), 'vs Team A 3');
  const long = 'x'.repeat(24),
    name = VB.nextPlanName(VB.defaultStore(), long);
  assert.equal(name, 'x'.repeat(22) + ' 2');
  assert.ok(name.length <= VB.PLAN_NAME_MAX);
  const t = VB.defaultStore();
  VB.addPlan(t, name, 0);
  assert.equal(VB.nextPlanName(t, name), 'x'.repeat(22) + ' 3');
  assert.equal(VB.nextPlanName(VB.defaultStore(), '🏐'.repeat(24)), '🏐'.repeat(22) + ' 2');
});
test('a version 1 board with a stray plans array upgrades from the version 1 shape', () => {
  const s = VB.sanitizeStore({ v: 1, plans: [{ id: 'p5', name: 'stray', def: {}, lanes: {} }], pat: { 'defR.BL': [2.6, 7], 'base.BL': [2, 7.2] } });
  assert.deepEqual(s.plans, [{ id: 'p1', name: '', at: 0, use: { R: 'c2', C: 'c2', L: 'c2' }, lanes: {} }]);
  assert.deepEqual(s.calls[1].def, { 'defR.BL': [2.6, 7] });
  assert.deepEqual(s.pat, { 'base.BL': [2, 7.2] });
  assert.equal(s.plan, 'p1');
});
test('a code made while the second plan is open carries it as the open plan', () => {
  const store = VB.defaultStore();
  VB.addPlan(store, 'B', 1);
  VB.choosePlan(store, 'p1');
  VB.choosePlan(store, 'p2');
  assert.equal(VB.decodeSetup(VB.encodeSetup(store)).setup.plan, 'p2');
});
test('a damaged version 2 payload with a valid checksum still decodes to a setup the store keeps as it is', () => {
  const at = k => VB.SETUP_ANCHORS.indexOf(k);
  const plan = ['A', 5, {}, {}];
  const payloads = {
    'plans not an array': [0, 1, 0, {}, 'x', 0, 0],
    'a junk plan entry': [0, 1, 0, {}, [7, plan], 1, 0],
    'empty plans': [0, 1, 0, {}, [], 0, 0],
    'open index out of range': [0, 1, 0, {}, [plan], 9, 0],
    'a short lane string': [0, 1, 0, {}, [['A', 5, {}, { '0r': 'LC' }]], 0, 0],
    'a defence key in the team spots': [0, 1, 0, { [at('defR.BL')]: [300, 400], [at('base.BL')]: [100, 200] }, [plan], 0, 0]
  };
  for (const [what, payload] of Object.entries(payloads)) {
    const res = VB.decodeSetup(frame(payload));
    assert.equal(res.ok, true, what);
    const store = VB.defaultStore();
    VB.applySetup(store, res.setup);
    assert.ok(store.plans.length > 0 && store.plans.some(p => p.id === store.plan), what);
    assert.deepEqual(VB.sanitizeStore(JSON.parse(JSON.stringify(store))), store, what);
    assert.ok(!Object.keys(store.pat).some(VB.isCallKey), what);
  }
});
test('a damaged version 3 payload with a valid checksum still decodes to a setup the store keeps as it is', () => {
  const plan = ['A', 5, [0, -1, 1], 0],
    call = ['0', 'note', 3, 0];
  const payloads = {
    'calls not an array': [0, 1, 0, 0, [plan], 0, 0, 0, 'x'],
    'no calls': [0, 1, 0, 0, [plan], 0, 0, 0, []],
    'a junk call entry': [0, 1, 0, 0, [plan], 0, 0, 0, [7, call]],
    'a use index out of range': [0, 1, 0, 0, [['A', 5, [9, 'x', -3], 0]], 0, 0, 0, [call]],
    'use not an array': [0, 1, 0, 0, [['A', 5, 'R', 0]], 0, 0, 0, [call, call]],
    'a team spot in a call': [0, 1, 0, 0, [plan], 0, 0, 0, [['0', '', 0, { [VB.SETUP_ANCHORS.indexOf('base.BL')]: [100, 200] }]]]
  };
  for (const [what, payload] of Object.entries(payloads)) {
    const res = VB.decodeSetup(frame(payload, 'vrb3'));
    assert.equal(res.ok, true, what);
    const store = VB.defaultStore();
    VB.applySetup(store, res.setup);
    assert.ok(store.calls.length > 0, what);
    assert.deepEqual(VB.sanitizeStore(JSON.parse(JSON.stringify(store))), store, what);
    for (const c of store.calls) assert.ok(Object.keys(c.def).every(VB.isCallKey), what);
  }
});

/* ---------- block calls ---------- */
// A version 2 code and the step-2 store it came from, frozen in test/fixtures/setup-v2.json: generated by the step-2
// encoder (before block calls), never regenerate. If these fail, boards and links from step 2 no longer load the same.
const V2 = JSON.parse(readFileSync(new URL('./fixtures/setup-v2.json', import.meta.url), 'utf8'));
test('upgrade: every plan shows the defence it showed before', () => {
  const { store: old } = V2; // the frozen fixture
  const s = VB.sanitizeStore(JSON.parse(JSON.stringify(old)));
  assert.equal(s.v, 3);
  assert.equal(s.calls.length, 3); // standard + "vs Team A" (shared with p2) + "vs Team B"
  assert.deepEqual(
    s.calls.map(c => c.name),
    ['', 'vs Team A', 'vs Team B']
  );
  for (const plan of old.plans)
    for (const side of ['R', 'C', 'L'])
      for (const slot of ['FL', 'FM', 'FR', 'BL', 'BM', 'BR']) {
        const key = 'def' + side + '.' + slot;
        const before = plan.def[key] || VB.ANCHORS[key];
        s.plan = plan.id;
        s.view.side = side;
        s.view.call = null;
        assert.deepEqual(VB.anchor(s, key), before, plan.id + ' ' + key);
      }
});
test('a frozen version 2 code decodes into calls the same way, and keeps its view-only flag', () => {
  const r = VB.decodeSetup(V2.code);
  assert.ok(r.ok);
  assert.equal(r.setup.player, true);
  const owner = JSON.parse(unframe(V2.code)).slice(0, 7); // the same plans as a step-1 owner code: no view-only flag
  assert.equal(VB.decodeSetup(frame(owner)).setup.player, false);
  assert.deepEqual(
    r.setup.calls.map(c => c.name),
    ['', 'vs Team A', 'vs Team B']
  );
  assert.deepEqual(
    r.setup.plans.map(p => p.use.R),
    ['c2', 'c2', 'c3']
  ); // a plan with any own spot uses its call on every side
});
test("vrb3 round-trips calls, notes, dates and each plan's choices", () => {
  const s = VB.sanitizeStore(JSON.parse(JSON.stringify(V2.store)));
  VB.setCallNote(s, 'c2', 'the block takes the line');
  VB.useCall(s, 'L', 'c3');
  const r = VB.decodeSetup(VB.encodeSetup(s, 20510));
  assert.ok(r.ok && VB.encodeSetup(s, 20510).startsWith('vrb3'));
  assert.ok(VB.sameSetup(s, r.setup));
  assert.equal(r.setup.calls[1].note, 'the block takes the line');
  assert.deepEqual(r.setup.calls, s.calls);
  assert.deepEqual(r.setup.plans, s.plans);
  VB.useCall(s, 'C', 'c3');
  assert.equal(VB.sameSetup(s, r.setup), false, "a plan's choice is part of the setup");
});
test('a version 4 code is refused as a newer version', () => {
  assert.equal(VB.decodeSetup('vrb4abc').error, 'version');
});
test('addCall copies the call on screen, stops at 8; removeCall clears it from plans and the view', () => {
  const s = VB.defaultStore();
  VB.setAnchor(s, 'defR.FL', [3, 2]);
  const c = VB.addCall(s, 'Call 2', 20500);
  assert.equal(c.id, 'c2');
  assert.equal(s.view.call, 'c2');
  assert.deepEqual(c.def['defR.FL'], [3, 2]);
  VB.useCall(s, 'R', 'c2');
  while (s.calls.length < VB.CALLS_MAX) VB.addCall(s, 'x', 0);
  assert.equal(VB.addCall(s, 'x', 0), null);
  s.view.call = 'c2';
  assert.ok(VB.removeCall(s, 'c2'));
  assert.equal(VB.openPlan(s).use.R, undefined);
  assert.equal(s.view.call, null);
  while (s.calls.length > 1) VB.removeCall(s, s.calls[s.calls.length - 1].id);
  assert.equal(VB.removeCall(s, s.calls[0].id), false);
});
test('the upgrade keeps more than 8 calls; addCall is refused until some are deleted', () => {
  const plans = Array.from({ length: 10 }, (_, i) => ({ id: 'p' + (i + 1), name: 'vs ' + i, at: 0, def: { 'defR.FL': [1 + i * 0.5, 2] }, lanes: {} }));
  const s = VB.sanitizeStore({ v: 2, plans, plan: 'p1' });
  assert.equal(s.calls.length, 11);
  s.plans.forEach((p, i) => {
    assert.deepEqual(p.use, { R: 'c' + (i + 2), C: 'c' + (i + 2), L: 'c' + (i + 2) });
    assert.deepEqual(s.calls[i + 1].def, plans[i].def, 'nothing is lost: ' + p.id);
  });
  assert.deepEqual(VB.sanitizeStore(JSON.parse(JSON.stringify(s))), s, 'the upgraded store saves and loads as it is');
  assert.equal(VB.addCall(s, 'x', 0), null);
  while (s.calls.length >= VB.CALLS_MAX) {
    assert.equal(VB.addCall(s, 'x', 0), null);
    VB.removeCall(s, s.calls[s.calls.length - 1].id);
  }
  assert.ok(VB.addCall(s, 'x', 0), 'below the cap a call can be added again');
});
test('sanitizeStore drops unknown call ids from plans and the view, and caps calls at 64', () => {
  const calls = Array.from({ length: 70 }, (_, i) => ({ id: 'c' + (100 + i), name: 'call ' + i, note: '', at: 0, def: {} }));
  calls.splice(1, 0, { id: 'c100', name: 'duplicate', note: '', at: 0, def: {} }, { id: 'x5', name: 'bad id', note: '', at: 0, def: {} }, 7);
  const s = VB.sanitizeStore({
    v: 3,
    calls,
    plans: [{ id: 'p1', name: '', at: 0, use: { R: 'c99', C: 'c101', L: 'c169', X: 'c100' }, lanes: {} }],
    plan: 'p1',
    view: { call: 'c42' }
  });
  assert.equal(s.calls.length, 64);
  assert.deepEqual(
    s.calls.map(c => c.id),
    Array.from({ length: 64 }, (_, i) => 'c' + (100 + i))
  );
  assert.equal(s.plans[0].use.R, undefined, 'an unknown id');
  assert.equal(s.plans[0].use.L, undefined, 'a call past the 64th');
  assert.deepEqual(s.plans[0].use, { C: 'c101' });
  assert.equal(s.view.call, null);
  assert.equal(VB.sanitizeStore({ v: 3, calls, view: { call: 'c120' } }).view.call, 'c120', 'a kept call stays on screen');
  assert.deepEqual(VB.sanitizeStore({ v: 3, calls: [], plans: [{ id: 'p4', name: 'kept', at: 0, use: { R: 'c1' }, lanes: {} }] }).plans, [
    { id: 'p4', name: 'kept', at: 0, use: { R: 'c1' }, lanes: {} }
  ]);
});
test('calls: notes are trimmed and cut to 140, names like plan names, the next name takes the next free number', () => {
  const s = VB.defaultStore();
  assert.equal(VB.setCallNote(s, 'c1', '  ' + 'n'.repeat(200) + '  '), true);
  assert.equal(s.calls[0].note, 'n'.repeat(VB.CALL_NOTE_MAX));
  assert.equal(VB.cleanCallNote(7), '');
  assert.equal(VB.renameCall(s, 'c1', '  0  '), true);
  assert.equal(s.calls[0].name, '0');
  assert.equal(VB.renameCall(s, 'c9', 'x'), false);
  assert.equal(VB.setCallNote(s, 'c9', 'x'), false);
  assert.equal(VB.nextCallName(s, 'Call'), 'Call 2');
  VB.addCall(s, 'Call 2', 0);
  assert.equal(VB.nextCallName(s, 'Call'), 'Call 3');
  assert.equal(VB.useCall(s, 'R', 'c9'), false, 'an unknown call');
  assert.deepEqual(VB.openPlan(s).use, {});
});
test('calls: the next name skips the names unnamed calls show by position ("Call 2" at index 1)', () => {
  const with_ = (...names) => ({ ...VB.defaultStore(), calls: names.map((name, i) => ({ id: 'c' + (i + 1), name, note: '', at: 0, def: {} })) });
  assert.equal(VB.nextCallName(with_('', ''), 'Call'), 'Call 3', 'an upgraded unnamed call at index 1 shows as Call 2');
  assert.equal(VB.nextCallName(with_('', 'Call 2'), 'Call'), 'Call 3');
  assert.equal(VB.nextCallName(with_(''), 'Call'), 'Call 2', 'the first call shows as the standard defence, not Call 1');
});
test("the rally reads the defence of the call on screen: the plan's call for that side, or the one picked", () => {
  const s = VB.defaultStore();
  VB.addCall(s, 'Call 2', 0);
  s.view.call = null;
  VB.useCall(s, 'L', 'c2');
  s.view.side = 'L';
  VB.setAnchor(s, 'defL.BM', [4, 7.5]);
  assert.deepEqual(s.calls[1].def, { 'defL.BM': [4, 7.5] }, "the plan's call for zone 2 changed");
  assert.deepEqual(s.calls[0].def, {});
  s.view.side = 'R'; // the store's own view does not decide the script's call
  const atk = { step: 0, weServe: false, scenario: 'attack', setTo: 'OH' };
  const bm = sc => at(sc, 'block')[sc.slots.BM].p;
  let sc = VB.buildScript(s, { ...atk, side: 'L' });
  assert.deepEqual([sc.call, sc.planCall], ['c2', 'c2']);
  assert.deepEqual(bm(sc), [4, 7.5]);
  sc = VB.buildScript(s, { ...atk, side: 'L', call: 'c1' });
  assert.deepEqual([sc.call, sc.planCall], ['c1', 'c2']);
  assert.deepEqual(bm(sc), VB.ANCHORS['defL.BM']);
  sc = VB.buildScript(s, { ...atk, side: 'R', call: 'c7' });
  assert.deepEqual([sc.call, sc.planCall], ['c1', 'c1'], 'an unknown pick shows the plan call');
  s.view.side = 'L';
  assert.equal(VB.hasOwnSpots(s, true), true);
  VB.resetAnchors(s, undefined, true);
  assert.deepEqual(s.calls[1].def, {});
});
test('a setup carries the calls: applying it replaces them and shows the plan call, the summary counts their spots', () => {
  const owner = VB.sanitizeStore(JSON.parse(JSON.stringify(V2.store)));
  const setup = VB.decodeSetup(VB.encodeSetup(owner, 20510)).setup;
  const mine = VB.defaultStore();
  mine.view.call = 'c1';
  VB.applySetup(mine, setup);
  assert.deepEqual(mine.calls, owner.calls);
  assert.equal(mine.view.call, null);
  assert.equal(VB.setupSummary(setup).spots, 1 + 2 + 1, 'one team spot, two in "vs Team A", one in "vs Team B"');
});
test('the upgrade obeys the 64-call cap on every path, so the next load changes nothing', () => {
  const at = k => VB.SETUP_ANCHORS.indexOf(k);
  const legacy = Array.from({ length: 70 }, (_, i) => ({
    id: 'p' + (i + 1),
    name: 'vs ' + i,
    at: 0,
    def: { 'defR.FL': [1 + i * 0.1, 2] },
    lanes: {}
  }));
  const once = VB.sanitizeStore({ v: 2, plans: legacy, plan: 'p1' });
  assert.equal(once.calls.length, 64);
  assert.deepEqual(once.plans[62].use, { R: 'c64', C: 'c64', L: 'c64' }, 'the last call that fits is kept');
  assert.deepEqual(once.plans[63].use, {}, 'a plan whose call is past the cap loses that choice');
  assert.ok(
    once.plans.every(p => Object.values(p.use).every(id => once.calls.some(c => c.id === id))),
    'no plan points at a call that is gone'
  );
  assert.deepEqual(VB.sanitizeStore(JSON.parse(JSON.stringify(once))), once, 'idempotent');
  const code = frame([0, 1, 0, 0, legacy.map(p => [p.name, 0, { [at('defR.FL')]: [Math.round(p.def['defR.FL'][0] * 100), 200] }, 0]), 0, 0]);
  const setup = VB.decodeSetup(code).setup;
  assert.equal(setup.calls.length, 64, 'a version 2 code');
  const store = VB.defaultStore();
  VB.applySetup(store, setup);
  assert.deepEqual(VB.sanitizeStore(JSON.parse(JSON.stringify(store))), store);
});

/* ---------- the sentence under the court: who does what, read from where the pucks stand ---------- */
const blockPose = (store, side) => {
  const s = VB.buildScript(store, { step: 0, weServe: false, scenario: 'attack', side });
  return { pose: s.poses[s.stages.findIndex(x => x.id === 'block')], slots: s.slots };
};
const GROUPS = ['block', 'tip', 'left', 'right', 'deep'];
// every player on court lands in exactly one group
const onceEach = (read, pose, what) => {
  const all = GROUPS.flatMap(g => read[g]);
  assert.equal(all.length, 6, what + ': six players in the groups');
  assert.deepEqual(all.slice().sort(), Object.keys(pose).sort(), what + ': each court id exactly once');
};
test('readDefence: the default defence reads as the old sentences did', () => {
  const st = VB.defaultStore();
  let { pose, slots } = blockPose(st, 'R');
  assert.deepEqual(VB.readDefence(pose, 'R'), { block: [slots.FM, slots.FR], tip: [slots.FL], left: [slots.BL], right: [slots.BR], deep: [slots.BM] });
  ({ pose, slots } = blockPose(st, 'L'));
  assert.deepEqual(VB.readDefence(pose, 'L'), { block: [slots.FL, slots.FM], tip: [slots.FR], left: [slots.BL], right: [slots.BR], deep: [slots.BM] });
  ({ pose, slots } = blockPose(st, 'C'));
  assert.deepEqual(VB.readDefence(pose, 'C'), { block: [slots.FL, slots.FM], tip: [slots.FR], left: [slots.BL], right: [slots.BR], deep: [slots.BM] });
});
test('readDefence follows a moved puck, and every player lands in exactly one group', () => {
  const moved = spots => {
    const st = VB.defaultStore();
    for (const [k, p] of Object.entries(spots)) assert.ok(VB.setAnchor(st, k, p));
    return blockPose(st, 'R');
  };
  // FL to the net: three blockers, nobody on the tip
  let { pose, slots } = moved({ 'defR.FL': [3.0, 0.5] });
  let read = VB.readDefence(pose, 'R');
  assert.deepEqual(read.block, [slots.FL, slots.FM, slots.FR]);
  assert.deepEqual(read.tip, []);
  onceEach(read, pose, 'FL at the net');
  // FM and FR off the net: nobody blocks, all three front-row players on the tip, left to right
  ({ pose, slots } = moved({ 'defR.FM': [7.25, 2.0], 'defR.FR': [8.3, 2.0] }));
  read = VB.readDefence(pose, 'R');
  assert.deepEqual(read.block, []);
  assert.deepEqual(read.tip, [slots.FL, slots.FM, slots.FR]);
  onceEach(read, pose, 'front row off the net');
  // BL deeper than BM: BL is the one deep, BM (x 5.2) joins the right side, left of BR
  ({ pose, slots } = moved({ 'defR.BL': [1.0, 8.5] }));
  read = VB.readDefence(pose, 'R');
  assert.deepEqual(read.deep, [slots.BL]);
  assert.deepEqual(read.left, []);
  assert.deepEqual(read.right, [slots.BM, slots.BR]);
  onceEach(read, pose, 'BL deepest');
  // nobody far enough back: no one is deep, the back row splits by side
  ({ pose, slots } = moved({ 'defR.BM': [4.0, 6.5] }));
  read = VB.readDefence(pose, 'R');
  assert.deepEqual(read.deep, []);
  assert.deepEqual(read.left, [slots.BL, slots.BM]);
  assert.deepEqual(read.right, [slots.BR]);
  onceEach(read, pose, 'nobody deep');
});
