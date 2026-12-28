import assert from 'node:assert/strict';
import test from 'node:test';
import { basic, journalSchema, record } from '../src/features/agenda/model.ts';
import {
  activeRoutines,
  firstScheduled,
  routineOn,
  routineSchema,
  routinesOn,
  routinesSchema,
  saveRoutine,
} from '../src/features/agenda/routines.ts';

const monday = '2026-12-28';
const empty = journalSchema.parse({});
const walk = {
  id: 'walk',
  title: 'Walk before work',
  block: 'Morning',
  time: '08:30',
  start: monday,
  days: [],
  once: false,
  goal: basic,
};
const add = (items, patch = {}, day = monday) => saveRoutine(items, { ...walk, ...patch }, day);
const ids = (items) => items.map((r) => r.id);

test('routine schema validates calendar dates, times, and mutually exclusive schedules', () => {
  assert.equal(routineSchema.parse({ ...walk, title: ' Walk ' }).title, 'Walk');
  assert.ok(routineSchema.safeParse({ ...walk, time: '', start: '2028-02-29' }).success);
  for (const patch of [
    { id: ' ' },
    { title: ' ' },
    { start: '2026-02-29' },
    { time: '24:00' },
    { time: '22:60' },
    { time: '3:00' },
    { days: [0, 7] },
    { days: [1, 1] },
    { once: true, days: [1] },
    { once: true, goal: { ...basic, weekly: 2 } },
    { days: [2], goal: { ...basic, weekly: 2 } },
  ]) {
    assert.equal(routineSchema.safeParse({ ...walk, ...patch }).success, false);
  }
});

test('a weekend start opens the first actual scheduled date, even across years', () => {
  assert.equal(firstScheduled({ ...walk, start: '2026-12-27', days: [4, 1] }), monday);
  assert.equal(firstScheduled({ ...walk, start: '2026-12-31', days: [1] }), '2027-01-04');
  assert.equal(firstScheduled({ ...walk, days: [1, 3] }), monday);
  assert.equal(firstScheduled({ ...walk, once: true }), monday);
});

test('only scheduled weekdays appear, sorted by period then time with untimed rows last', () => {
  let items = add({}, { days: [1, 3] });
  items = add(items, { id: 'breakfast', time: '07:45' });
  items = add(items, { id: 'stretch', time: '' });
  items = add(items, { id: 'read', block: 'Evening', time: '20:00' });
  items = add(items, { id: 'shop', block: 'Anytime', days: [0] });
  assert.deepEqual(routinesOn(items, empty, '2026-12-27'), []);
  assert.deepEqual(ids(routinesOn(items, empty, monday)), ['breakfast', 'walk', 'stretch', 'read']);
  assert.deepEqual(ids(routinesOn(items, empty, '2027-01-03')), ['breakfast', 'stretch', 'read', 'shop']);
});

test('effective edits preserve earlier schedules, replace same-day edits, and survive storage', () => {
  const before = add({}, { days: [1] });
  const next = add(before, { days: [3] }, '2026-12-29');
  const final = add(next, { title: 'Evening walk', block: 'Evening', days: [4] }, '2026-12-29');
  const saved = routinesSchema.parse(JSON.parse(JSON.stringify(final)));
  assert.equal(before.walk.length, 1);
  assert.equal(saved.walk.length, 2);
  assert.equal(routineOn(saved, 'walk', '2026-12-27'), undefined);
  assert.deepEqual(routineOn(saved, 'walk', monday).days, [1]);
  assert.equal(routinesOn(saved, empty, monday)[0].title, walk.title);
  assert.deepEqual(routinesOn(saved, empty, '2026-12-30'), []);
  assert.equal(routinesOn(saved, empty, '2026-12-31')[0].title, 'Evening walk');
  assert.equal(routinesSchema.safeParse({ wrong: saved.walk }).success, false);
  assert.equal(routinesSchema.safeParse({ walk: [...saved.walk].reverse() }).success, false);
});

test('an upcoming one-off can be rescheduled without leaving a duplicate due date', () => {
  const items = add({}, { once: true, start: '2026-12-31' }, '2026-12-31');
  const moved = add(items, { once: true, start: '2027-01-02' });
  assert.equal(activeRoutines(moved, monday)[0].start, '2027-01-02');
  assert.deepEqual(routinesOn(moved, empty, monday), []);
  assert.deepEqual(routinesOn(moved, empty, '2026-12-31'), []);
  assert.deepEqual(ids(routinesOn(moved, empty, '2027-01-02')), ['walk']);
  assert.deepEqual(routinesOn(moved, empty, '2027-01-03'), []);
  assert.deepEqual(activeRoutines(moved, '2027-01-03'), []);
});

test('postponement and archiving stop future rows without rewriting history', () => {
  const initial = add({});
  const moved = add(initial, { start: '2027-01-02' }, '2026-12-29');
  assert.deepEqual(ids(routinesOn(moved, empty, monday)), ['walk']);
  assert.deepEqual(routinesOn(moved, empty, '2026-12-30'), []);
  assert.deepEqual(ids(routinesOn(moved, empty, '2027-01-02')), ['walk']);
  const archived = add(moved, { archived: true, start: '2027-01-02' }, '2027-01-03');
  assert.deepEqual(activeRoutines(archived, '2027-01-03'), []);
  assert.deepEqual(routinesOn(archived, empty, '2027-01-03'), []);
  assert.deepEqual(ids(routinesOn(archived, empty, '2027-01-02')), ['walk']);
  const rested = record(empty, '2027-01-03', 'walk', { goal: basic, amount: 0, note: 'Rest' });
  assert.deepEqual(ids(routinesOn(archived, rested, '2027-01-03')), ['walk']);
});

test('a recorded amount retains its actual thresholds after an edit, even on an off day', () => {
  const goal = { ...basic, unit: 'Minutes', minimum: 5, target: 20, stretch: 35 };
  const journal = record(empty, monday, 'walk', { goal, amount: 5 });
  const updated = add(add({}, { goal }), { days: [2], goal: { ...goal, target: 30 } });
  assert.deepEqual(routinesOn(updated, empty, monday), []);
  assert.equal(routinesOn(updated, journal, monday)[0].goal.target, 20);
  assert.equal(routinesOn(updated, journal, '2026-12-29')[0].goal.target, 30);
});

test('flexible weeks count minimum days once, retain the final log, and respect the week start', () => {
  const goal = { ...basic, unit: 'Minutes', minimum: 5, target: 20, weekly: 2 };
  const items = add({}, { goal });
  let journal = record(empty, monday, 'walk', { goal, amount: 5 });
  journal = record(journal, '2026-12-29', 'walk', { goal, amount: 0, note: 'Rest' });
  journal = record(journal, '2026-12-30', 'walk', { goal, amount: 3 });
  assert.deepEqual(ids(routinesOn(items, journal, '2026-12-31')), ['walk']);
  journal = record(journal, '2026-12-31', 'walk', { goal, amount: 40 });
  assert.deepEqual(ids(routinesOn(items, journal, '2026-12-31')), ['walk']);
  assert.deepEqual(routinesOn(items, journal, '2027-01-01'), []);
  assert.deepEqual(routinesOn(items, journal, '2027-01-03', false), []);
  assert.deepEqual(ids(routinesOn(items, journal, '2027-01-03', true)), ['walk']);
  assert.deepEqual(ids(routinesOn(items, journal, '2027-01-04', false)), ['walk']);
  const corrected = record(journal, monday, 'walk');
  assert.deepEqual(ids(routinesOn(items, corrected, '2027-01-01')), ['walk']);
});
