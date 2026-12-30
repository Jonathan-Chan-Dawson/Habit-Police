import test from 'node:test';
import assert from 'node:assert/strict';
import { activeStreak, logDemoPractice, saveDemoProgress } from '../src/features/academy/demo-progress.ts';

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

test('demo check-offs announce a new rank, a new level, or both once', () => {
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  for (const [streak, xp, rank, promoted, level] of [
    [2, 0, 'Private', true, undefined],
    [4, 60, 'Corporal', true, undefined],
    [6, 75, 'Sergeant', true, 3],
    [3, 80, 'Private', false, 3],
  ]) {
    const id = 'award-' + streak;
    const initial = { level: 2, xp, day: yesterday.toDateString(), streak, best: streak };
    saveDemoProgress(id, initial);
    assert.deepEqual(logDemoPractice(id, initial).award, { rank, promoted, level });
    assert.equal(logDemoPractice(id, initial), undefined);
  }
  const prior = { level: 3, xp: 10, day: yesterday.toDateString(), streak: 2, best: 5 };
  saveDemoProgress('rebuild', prior);
  assert.equal(logDemoPractice('rebuild', prior).award, undefined);
  saveDemoProgress('mission-first', { ...prior, best: 2 });
  practiceOnce('mission-first', prior, true);
  assert.equal(logDemoPractice('mission-first', prior).award, undefined);
});


import { allPracticedToday, trainedOn, currentLevel } from '../src/features/academy/demo-progress.ts';

test('training and practice share credit in either order, undo only removes evidence', () => {
  for (const missionFirst of [true, false]) {
    const id = 'training-' + missionFirst;
    const start = {level: 1, xp: 75};
    const first = practiceOnce(id, start, missionFirst);
    assert.equal(practicedOn(id, new Date()), !missionFirst);
    assert.equal(first.level, 2);
    assert.equal(allPracticedToday([id], first.day), !missionFirst);
    assert.deepEqual(practiceOnce(id, start, !missionFirst), first);
    assert.equal(allPracticedToday([id], first.day), true);
    undoPractice(id);
    assert.equal(allPracticedToday([id], first.day), false);
    assert.equal(trainedOn(id, new Date()), true);
    assert.equal(practicedOn(id, new Date()), false);
    assert.equal(currentLevel(id, 1), 2);
    assert.equal(practiceOnce(id, start).xp, 0);
  }
});
