import test from 'node:test';
import assert from 'node:assert/strict';
import { basic, journalSchema, record } from '../src/features/agenda/model.ts';
import { routinesOn, saveRoutine } from '../src/features/agenda/routines.ts';
import { recoverItem, recoveryItems } from '../src/features/agenda/task-helpers.ts';

const due = '2026-12-31', today = '2027-01-01', later = '2027-01-02';
const empty = journalSchema.parse({});
const goal = { ...basic, unit: 'Pages', target: 10, minimum: 5, stretch: 20 };
const task = { id: 'book', title: 'Read the draft', block: 'Anytime', days: [], time: '', start: due, once: true, goal };
const saved = saveRoutine({}, task, due);

test('only a past one-off with no entry or an unmet minimum appears unfinished', () => {
  for (const entry of [undefined, { goal, amount: 4 }]) {
    const journal = record(empty, due, task.id, entry);
    assert.deepEqual(recoveryItems(saved, journal, today), saved.book);
  }
  for (const entry of [{ goal, amount: 0, note: 'Rest' }, ...[5, 10, 20].map(amount => ({ goal, amount }))]) {
    const journal = record(empty, due, task.id, entry);
    assert.deepEqual(recoveryItems(saved, journal, today), []);
    assert.equal(recoverItem(task, journal, today), undefined);
  }
  assert.deepEqual(recoveryItems(saved, empty, due), []);
  assert.deepEqual(recoveryItems(saveRoutine(saved, { ...task, start: later }, today), empty, today), []);
  assert.deepEqual(recoveryItems(saveRoutine(saved, { ...task, once: false }, today), empty, today), []);
});

test('moving a partial task once retains its ID, original goal and progress on the due date', () => {
  const journal = record(empty, due, task.id, { goal, amount: 3 });
  const next = recoverItem(task, journal, today);
  const first = saveRoutine(saved, next, today);
  const repeated = saveRoutine(first, next, today);
  assert.deepEqual(first, repeated);
  assert.deepEqual(recoveryItems(repeated, journal, today), []);
  assert.deepEqual(routinesOn(repeated, journal, due), saved.book);
  assert.equal(journal.entries[due].book.amount, 3);
  assert.equal(journal.entries[today], undefined);
  assert.deepEqual(routinesOn(repeated, journal, today).map(item => item.id), [task.id]);
  assert.deepEqual(routinesOn(repeated, journal, later), []);
});

test('only the latest version enters the archive and restoring an unfinished task reschedules it once', () => {
  const dropped = saveRoutine(saved, { ...task, archived: true }, today);
  assert.deepEqual(recoveryItems(dropped, empty, today), []);
  const [item] = recoveryItems(dropped, empty, today, true);
  assert.equal(item.archived, true);
  const restored = saveRoutine(dropped, recoverItem(item, empty, later), later);
  assert.deepEqual(recoveryItems(restored, empty, later, true), []);
  assert.equal(routinesOn(restored, empty, later)[0].start, later);
  assert.deepEqual(routinesOn(restored, empty, today), []);
});

test('restoring respects future dates, recurring schedules and completed one-offs', () => {
  const completed = record(empty, due, task.id, { goal, amount: 10 });
  for (const item of [task, { ...task, start: later }, { ...task, once: false, days: [2, 4] }]) {
    const archived = { ...item, archived: true };
    const journal = item === task ? completed : empty;
    const next = recoverItem(archived, journal, today);
    assert.deepEqual(next, { ...item, archived: false });
    assert.deepEqual(routinesOn(saveRoutine({}, next, today), journal, today), []);
  }
});

test('a focus session blocks changes only to its own item', () => {
  assert.equal(recoverItem(task, empty, today, task.id), undefined);
  assert.equal(recoverItem({ ...task, archived: true }, empty, today, task.id), undefined);
  assert.equal(recoverItem(task, empty, today, 'another').start, today);
});
