import test from 'node:test';
import assert from 'node:assert/strict';
import { shiftGroup } from '../src/services/attempt.ts';

test('shift rolls at local midnight and ignores cancelled and undated history', () => {
  const date = new Date(2026, 11, 25, 9);
  const future = {
    active: true,
    plan: { when: '2026-12-26 00:00', zone: Intl.DateTimeFormat().resolvedOptions().timeZone },
  };
  assert.equal(shiftGroup(future, date), 'upcoming');
  assert.equal(shiftGroup({ ...future, startedAt: date.toISOString() }, date), 'today');
  assert.equal(shiftGroup(future, new Date(2026, 11, 26)), 'today');
  assert.equal(shiftGroup({ active: true }, date), 'today');
  assert.equal(shiftGroup({ active: false }, date), 'history');
  const done = { active: false, finishedOn: '2026-12-25' };
  assert.equal(shiftGroup(done, date), 'done');
  assert.equal(shiftGroup({ ...done, cancelled: true }, date), 'history');
  assert.equal(shiftGroup(done, new Date(2026, 11, 26)), 'history');
});
