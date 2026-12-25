import test from 'node:test';
import assert from 'node:assert/strict';
import { activeStreak } from '../src/features/academy/demo-progress.ts';

test('demo streaks span consecutive local practice days and expire after a gap', () => {
  const progress = { xp: 75, level: 5, streak: 6 };
  const date = new Date();
  assert.equal(activeStreak({ ...progress, day: null }), 0);
  assert.equal(activeStreak({ ...progress, day: date.toDateString() }), 6);
  date.setDate(date.getDate() - 1);
  assert.equal(activeStreak({ ...progress, day: date.toDateString() }), 6);
  date.setDate(date.getDate() - 1);
  assert.equal(activeStreak({ ...progress, day: date.toDateString() }), 0);
});
