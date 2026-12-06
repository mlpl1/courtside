import test from 'node:test';
import assert from 'node:assert/strict';
import { judge, listFrom } from './check-results.mjs';

const r = (section, name, ok = true) => ({ section, name, ok });
const run = (results, only = '') => ({ only, results });
const list = { phone: ['phone: a', 'phone: b'], theme: ['theme: c'] };
const full = [r('phone', 'phone: a'), r('phone', 'phone: b'), r('theme', 'theme: c')];

test('a full run with every listed check passing passes', () => {
  assert.deepEqual(judge(list, run(full)), { failed: [], missing: [], unlisted: [] });
});
test('a crashed section fails: its crash check fails and the checks after it are missing', () => {
  const crashed = [r('phone', 'phone: a'), r('phone', 'phone: section crashed', false), r('theme', 'theme: c')];
  assert.deepEqual(judge(list, run(crashed)), { failed: ['phone: section crashed'], missing: ['phone: b'], unlisted: [] });
});
test('a failing check fails, whether it is listed or new', () => {
  assert.deepEqual(judge(list, run([...full.slice(0, 2), r('theme', 'theme: c', false), r('theme', 'theme: new', false)])).failed, ['theme: c', 'theme: new']);
});
test('a listed check the run does not have is missing', () => {
  assert.deepEqual(judge(list, run(full.slice(1))).missing, ['phone: a']);
});
test('a whole section that did not run in a full run is missing', () => {
  assert.deepEqual(judge(list, run(full.slice(0, 2))).missing, ['theme: c']);
});
test('a passing check that is not listed is reported', () => {
  assert.deepEqual(judge(list, run([...full, r('theme', 'theme: d')])).unlisted, ['theme: d']);
});
test('a run of one section is judged only on that section', () => {
  assert.deepEqual(judge(list, run([r('theme', 'theme: c')], 'theme')), { failed: [], missing: [], unlisted: [] });
  assert.deepEqual(judge(list, run([], 'theme')).missing, ['theme: c']);
});
test('writing the list replaces the sections that ran and keeps the others in place', () => {
  const after = listFrom(list, run([r('phone', 'phone: a'), r('phone', 'phone: z')], 'phone'));
  assert.deepEqual(after, { phone: ['phone: a', 'phone: z'], theme: ['theme: c'] });
  assert.deepEqual(Object.keys(listFrom(list, run([...full, r('new', 'new: x')]))), ['phone', 'theme', 'new']);
  assert.deepEqual(listFrom(list, run(full.slice(0, 2))), { phone: ['phone: a', 'phone: b'] }, 'a section gone from a full run is dropped');
});
