import assert from 'node:assert/strict';
import test from 'node:test';
import { basic, journalSchema } from '../src/features/agenda/model.ts';
import { reviewSummary } from '../src/features/agenda/review-summary.ts';

const pages = { ...basic, unit: 'Pages', target: 10, minimum: 3, stretch: 15 };
const minutes = { ...basic, unit: 'Minutes', target: 20 };
const read = {
  id: 'read', title: 'Read', start: '2024-01-01', days: [], once: false, goal: pages,
  block: 'Morning', time: '',
};
const call = { ...read, id: 'call', title: 'Call back', once: true, goal: basic };
const walk = { ...read, id: 'walk', title: 'Walk', goal: basic };
const routines = { read: [read], call: [call], walk: [walk] };
const checked = { goal: basic, amount: 1 };
const reviewed = (entries, period = 7, today = '2025-01-03', items = routines) =>
  reviewSummary(items, journalSchema.parse({ entries }), today, period);

test('practice days count distinct dates, full targets include stretches, and tasks stay separate', () => {
  const report = reviewed({
    '2024-12-29': { read: { goal: pages, amount: 1 } },
    '2024-12-30': { read: { goal: pages, amount: 0, note: 'Rest' } },
    '2025-01-01': { read: { goal: pages, amount: 3 } },
    '2025-01-02': { read: { goal: pages, amount: 18 }, walk: checked },
    '2025-01-03': { call: checked },
  });
  assert.equal(report.from, '2024-12-28');
  assert.equal(report.practiceDays, 2);
  assert.deepEqual(report.counts, { full: 2, minimum: 1, partial: 1, rest: 1 });
  assert.equal(report.tasks.counts.full, 1);
  assert.equal(report.tasks.records[0].title, call.title);
  const book = report.habits.find(h => h.id === 'read');
  assert.deepEqual(book.totals, { Pages: 22 });
  assert.deepEqual(book.records.map(r => r.date), ['2025-01-02', '2025-01-01', '2024-12-30', '2024-12-29']);
});

test('an empty window has no invented dates, missed goals, game activity or future results', () => {
  const report = reviewed({
    '2024-12-27': { walk: checked },
    '2024-12-28': { read: { goal: pages, amount: 0 } },
    '2025-01-01': { recruit: checked, suspect: { goal: basic, amount: 0, note: 'Avoided' } },
    '2025-01-04': { read: { goal: pages, amount: 20 } },
  });
  assert.equal(report.practiceDays, 0);
  assert.deepEqual(report.habits, []);
  assert.deepEqual(report.tasks.records, []);
  assert.deepEqual(report.counts, { full: 0, minimum: 0, partial: 0, rest: 0 });
});

test('historical titles and task type follow effective dates, units and thresholds use the entry', () => {
  const renamed = { ...read, title: 'Book club', effective: '2024-12-31', goal: minutes };
  const moved = { ...renamed, start: '2025-01-15', effective: '2025-01-02', archived: true };
  const task = { ...read, title: 'Pick a book', once: true };
  const items = { read: [task, { ...read, effective: '2024-12-30' }, renamed, moved] };
  const report = reviewed({
    '2024-12-29': { read: checked },
    '2024-12-30': { read: { goal: pages, amount: 10 } },
    '2024-12-31': { read: { goal: pages, amount: 3 } },
    '2025-01-02': { read: { goal: minutes, amount: 5 } },
  }, 7, '2025-01-03', items);
  assert.equal(report.tasks.records[0].title, 'Pick a book');
  assert.equal(report.habits.length, 1);
  const [group] = report.habits;
  assert.deepEqual(group.totals, { Minutes: 5, Pages: 13 });
  assert.deepEqual(group.counts, { full: 1, minimum: 1, partial: 1, rest: 0 });
  assert.equal(group.title, 'Book club');
  assert.equal(group.records.at(-1).title, 'Read');
});

test('30 and 365 day windows include the first and last local date across leap day and DST', () => {
  const entries = {
    '2024-02-29': { walk: checked },
    '2024-03-01': { walk: checked },
    '2024-11-03': { walk: checked },
    '2025-01-29': { walk: checked },
    '2025-01-30': { walk: checked },
    '2025-02-28': { walk: checked },
  };
  const year = reviewed(entries, 365, '2025-02-28');
  assert.equal(year.from, '2024-03-01');
  assert.equal(year.practiceDays, 5);
  const month = reviewed(entries, 30, '2025-02-28');
  assert.equal(month.from, '2025-01-30');
  assert.equal(month.practiceDays, 2);
  const leap = reviewed(entries, 7, '2024-03-06');
  assert.equal(leap.from, '2024-02-29');
  assert.equal(leap.practiceDays, 2);
});

test('HQ reviews include recruits and avoided days without giving credit for incidents', () => {
  const roster = [
    { id: 'recruit', kind: 'academy', habit: 'Write' },
    { id: 'suspect', kind: 'jail', habit: 'Scrolling', lastSeen: '2025-01-03' },
  ];
  const incident = note => ({ goal: basic, amount: 0, note });
  const journal = journalSchema.parse({ entries: {
    '2024-12-30': { suspect: incident('It happened') },
    '2024-12-31': { suspect: incident('Close call') },
    '2025-01-01': { suspect: incident('Avoided') },
    '2025-01-02': { recruit: checked, walk: checked },
    '2025-01-03': { suspect: incident('Avoided'), call: checked },
  } });
  const review = reviewSummary(routines, journal, '2025-01-03', 7, roster);
  assert.equal(review.practiceDays, 2);
  assert.equal(review.counts.full, 3);
  assert.equal(review.tasks.counts.full, 1);
  assert.deepEqual(review.habits.map(h => h.title).sort(), ['Scrolling', 'Walk', 'Write']);
});
