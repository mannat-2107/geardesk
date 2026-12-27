import test from 'node:test';
import assert from 'node:assert/strict';
import { expandDays } from '../src/services/days.js';

test('includes both ends and crosses months', () => {
  assert.deepEqual(expandDays('2027-01-31', '2027-02-01'), ['2027-01-31', '2027-02-01']);
});
test('rejects a reversed range', () => {
  assert.throws(() => expandDays('2027-01-02', '2027-01-01'), RangeError);
});
test('rejects more than 14 days', () => {
  assert.throws(() => expandDays('2027-01-01', '2027-01-15'), RangeError);
});
