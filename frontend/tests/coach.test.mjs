import assert from 'node:assert/strict';
import test from 'node:test';
import { coachHint, deskPrompt, suggestionsForToday, suggestionAction } from '../src/features/agenda/coaching.ts';
import { basic, journalSchema } from '../src/features/agenda/model.ts';
import { routinesOn } from '../src/features/agenda/routines.ts';

const today = '2027-01-04';
const pages = { ...basic, target: 10, minimum: 3, stretch: 15, unit: 'Pages' };
const read = {
  id: 'read', title: 'Read', start: '2026-12-01', days: [], block: 'Evening',
  time: '', once: false, goal: pages,
};
const task = {
  ...read, id: 'call', title: 'Call back', goal: basic, once: true,
  time: '09:30', block: 'Morning', start: today,
};
const routines = { read: [read] };
const entry = (amount, goal = pages) => ({ amount, goal });

test('Bean opens the current measured item and uses the saved goal without changing credit', () => {
  const goal = { ...pages, minimum: 0 };
  const row = { item: { ...read, title: 'Reading', goal: { ...goal, target: 30 } }, entry: entry(4, goal) };
  const list = [{ row, time: '' }];
  assert.deepEqual(deskPrompt(list, {}, '19:00', false), { id: 'read', title: 'Reading', detail: '6 pages to go' });
  assert.equal(row.entry.amount, 4);
  row.entry = entry(2);
  assert.equal(deskPrompt(list, {}, '19:00', true).detail, '1 page to your minimum');
  row.entry = entry(3);
  assert.equal(deskPrompt(list, {}, '19:00', false), undefined);
});

test('Bean leaves skipped, untouched, archived, future, filed and suspect rows alone', () => {
  const rows = [
    { item: task, entry: { amount: 0, note: 'Rest', goal: basic } },
    { item: task, member: { kind: 'jail' } },
    { item: task, member: { kind: 'academy', archived: true } },
    { item: task, filed: true },
  ].map(row => ({ row, time: '09:30' }));
  rows.push({ row: { item: task }, time: '' }, { row: { item: task }, time: '12:00' });
  assert.equal(deskPrompt(rows, {}, '10:00', false), undefined);
  assert.equal(deskPrompt(rows, {}, '12:00', false).detail, 'Scheduled for 12:00');
});

test('Bean resumes a routine at the first unchecked step', () => {
  const row = { item: { ...task, steps: ['Shoes', 'Keys'] }, entry: { ...entry(0, basic), checked: [0] } };
  assert.equal(deskPrompt([{ row, time: '' }], {}, '12:00', false).detail, 'Next up · Keys');
});

function hint(entries, items = routines, pace = {}, sunday = false) {
  const journal = journalSchema.parse({ entries, ...pace });
  const rows = routinesOn(items, journal, today, sunday);
  return coachHint(rows, items, journal, today, sunday);
}

test('a partial entry comes first and the next step uses its goal without changing the journal', () => {
  const journal = journalSchema.parse({ entries: { [today]: { read: entry(2) } } });
  const before = structuredClone(journal);
  const items = { call: [task], read: [{ ...read, goal: basic }] };
  const rows = routinesOn(items, journal, today);
  assert.equal(rows[0].id, 'call');
  assert.deepEqual(coachHint(rows, items, journal, today, false), {
    title: 'Read',
    message: '2 pages logged today. Add 1 page to reach your minimum.',
    source: undefined,
  });
  assert.deepEqual(journal, before);
});

test('a rest, completed minimum, blank schedule or an off-schedule entry creates no pressure', () => {
  assert.equal(hint({}, {}), undefined);
  assert.equal(hint({ [today]: { read: { ...entry(0), note: 'Rest' } } }), undefined);
  assert.equal(hint({ [today]: { read: entry(3) } }, routines, { stretchDay: today }), undefined);
  assert.equal(hint({ [today]: { read: entry(15) } }), undefined);
  for (const changes of [{ archived: true }, { start: '2027-01-05' }, { days: [2] }, { once: true }]) {
    assert.equal(hint({ [today]: { read: entry(1) } }, { read: [{ ...read, ...changes }] }), undefined);
  }
});

test('light and stretch use the selected pace and fall back to a capped, unit-aware step', () => {
  assert.equal(hint({}, routines, { light: today }).message, 'Start with 3 pages to reach your minimum.');
  const stretch = hint({ [today]: { read: entry(1) } }, routines, { stretchDay: today });
  assert.equal(stretch.message, '1 page logged today. Add 1 page toward your stretch goal of 15.');
  const goal = { ...basic, unit: 'Minutes', target: 6 };
  const items = { read: [{ ...read, goal }] };
  assert.equal(hint({}, items, { stretchDay: today }).message, 'Start with 5 minutes toward your target of 6.');
  assert.equal(hint({ [today]: { read: entry(5, goal) } }, items).message,
    '5 minutes logged today. Add 1 minute to reach your target.');
});

test('only a comparable dated log from the past week can supply a calendar link', () => {
  const entries = {
    '2026-12-27': { read: entry(10) },
    '2026-12-28': { read: entry(4) },
    '2027-01-02': { read: { ...entry(0), note: 'Rest' } },
    '2027-01-03': { other: entry(13), read: entry(1, basic) },
    '2027-01-05': { read: entry(15) },
  };
  assert.deepEqual(hint(entries).source, { date: '2026-12-28', label: '4 pages' });
  const renamed = { read: [read, { ...read, effective: '2026-12-31', title: 'Study' }] };
  assert.equal(hint(entries, renamed).source, undefined);
  delete entries['2026-12-28'];
  assert.equal(hint(entries).source, undefined);
});

test('a one-time task names its due time, asks for an explicit check and never replays stale history', () => {
  const items = { call: [task] };
  const check = entry(1, basic);
  const result = hint({ '2027-01-03': { call: check } }, items);
  assert.equal(result.message, 'Due today at 09:30. Check it off when you finish.');
  assert.equal(result.source, undefined);
  assert.equal(hint({ [today]: { call: check } }, items), undefined);
});

test('a flexible routine respects the week boundary even if a partial row stays visible', () => {
  const goal = { ...pages, weekly: 1 };
  const items = { read: [{ ...read, goal }] };
  const entries = { '2027-01-03': { read: entry(5, goal) }, [today]: { read: entry(1, goal) } };
  assert.equal(hint(entries, items, {}, true), undefined);
  assert.equal(hint(entries, items, {}, false).title, 'Read');
});

test('Bean prioritizes due work, respects time budgets and skips finished check-ins', () => {
  const due = { row: { item: task }, time: '09:30' };
  const later = { row: { item: read }, time: '21:00' };
  const done = { row: { item: task, entry: entry(1, basic) }, time: '' };
  const long = { mission: { active: true, minutes: 25, startedAt: 123 }, time: '' };
  const slip = { row: { item: task, member: { kind: 'jail' }, filed: true }, time: '' };
  const list = [later, done, long, due, slip];
  assert.deepEqual(suggestionsForToday(list, {}, '10:00'), [long, due, later]);
  assert.equal(suggestionsForToday(list, {}, '10:00', 5)[0], due);
  assert.deepEqual(suggestionsForToday([done, slip], {}, '10:00'), []);
});

test('Bean offers one direct action matching the actual item and remaining minutes', () => {
  const action = (item, member, entry) => suggestionAction({ row: { item, member, entry } });
  assert.equal(action(read).label, 'Log pages');
  assert.equal(action(task).label, 'Open task');
  assert.equal(action(task, { kind: 'jail' }).label, 'Check in');
  assert.equal(action(task, { kind: 'academy' }).minutes, 5);
  const timed = { ...task, goal: { ...basic, unit: 'Minutes', target: 25 } };
  assert.equal(action(timed).minutes, 5);
  assert.equal(action(timed, undefined, { amount: 23 }).minutes, 2);
  assert.equal(action({ ...task, steps: ['A','B'] }, undefined, { checked: [0] }).label, 'Continue routine');
  assert.equal(suggestionAction({ mission: { startedAt: '2026-12-29' } }).label, 'Continue mission');
});
