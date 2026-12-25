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

import { practiceOnce, practicedOn, undoPractice } from '../src/features/academy/demo-progress.ts';
test('quick log and profile share a single reversible promotion', () => {
  const id = 'practice-test',
    initial = { level: 1, xp: 75 };
  const next = practiceOnce(id, initial);
  assert.equal(next.level, 2);
  assert.equal(next.xp, 0);
  assert.equal(practiceOnce(id, initial), undefined);
  assert.equal(practicedOn(id, new Date()), true);
  undoPractice(id);
  assert.equal(practicedOn(id, new Date()), false);
  assert.deepEqual(practiceOnce(id, initial), next);
});

test('practice carries excess XP into the next level without repeating the award', () => {
  const id = 'carry-test';
  const initial = { level: 8, xp: 84 };
  const result = practiceOnce(id, initial);
  assert.equal(result.level, 9);
  assert.equal(result.xp, 9);
  assert.equal(practiceOnce(id, initial), undefined);
});
