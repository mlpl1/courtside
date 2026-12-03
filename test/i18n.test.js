// The board's texts: both catalogs, how placeholders are filled, plural forms.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import VB from '../src/core.js';
import { catalogs, format } from '../src/app/i18n/catalogs.ts';

const { en, it } = catalogs;
const STEPS = [0, 1, 2, 3, 4, 5], BOTH = [true, false];
const golden = JSON.parse(fs.readFileSync(new URL('./fixtures/texts.json', import.meta.url), 'utf8'));
const holes = s => [...new Set(s.match(/\{[a-zA-Z]+\}/g) || [])].sort().join();

test('English and Italian have the same keys, none empty, with the same placeholders', () => {
  assert.deepEqual(Object.keys(it).sort(), Object.keys(en).sort());
  assert.ok(Object.keys(en).length > 120);
  for (const k of Object.keys(en)) {
    assert.equal(typeof it[k], typeof en[k], 'same kind of entry: ' + k);
    if (typeof en[k] !== 'string') continue;                   // plural entries are functions, tested below
    assert.ok(en[k].trim(), 'en ' + k);
    assert.ok(it[k].trim(), 'it ' + k);
    // which placeholders a text uses, not how often: Italian can drop a repeated subject ("Deve stare…")
    assert.equal(holes(it[k]), holes(en[k]), 'placeholders of ' + k);
  }
});

test('every text reads as before the i18n rework (golden file, counts at 9)', () => {
  const NUM = { n: 9, right: 9, total: 12, us: 25, them: 23, z: 4 };
  for (const lang of ['en', 'it']) for (const k of Object.keys(golden[lang])) {
    const p = new Proxy({}, { get: (_, name) => (name in NUM ? NUM[name] : '<' + String(name) + '>'), has: () => true });
    assert.equal(format(lang, k, p), golden[lang][k], lang + ' ' + k);
  }
});

test('format() fills placeholders, leaves unknown ones, and returns the key when it is missing', () => {
  assert.equal(format('it', 'rot', { z: 4 }), 'P4');
  assert.equal(format('en', 'rot', { z: 4 }), 'S4');
  assert.equal(format('en', 'rot'), 'S{z}');
  assert.equal(format('it', 'no.such.key'), 'no.such.key');
  assert.equal(format('en', 'log.sideout', { rot: 'S6', server: 'Marta' }), 'Side-out. Rotate to S6, Marta serves.');
  assert.equal(format('it', 'log.sideout', { rot: 'P6', server: 'Marta' }), 'Cambio palla. Si ruota in P6, batte Marta.');
});

test('Italian uses the volleyball terms: palleggiatore, schiacciatore, centrale, opposto, libero, cambio palla', () => {
  assert.deepEqual(VB.IDS.map(id => it['code.' + id]), ['P', 'S1', 'C1', 'O', 'S2', 'C2', 'L']);
  assert.deepEqual(VB.IDS.map(id => it['role.' + id]), ['Palleggiatore', 'Schiacciatore 1', 'Centrale 1', 'Opposto', 'Schiacciatore 2', 'Centrale 2', 'Libero']);
  assert.match(it['log.sideout'], /Cambio palla/);
  assert.deepEqual(VB.IDS.map(id => en['code.' + id]), VB.IDS);
});

test('every stage, lane, verdict and log code the core can produce has a text', () => {
  const store = VB.defaultStore(), need = new Set();
  for (const step of STEPS) for (const weServe of BOTH) for (const scenario of ['start', 'attack', 'free'])
    for (const st of VB.buildScript(store, { step, weServe, scenario }).stages) { need.add('stage.' + st.id); need.add('tick.' + st.id); }
  for (const l of VB.FRONT_LANES.concat(VB.BACK_LANES)) { need.add('lane.' + l); need.add('at.' + l); }
  for (const c of ['point', 'sideout', 'lost', 'their', 'setwon', 'setlost']) need.add('log.' + c);
  for (const e of ['format', 'version', 'damaged']) need.add('err.' + e);
  for (const v of ['clear', 'level', 'fault', 'free', 'softok', 'softoff']) need.add('badge.' + v);
  for (const k of need) assert.ok(en[k], 'missing ' + k);
});
