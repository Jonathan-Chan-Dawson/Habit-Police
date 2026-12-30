import test from 'node:test';
import assert from 'node:assert/strict';
import { basic, jailCheckIn, journalSchema, record, summary, weekCount } from '../src/features/agenda/model.ts';
import { agendaFor, completed } from '../src/features/agenda/schedule.ts';
import { periods, reviewSummary } from '../src/features/agenda/review-summary.ts';
import { reconcile, ConcurrentEdit } from '../src/services/planner-sync.ts';
import { backup } from '../src/services/workspace.ts';

const monday = '2026-12-28';
const tuesday = '2026-12-29';
const scroll = { id: 'scroll', kind: 'jail', habit: 'Scrolling', source: 'server', cleanDays: 2 };
const read = { id: 'read', kind: 'academy', habit: 'Reading', source: 'server' };
const answer = note => ({ goal: basic, amount: 0, note });
const rows = (journal, roster) => agendaFor({
  today: tuesday, date: tuesday, journal, roster, routines: {}, pins: roster.map(m => m.id),
  weekdays: {}, sunday: false,
});

test('Jail reads journal-only answers, retains old notes and defers to a filed incident', () => {
  for (const value of ['Avoided', 'Close call', 'It happened']) {
    assert.equal(jailCheckIn(answer(value), false), value);
    assert.equal(jailCheckIn(undefined, false, value), value);
    assert.equal(jailCheckIn(answer(value), true, value), 'It happened');
  }
  assert.equal(jailCheckIn(answer('Close call'), false, 'Avoided'), 'Close call');
  assert.equal(jailCheckIn(undefined, false), undefined);
  assert.equal(jailCheckIn(answer('Rest'), false), undefined);
  assert.equal(jailCheckIn(answer('Small step'), false), undefined);
});

test('replacing or clearing a resisted urge only changes that date, even after a reload', () => {
  const prior = record(journalSchema.parse({}), monday, scroll.id, answer('Close call'));
  let journal = prior;
  for (const [note, win] of [
    ['Avoided', true], ['Close call', true], ['Close call', true],
    ['It happened', false], ['Avoided', true], [undefined, false],
  ]) {
    journal = record(journal, tuesday, scroll.id, note && answer(note));
    journal = journalSchema.parse(JSON.parse(JSON.stringify(journal)));
    assert.equal(completed(rows(journal, [scroll])[0]), win);
    assert.equal(weekCount(journal, scroll.id, tuesday), win ? 2 : 1);
    assert.equal(summary(journal, scroll.id, tuesday, 7).wins, win ? 2 : 1);
    for (const period of periods) {
      const report = reviewSummary({}, journal, tuesday, period, [scroll]);
      assert.equal(report.practiceDays, win ? 2 : 1);
      assert.deepEqual(report.habits[0].records.map(r => r.entry.note),
        win ? [note, 'Close call'] : ['Close call']);
    }
  }
  assert.deepEqual(journal, prior);
  assert.equal(scroll.cleanDays, 2);
});

test('a cross-device edit keeps one daily answer and the exact measured practice total', () => {
  const settings = { viewMode: 'Detective', sunday: false };
  const base = backup.parse({ settings, journal: {}, checks: {}, offsets: {} });
  const local = structuredClone(base);
  local.journal = record(local.journal, tuesday, scroll.id, answer('Close call'));
  local.notes.scroll = { day: tuesday, value: 'Close call' };
  const other = structuredClone(base);
  other.settings.viewMode = 'Minimal';
  const goal = { ...basic, unit: 'Pages', target: 10, minimum: 5 };
  other.journal = record(other.journal, tuesday, read.id, { goal, amount: 6 });
  const merged = reconcile(base, local, other);
  assert.equal(merged.settings.viewMode, 'Minimal');
  assert.deepEqual(merged.notes, local.notes);
  const roster = [scroll, { ...read, lastSeen: tuesday, lastPractice: tuesday }];
  assert.deepEqual(rows(merged.journal, roster).map(completed), [true, true]);
  const report = reviewSummary({}, merged.journal, tuesday, 7, roster);
  assert.equal(report.practiceDays, 1);
  assert.deepEqual(report.counts, { full: 1, minimum: 1, partial: 0, rest: 0 });
  assert.deepEqual(report.habits.find(h => h.id === read.id).totals, { Pages: 6 });

  // A separately filed incident takes precedence without destroying the local history.
  const filed = [{ ...scroll, lastSeen: tuesday }, roster[1]];
  assert.deepEqual(rows(merged.journal, filed).map(completed), [false, true]);
  assert.equal(reviewSummary({}, merged.journal, tuesday, 7, filed).counts.full, 0);
  assert.deepEqual(merged.journal.entries[tuesday].scroll, answer('Close call'));
  const conflict = structuredClone(other);
  conflict.journal = record(conflict.journal, tuesday, scroll.id, answer('It happened'));
  conflict.notes.scroll = { day: tuesday, value: 'It happened' };
  assert.throws(() => reconcile(base, local, conflict), ConcurrentEdit);
});
