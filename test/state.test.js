import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import VB from '../src/core.js';

// A tiny localStorage for Node; each test swaps in what it needs.
const memory = () => { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };
globalThis.localStorage = memory();
const fixture = JSON.parse(fs.readFileSync(new URL('./fixtures/legacy-store.json', import.meta.url), 'utf8'));
const { store, mutate, loadStore, saveNow, storageOk, snapshot } = await import('../src/app/state.ts');

test('loads a store saved by the legacy app', () => {
  globalThis.localStorage = memory();
  localStorage.setItem('vrb3', JSON.stringify(fixture));
  loadStore();
  assert.deepEqual(snapshot(), VB.sanitizeStore(fixture));
  assert.equal(store.names.S, 'Marta');
});

test('a hot-reload snapshot wins over saved data', () => {
  globalThis.localStorage = memory();
  localStorage.setItem('vrb3', JSON.stringify(fixture));
  loadStore({ v: 1, names: { S: 'Kept' } });
  assert.equal(store.names.S, 'Kept');
  assert.equal(store.match.us, 0);
});

test('mutate runs core functions unchanged and can be read at once', () => {
  globalThis.localStorage = memory();
  localStorage.setItem('vrb3', JSON.stringify(fixture));
  loadStore();
  const e = mutate(d => VB.rally(d.match, true, d.set));
  assert.equal(store.match.us, fixture.match.us + 1);
  assert.equal(e.us, store.match.us);
  assert.equal(store.v, 1, 'the returned log entry did not replace the store');
});

test('saveNow writes vrb3', () => {
  globalThis.localStorage = memory();
  loadStore();
  mutate(d => { d.names.OPP = 'Lia'; });
  saveNow();
  assert.deepEqual(JSON.parse(localStorage.getItem('vrb3')), snapshot());
});

test('storage denied: defaults load and the page knows nothing is kept', () => {
  globalThis.localStorage = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); }, removeItem() { throw new Error('denied'); } };
  loadStore();
  assert.equal(storageOk(), false);
  assert.deepEqual(snapshot(), VB.sanitizeStore(null));
});
