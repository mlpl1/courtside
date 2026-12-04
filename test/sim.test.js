import test from 'node:test';
import assert from 'node:assert/strict';
import VB from '../src/core.js';

const SET = { libero: true, liberoZone: 5, serveMode: 'free', lines: true, target: 25 };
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
const snap = m => JSON.parse(JSON.stringify({ step: m.step, weServe: m.weServe, us: m.us, them: m.them, sets: m.sets, n: m.n, log: m.log }));
const play = (m, seq) => [...seq].map(c => VB.rally(m, c === 'W', SET));

test('a new match starts 0-0 in S1 on our serve, to 25', () => {
  const m = VB.newMatch({});
  assert.deepEqual(snap(m), { step: 0, weServe: true, us: 0, them: 0, sets: { us: 0, them: 0 }, n: 0, log: [] });
  assert.equal(m.target, 25);
  assert.equal(VB.setOver(m), false);
});

test('scripted set: we rotate only when we win the rally on their serve', () => {
  const m = VB.newMatch({});
  const e = play(m, 'WLLWLWWLW');
  assert.deepEqual(
    e.map(x => x.code),
    ['point', 'lost', 'their', 'sideout', 'lost', 'sideout', 'point', 'lost', 'sideout']
  );
  assert.deepEqual(
    e.map(x => x.step),
    [0, 0, 0, 1, 1, 2, 2, 2, 3]
  );
  assert.deepEqual(
    e.map(x => x.rot),
    [1, 1, 1, 6, 6, 5, 5, 5, 4]
  );
  assert.deepEqual(
    e.map(x => x.server),
    ['S', 'S', 'S', 'OH1', 'OH1', 'MB1', 'MB1', 'MB1', 'OPP']
  );
  assert.deepEqual(
    e.map(x => x.us + '-' + x.them),
    ['1-0', '1-1', '1-2', '2-2', '2-3', '3-3', '4-3', '4-4', '5-4']
  );
  assert.equal(m.weServe, true);
  assert.equal(m.step, 3);
});

test('scripted set: the log says when the libero waits for a serving middle and when he comes in', () => {
  const m = VB.newMatch({});
  const e = play(m, 'WLLWLWWLW');
  // side-out to S5: MB1 serves and stays on, the libero (who was in for MB2) goes off
  assert.equal(e[5].libero, 'out');
  assert.equal(e[5].libFor, null);
  assert.equal(e[6].libero, null); // MB1 serves again, nothing changes
  assert.equal(e[7].libero, 'in'); // serve lost: libero in for MB1
  assert.equal(e[7].libFor, 'MB1');
  assert.equal(e[8].libero, null); // side-out to S4: he stays in for MB1 (now zone 6)
  assert.equal(e[8].libFor, 'MB1');
  assert.equal(e[0].libFor, 'MB2');
});

test('a team that receives first rotates on its first side-out', () => {
  const m = VB.newMatch({ weServe: false });
  const [e] = play(m, 'W');
  assert.equal(e.code, 'sideout');
  assert.equal(m.step, 1);
  assert.equal(e.server, 'OH1');
});

test('the serving order over six side-outs is OH1, MB1, OPP, OH2, MB2, S', () => {
  const m = VB.newMatch({});
  const servers = [];
  for (let i = 0; i < 6; i++) {
    VB.rally(m, false, SET);
    servers.push(VB.rally(m, true, SET).server);
  }
  assert.deepEqual(servers, ['OH1', 'MB1', 'OPP', 'OH2', 'MB2', 'S']);
  assert.equal(m.step, 0);
});

test('a set ends at the target with two clear points; later taps are ignored', () => {
  const m = VB.newMatch({});
  play(m, 'W'.repeat(24) + 'L'.repeat(24));
  assert.equal(VB.setOver(m), false); // 24-24
  play(m, 'W');
  assert.equal(VB.setOver(m), false); // 25-24
  play(m, 'L');
  play(m, 'L');
  assert.equal(VB.setOver(m), false); // 25-26
  const [last] = play(m, 'L');
  assert.equal(VB.setOver(m), true); // 25-27
  assert.equal(last.code, 'their');
  assert.equal(m.log[m.log.length - 1].code, 'setlost');
  assert.deepEqual(m.sets, { us: 0, them: 1 });
  const before = snap(m);
  assert.equal(VB.rally(m, true, SET), null);
  assert.equal(VB.rally(m, false, SET), null);
  assert.deepEqual(snap(m), before);
});

test('a deciding set can be played to 15', () => {
  const m = VB.newMatch({ target: 15 });
  play(m, 'W'.repeat(15));
  assert.equal(VB.setOver(m), true);
  assert.equal(m.log[m.log.length - 1].code, 'setwon');
  assert.deepEqual(m.sets, { us: 1, them: 0 });
});

test('undo steps back one rally at a time, also across the end of a set, and stops at the start', () => {
  const m = VB.newMatch({});
  const states = [snap(m)];
  for (const c of 'WLLWLWW' + 'W'.repeat(21)) {
    VB.rally(m, c === 'W', SET);
    states.push(snap(m));
  }
  assert.equal(VB.setOver(m), true);
  for (let i = states.length - 2; i >= 0; i--) {
    assert.equal(VB.undo(m), true);
    assert.deepEqual(snap(m), states[i]);
  }
  assert.equal(VB.undo(m), false);
  assert.deepEqual(snap(m), states[0]);
});

test('a new set keeps the set tally, clears score and log, and takes the chosen start', () => {
  const m = VB.newMatch({});
  play(m, 'W'.repeat(25));
  VB.newSet(m, { step: 3, weServe: false, target: 15 });
  assert.deepEqual(snap(m), { step: 3, weServe: false, us: 0, them: 0, sets: { us: 1, them: 0 }, n: 0, log: [] });
  assert.equal(m.target, 15);
  assert.equal(VB.undo(m), false);
});

test('500 simulated sets: score, rotation, serve and the libero rule hold on every rally', () => {
  const rnd = rng(20261201);
  const seen = new Set();
  let rallies = 0,
    mbHolds = 0,
    liberoIns = 0;
  for (let g = 0; g < 500; g++) {
    const m = VB.newMatch({ step: Math.floor(rnd() * 6), weServe: rnd() < 0.5, target: g % 5 === 4 ? 15 : 25 });
    const bias = 0.35 + rnd() * 0.3;
    let guard = 0;
    while (!VB.setOver(m)) {
      assert.ok(++guard < 400, 'set must end');
      const before = snap(m),
        Lb = VB.lineup(m.step, m.weServe, SET);
      const weWin = rnd() < bias;
      const e = VB.rally(m, weWin, SET);
      rallies++;
      const La = VB.lineup(m.step, m.weServe, SET);
      seen.add(m.step + (m.weServe ? 's' : 'r'));
      // score: exactly one point, to the winner
      assert.equal(m.us, before.us + (weWin ? 1 : 0));
      assert.equal(m.them, before.them + (weWin ? 0 : 1));
      // rule 7.6: rotate one position clockwise only when the receiving team wins the rally
      const sideout = weWin && !before.weServe;
      assert.equal(m.step, sideout ? (before.step + 1) % 6 : before.step);
      assert.equal(m.weServe, weWin);
      assert.equal(e.code, weWin ? (before.weServe ? 'point' : 'sideout') : before.weServe ? 'lost' : 'their');
      assert.equal(e.n, before.n + 1);
      // the server is whoever stands in zone 1; the same player keeps serving while we win
      assert.equal(e.server, La.server);
      assert.equal(La.zones[La.server], 1);
      if (weWin && before.weServe) assert.equal(La.server, Lb.server);
      // libero: never front row, never the server, in for the back-row middle
      if (La.liberoIn) {
        assert.ok([1, 5, 6].includes(La.zoneOf('L')));
        assert.equal(La.liberoFor, La.backMB);
        assert.ok(!(m.weServe && La.byZone[1] === 'L'));
      }
      // house rule: a middle in zone 1 on our serve stays on; the libero comes in for him once the serve is lost
      if (m.weServe && VB.roleOfId(La.server) === 'MB') {
        assert.equal(La.liberoIn, false);
        assert.ok(La.court.includes('MB1') && La.court.includes('MB2'));
        if (weWin && before.weServe) mbHolds++;
      }
      if (!weWin && before.weServe && VB.roleOfId(Lb.server) === 'MB') {
        assert.equal(La.liberoFor, Lb.server);
        assert.equal(e.libero, 'in');
        liberoIns++;
      }
      // at most one libero replacement between two rallies, and it always involves the libero and a middle
      const came = La.court.filter(c => !Lb.court.includes(c)),
        left = Lb.court.filter(c => !La.court.includes(c));
      assert.ok(came.length <= 1 && left.length === came.length);
      if (came.length) assert.deepEqual([came[0], left[0]].map(VB.roleOfId).sort(), ['L', 'MB']);
      assert.equal(e.libero, came.length ? (came[0] === 'L' ? 'in' : 'out') : null);
      // undo restores the exact previous state; replaying gives the same result
      if (rnd() < 0.15) {
        const after = snap(m);
        assert.equal(VB.undo(m), true);
        assert.deepEqual(snap(m), before);
        VB.rally(m, weWin, SET);
        assert.deepEqual(snap(m), after);
      }
    }
    const hi = Math.max(m.us, m.them),
      lo = Math.min(m.us, m.them);
    assert.ok(hi >= m.target && hi - lo >= 2 && (hi === m.target || hi - lo === 2), `final ${m.us}-${m.them}`);
    assert.equal(m.sets.us + m.sets.them, 1);
  }
  assert.equal(seen.size, 12, 'every rotation seen on serve and on receive');
  assert.ok(rallies > 15000 && mbHolds > 300 && liberoIns > 300, `${rallies} rallies, ${mbHolds} middle holds, ${liberoIns} libero entries`);
});
