import assert from 'node:assert/strict';
import test from 'node:test';
import {
  achieved,
  basic,
  dateKey,
  goalFor,
  goalSchema,
  journalSchema,
  record,
  summary,
  tier,
  weekCount,
} from '../src/features/agenda/model.ts';

const goal = { ...basic, unit: 'Minutes', minimum: 2, target: 10, stretch: 20, weekly: 3 };
const day = '2026-12-28';
const blank = journalSchema.parse({});
const entry = (amount) => ({ goal, amount });

test('default checkoffs work without an existing journal', () => {
  assert.deepEqual(goalFor(blank, 'a', day), basic);
  assert.equal(achieved({ goal: basic, amount: 1 }), true);
  assert.equal(achieved(), false);
});

test('invalid or ambiguous targets are rejected', () => {
  for (const patch of [
    { target: 0 },
    { minimum: 10 },
    { stretch: 10 },
    { weekly: 8 },
    { unit: 'Check' },
    { target: 3.5 },
  ])
    assert.equal(goalSchema.safeParse({ ...goal, ...patch }).success, false);
  assert.equal(goalSchema.safeParse(goal).success, true);
});

test('minimum counts once, partial and rest never count as a win', () => {
  assert.deepEqual(
    [1, 2, 10, 20, 21].map((n) => tier(entry(n))),
    ['Started', 'Minimum', 'Done', 'Extra', 'Extra'],
  );
  assert.deepEqual(
    [1, 2, 10, 20].map((n) => achieved(entry(n))),
    [false, true, true, true],
  );
  assert.equal(achieved({ ...entry(0), note: 'Rest' }), false);
});

test('calendar week starts locally and respects Sunday preference', () => {
  const journal = record(record(blank, day, 'a', entry(2)), dateKey(day, -1), 'a', entry(10));
  assert.equal(weekCount(journal, 'a', day), 1);
  assert.equal(weekCount(journal, 'a', day, true), 2);
  assert.equal(weekCount(journal, 'a', dateKey(day, -1)), 1);
  assert.equal(dateKey('2026-12-31', 1), '2027-01-01');
  assert.equal(dateKey('2024-03-01', -1), '2024-02-29');
});

test('editing and clearing one entry preserves other habits and previous snapshots', () => {
  const j = record(record(blank, day, 'a', entry(10)), day, 'b', entry(5));
  const next = record({ ...j, goals: { a: basic } }, day, 'a', entry(2));
  assert.deepEqual(goalFor(next, 'a', day), goal);
  assert.deepEqual(goalFor(next, 'a', dateKey(day, 1)), basic);
  assert.equal(j.entries[day].a.amount, 10);
  assert.deepEqual(record(next, day, 'a', entry(0)).entries[day], { b: entry(5) });
  assert.deepEqual(blank.entries, {});
});

test('rolling totals separate units, missing days and rests', () => {
  let j = blank;
  for (const [offset, value] of [
    [0, entry(2)],
    [-1, entry(1)],
    [-2, { ...entry(0), note: 'Rest' }],
    [-6, { amount: 8, goal: { ...goal, unit: 'Pages' } }],
    [-7, entry(20)],
  ])
    j = record(j, dateKey(day, offset), 'a', value);
  assert.deepEqual(summary(j, 'a', day, 7), {
    wins: 2,
    rests: 1,
    recorded: 4,
    minimum: 2,
    totals: { Minutes: 3, Pages: 8 },
  });
  assert.equal(summary(j, 'a', day, 30).wins, 3);
});
