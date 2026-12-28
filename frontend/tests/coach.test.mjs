import assert from 'node:assert/strict';
import test from 'node:test';
import { coachHint } from '../src/features/agenda/coaching.ts';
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
