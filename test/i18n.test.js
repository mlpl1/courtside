// The board's texts: both catalogs, how placeholders are filled, plural forms.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import VB from '../src/core.js';
import { catalogs, format } from '../src/app/i18n/catalogs.ts';

const { en, it } = catalogs;
const STEPS = [0, 1, 2, 3, 4, 5],
  BOTH = [true, false];
const golden = JSON.parse(fs.readFileSync(new URL('./fixtures/texts.json', import.meta.url), 'utf8'));
const holes = s => [...new Set(s.match(/\{[a-zA-Z]+\}/g) || [])].sort().join();

test('English and Italian have the same keys, none empty, with the same placeholders', () => {
  assert.deepEqual(Object.keys(it).sort(), Object.keys(en).sort());
  assert.ok(Object.keys(en).length > 120);
  for (const k of Object.keys(en)) {
    assert.equal(typeof it[k], typeof en[k], 'same kind of entry: ' + k);
    if (typeof en[k] !== 'string') continue; // plural entries are functions, tested below
    assert.ok(en[k].trim(), 'en ' + k);
    assert.ok(it[k].trim(), 'it ' + k);
    // which placeholders a text uses, not how often: Italian can drop a repeated subject ("Deve stare…")
    assert.equal(holes(it[k]), holes(en[k]), 'placeholders of ' + k);
  }
});

test('every text reads as before the i18n rework (golden file, counts at 9)', () => {
  for (const lang of ['en', 'it'])
    assert.deepEqual(Object.keys(catalogs[lang]).sort(), Object.keys(golden[lang]).sort(), lang + ': the same texts as the golden file');
  const NUM = { n: 9, right: 9, total: 12, us: 25, them: 23, z: 4 };
  for (const lang of ['en', 'it'])
    for (const k of Object.keys(golden[lang])) {
      const p = new Proxy({}, { get: (_, name) => (name in NUM ? NUM[name] : '<' + String(name) + '>'), has: () => true });
      assert.equal(format(lang, k, p), golden[lang][k], lang + ' ' + k);
    }
});

test('format() fills placeholders, leaves unknown ones, and returns the key when it is missing', () => {
  assert.equal(format('it', 'court.rotation', { z: 4 }), 'P4');
  assert.equal(format('en', 'court.rotation', { z: 4 }), 'S4');
  assert.equal(format('en', 'court.rotation'), 'S{z}');
  assert.equal(format('it', 'no.such.key'), 'no.such.key');
  assert.equal(format('en', 'rally.stage'), 'rally.stage', 'a group is not a text');
  assert.equal(format('en', 'score.log.sideout', { rot: 'S6', server: 'Marta' }), 'Side-out. Rotate to S6, Marta serves.');
  assert.equal(format('it', 'score.log.sideout', { rot: 'P6', server: 'Marta' }), 'Cambio palla. Si ruota in P6, batte Marta.');
});

test('Italian uses the volleyball terms: palleggiatore, schiacciatore, centrale, opposto, libero, cambio palla', () => {
  assert.deepEqual(
    VB.IDS.map(id => it['player.code.' + id]),
    ['P', 'S1', 'C1', 'O', 'S2', 'C2', 'L']
  );
  assert.deepEqual(
    VB.IDS.map(id => it['player.role.' + id]),
    ['Palleggiatore', 'Schiacciatore 1', 'Centrale 1', 'Opposto', 'Schiacciatore 2', 'Centrale 2', 'Libero']
  );
  assert.match(it['score.log.sideout'], /Cambio palla/);
  assert.deepEqual(
    VB.IDS.map(id => en['player.code.' + id]),
    VB.IDS
  );
});

test('every stage, lane, verdict and log code the core can produce has a text', () => {
  const store = VB.defaultStore(),
    need = new Set();
  for (const step of STEPS)
    for (const weServe of BOTH)
      for (const scenario of ['start', 'attack', 'free'])
        for (const st of VB.buildScript(store, { step, weServe, scenario }).stages) {
          need.add('rally.stage.' + st.id);
        }
  for (const l of VB.FRONT_LANES.concat(VB.BACK_LANES)) {
    need.add('rally.lane.' + l);
    need.add('rally.laneAt.' + l);
  }
  for (const c of ['point', 'sideout', 'lost', 'their', 'setwon', 'setlost']) need.add('score.log.' + c);
  for (const e of ['format', 'version', 'damaged']) need.add('team.error.' + e);
  for (const v of ['clear', 'level', 'fault', 'free', 'softok', 'softoff']) need.add('verdict.badge.' + v);
  for (const k of need) assert.ok(en[k], 'missing ' + k);
});

test('counted texts read right for one and for many, in both languages', () => {
  const cases = [
    ['en', 'verdict.more', { n: 1 }, '1 more.'],
    ['en', 'verdict.more', { n: 3 }, '3 more.'],
    ['it', 'verdict.more', { n: 1 }, 'Un altro.'],
    ['it', 'verdict.more', { n: 3 }, 'Altri 3.'],
    ['en', 'verdict.clear.all', { n: 1 }, 'The only pair is clear.'],
    ['en', 'verdict.clear.all', { n: 8 }, 'All 8 pairs are clear.'],
    ['it', 'verdict.clear.all', { n: 1 }, "L'unica coppia è a posto."],
    ['it', 'verdict.clear.all', { n: 8 }, 'Tutte le 8 coppie sono a posto.'],
    ['en', 'verdict.clear.server', { n: 1 }, 'The only pair is clear. The server is exempt.'],
    ['it', 'verdict.clear.server', { n: 1 }, "L'unica coppia è a posto. Chi batte è esente."],
    ['en', 'quiz.score', { right: 1, total: 3 }, '1 right out of 3'],
    ['en', 'quiz.score', { right: 2, total: 3 }, '2 right out of 3'],
    ['it', 'quiz.score', { right: 1, total: 3 }, '1 giusta su 3'],
    ['it', 'quiz.score', { right: 2, total: 3 }, '2 giuste su 3'],
    ['it', 'quiz.score', { right: 0, total: 3 }, '0 giuste su 3'],
    ['en', 'rally.explain.def.block', { who: 'Ann', n: 1 }, 'Ann blocks.'],
    ['en', 'rally.explain.def.block', { who: 'Ann and Bea', n: 2 }, 'Ann and Bea block.'],
    ['it', 'rally.explain.def.block', { who: 'Ann', n: 1 }, 'Ann a muro.'],
    ['it', 'rally.explain.def.block', { who: 'Ann e Bea', n: 2 }, 'Ann e Bea a muro.'],
    ['en', 'rally.explain.def.tip', { who: 'Ann', n: 1 }, 'Ann takes the tip.'],
    ['en', 'rally.explain.def.tip', { who: 'Ann and Bea', n: 2 }, 'Ann and Bea take the tip.'],
    ['it', 'rally.explain.def.tip', { who: 'Ann', n: 1 }, 'Ann sul pallonetto, dentro i 3 metri.'],
    ['it', 'rally.explain.def.tip', { who: 'Ann e Bea', n: 2 }, 'Ann e Bea sul pallonetto, dentro i 3 metri.'],
    ['en', 'rally.explain.def.line', { who: 'Ann', n: 1 }, 'Ann takes the line.'],
    ['en', 'rally.explain.def.line', { who: 'Ann and Bea', n: 2 }, 'Ann and Bea take the line.'],
    ['it', 'rally.explain.def.line', { who: 'Ann', n: 1 }, 'Ann sul lungolinea.'],
    ['it', 'rally.explain.def.line', { who: 'Ann e Bea', n: 2 }, 'Ann e Bea sul lungolinea.'],
    ['en', 'rally.explain.def.cross', { who: 'Ann', n: 1 }, 'Ann takes the cross-court ball.'],
    ['en', 'rally.explain.def.cross', { who: 'Ann and Bea', n: 2 }, 'Ann and Bea take the cross-court ball.'],
    ['it', 'rally.explain.def.cross', { who: 'Ann', n: 1 }, 'Ann sulla diagonale.'],
    ['it', 'rally.explain.def.cross', { who: 'Ann e Bea', n: 2 }, 'Ann e Bea sulla diagonale.'],
    ['en', 'rally.explain.def.left', { who: 'Ann', n: 1 }, 'Ann defends the left side.'],
    ['en', 'rally.explain.def.left', { who: 'Ann and Bea', n: 2 }, 'Ann and Bea defend the left side.'],
    ['it', 'rally.explain.def.left', { who: 'Ann', n: 1 }, 'Ann difende il lato sinistro.'],
    ['it', 'rally.explain.def.left', { who: 'Ann e Bea', n: 2 }, 'Ann e Bea difendono il lato sinistro.'],
    ['en', 'rally.explain.def.right', { who: 'Ann', n: 1 }, 'Ann defends the right side.'],
    ['en', 'rally.explain.def.right', { who: 'Ann and Bea', n: 2 }, 'Ann and Bea defend the right side.'],
    ['it', 'rally.explain.def.right', { who: 'Ann', n: 1 }, 'Ann difende il lato destro.'],
    ['it', 'rally.explain.def.right', { who: 'Ann e Bea', n: 2 }, 'Ann e Bea difendono il lato destro.']
  ];
  for (const [lang, key, params, want] of cases) assert.equal(format(lang, key, params), want, `${lang} ${key} ${JSON.stringify(params)}`);
});
