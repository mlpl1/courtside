import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import VB from '../src/core.js';

// A tiny localStorage for Node; each test swaps in what it needs.
const memory = () => {
  const m = new Map();
  return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) };
};
globalThis.localStorage = memory();
const fixture = JSON.parse(fs.readFileSync(new URL('./fixtures/legacy-store.json', import.meta.url), 'utf8'));
const { store, mutate, loadStore, saveNow, storageOk, snapshot } = await import('../src/app/state.ts');

test('loads a store saved by the legacy app', () => {
  globalThis.localStorage = memory();
  localStorage.setItem('vrb3', JSON.stringify(fixture));
  loadStore();
  assert.deepEqual(snapshot(), VB.sanitizeStore(fixture));
  assert.ok(Object.keys(fixture.pat).length, 'the fixture has a spot moved after the whistle');
  const isDef = k => /^def[RCL]\./.test(k),
    pick = (o, want) => Object.fromEntries(Object.entries(o).filter(([k]) => isDef(k) === want));
  assert.deepEqual(snapshot().pat, pick(fixture.pat, false), 'moved team spots load unchanged');
  assert.deepEqual(VB.planCall(snapshot(), 'R').def, pick(fixture.pat, true), 'moved defence spots load into the call the open plan uses');
  assert.equal(store.names.S, 'Marta');
});

test('a store saved by step 2 loads as version 3, with the defence of its plans in calls', () => {
  const v2 = JSON.parse(fs.readFileSync(new URL('./fixtures/setup-v2.json', import.meta.url), 'utf8')).store;
  globalThis.localStorage = memory();
  localStorage.setItem('vrb3', JSON.stringify(v2));
  loadStore();
  assert.equal(store.v, 3);
  assert.deepEqual(
    snapshot().calls.map(c => [c.id, c.name, c.def]),
    [
      ['c1', '', {}],
      ['c2', 'vs Team A', v2.plans[0].def],
      ['c3', 'vs Team B', v2.plans[2].def]
    ]
  );
  assert.deepEqual(
    snapshot().plans.map(p => [p.id, p.use.C]),
    [
      ['p1', 'c2'],
      ['p2', 'c2'],
      ['p3', 'c3']
    ]
  );
  assert.deepEqual(snapshot().plans[2].lanes, v2.plans[2].lanes);
});

test('mutate runs core functions unchanged and can be read at once', () => {
  globalThis.localStorage = memory();
  localStorage.setItem('vrb3', JSON.stringify(fixture));
  loadStore();
  const e = mutate(d => VB.rally(d.match, true, d.set));
  assert.equal(store.match.us, fixture.match.us + 1);
  assert.equal(e.us, store.match.us);
  assert.equal(store.v, 3, 'the returned log entry did not replace the store');
});

test('saveNow writes vrb3', () => {
  globalThis.localStorage = memory();
  loadStore();
  mutate(d => {
    d.names.OPP = 'Lia';
  });
  saveNow();
  assert.deepEqual(JSON.parse(localStorage.getItem('vrb3')), snapshot());
});

test('storage denied: defaults load and the page knows nothing is kept', () => {
  globalThis.localStorage = {
    getItem() {
      throw new Error('denied');
    },
    setItem() {
      throw new Error('denied');
    },
    removeItem() {
      throw new Error('denied');
    }
  };
  loadStore();
  assert.equal(storageOk(), false);
  assert.deepEqual(snapshot(), VB.sanitizeStore(null));
});

test('an import copies the setup: the saved board and the UI state share no objects (#9)', async () => {
  globalThis.requestAnimationFrame ??= () => 0; // the import starts the court animation; Node has no frames
  const { doImport } = await import('../src/app/hash.ts');
  const { ui, setUi } = await import('../src/app/uiState.ts');
  const from = VB.sanitizeStore(fixture);
  const code = VB.encodeSetup(from);
  // Read both sides through their stores, as the page does: Solid 2 keeps writes in a layer over the plain object,
  // so a shared object shows the other store's changes only when read through a store.
  for (const path of ['banner', 'Team sheet']) {
    globalThis.localStorage = memory();
    loadStore();
    const setup = VB.decodeSetup(code).setup;
    if (path === 'banner')
      setUi(u => {
        u.pending = setup;
      });
    else
      setUi(u => {
        u.imp.res = { ok: true, setup };
      });
    const shown = path === 'banner' ? ui.pending : ui.imp.res.setup,
      kept = JSON.stringify(shown);
    doImport(shown);
    assert.equal(VB.encodeSetup(store), code, path + ': the import loads the setup');
    const counts = VB.setupSummary(VB.decodeSetup(VB.encodeSetup(store)).setup);
    assert.ok(counts.names && counts.formations && counts.spots && counts.plans, path + ': names, formations, spots and plans all loaded');
    // a change to the saved board does not reach the UI's copy...
    mutate(s => {
      s.names.S = 'Changed';
      for (const o of [s.wf, s.pat, ...s.calls.map(c => c.def), ...s.plans.flatMap(p => [p.use, p.lanes])]) for (const key of Object.keys(o)) delete o[key];
    });
    assert.equal(JSON.stringify(shown), kept, path + ': the UI copy is untouched by changes to the saved board');
    // ...and, if the UI kept its copy after the import, a change to it would not reach the saved board
    const saved = JSON.stringify(snapshot());
    setUi(u => {
      u.pending = shown;
    });
    setUi(u => {
      const p = u.pending;
      p.names.OH1 = 'Leak';
      for (const k of ['wf', 'pat']) p[k].leak = 1;
      p.calls[0].def.leak = 1;
      p.calls[0].note = 'Leak';
      p.plans[0].use.leak = 1;
      p.plans[0].lanes.leak = 1;
      u.pending = null;
    });
    assert.equal(JSON.stringify(snapshot()), saved, path + ': the saved board is untouched by changes to the UI copy');
  }
});

test('editSetup stamps the open plan for plan edits, the call on screen for call edits, and saves', async () => {
  globalThis.requestAnimationFrame ??= () => 0;
  const { editSetup, today } = await import('../src/app/edit.ts');
  globalThis.localStorage = memory();
  loadStore();
  editSetup(d => {
    d.names.S = 'Marta';
  }, 'quiet');
  assert.equal(VB.openPlan(snapshot()).at, 0, 'a team edit leaves the plan date alone');
  editSetup(d => VB.setLane(d, VB.lineup(0, false, d.set), 'r', 'OHb', 'BC'), 'details', 'plan');
  assert.equal(VB.openPlan(snapshot()).at, today());
  assert.equal(snapshot().calls[0].at, 0, 'a plan edit leaves the call date alone');
  editSetup(d => VB.setAnchor(d, 'defR.BL', [1, 9]), 'quiet', 'call');
  assert.equal(snapshot().calls[0].at, today());
  saveNow();
  assert.equal(JSON.parse(localStorage.getItem('vrb3')).names.S, 'Marta');
});

test('editSetup does nothing in player view; viewChange still works', async () => {
  globalThis.requestAnimationFrame ??= () => 0;
  const { editSetup, viewChange } = await import('../src/app/edit.ts');
  globalThis.localStorage = memory();
  loadStore();
  mutate(d => {
    d.player = true;
  });
  editSetup(d => {
    d.names.S = 'Marta';
  }, 'quiet');
  editSetup(d => VB.setAnchor(d, 'defR.BL', [1, 9]), 'details', 'call');
  assert.equal(store.names.S, undefined);
  assert.deepEqual(snapshot().calls[0].def, {});
  viewChange(d => {
    d.set.lines = false;
  }, 'quiet');
  assert.equal(store.set.lines, false);
});

test('resetting everything brings back the one standard call, and no plan keeps a choice of a call that is gone', async () => {
  globalThis.requestAnimationFrame ??= () => 0;
  const { resetAll } = await import('../src/app/actions.ts');
  globalThis.localStorage = memory();
  loadStore();
  mutate(d => {
    VB.addCall(d, 'Call 2', 1);
    VB.setAnchor(d, 'defR.BL', [1, 9]);
    VB.useCall(d, 'R', 'c2');
    VB.addPlan(d, 'B', 1);
    VB.useCall(d, 'L', 'c2');
  });
  resetAll();
  const s = snapshot();
  assert.deepEqual(s.calls, VB.defaultStore().calls);
  assert.deepEqual(
    s.plans.map(p => p.use),
    [{}, {}]
  );
  assert.equal(s.view.call, null);
});
