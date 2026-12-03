import test from 'node:test';
import assert from 'node:assert/strict';
import { compare } from './diff-results.mjs';

const r = (name, ok) => ({ name, ok });

test('a check that passed before and fails now is a new failure', () => {
  assert.deepEqual(compare([r('a', true), r('b', true)], [r('a', true), r('b', false)]).failures, ['b']);
});
test('a check that failed before and still fails is not a new failure', () => {
  assert.deepEqual(compare([r('a', false)], [r('a', false)]).failures, []);
});
test('a check missing from the new run is listed for review, not failed', () => {
  assert.deepEqual(compare([r('a', true), r('gone', true)], [r('a', true)]), { failures: [], missing: ['gone'] });
});
test('a check that only exists in the new run is neither a failure nor missing', () => {
  assert.deepEqual(compare([r('a', true)], [r('a', true), r('extra', false)]), { failures: [], missing: [] });
});
