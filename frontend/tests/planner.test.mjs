import assert from 'node:assert/strict';
import test from 'node:test';
import { shiftAlerts, upcoming } from '../src/features/agenda/reminders.ts';
import { reconcileSteps, saveRoutine } from '../src/features/agenda/routines.ts';
import { activity, agendaFor, assignmentsOn, checklistTime, completed, dailyList, dayStats, schedule } from '../src/features/agenda/schedule.ts';
import { startFocus } from '../src/features/agenda/focus.ts';
import { basic, changePace, journalSchema, nextStep, paceFor, record, resistanceStreak, suggestedGoal, unitName } from '../src/features/agenda/model.ts';
import { orderedStorage, personalOnly, workspace, WorkspaceConflict } from '../src/services/workspace.ts';

const monday = '2026-12-28';
const tuesday = '2026-12-29';
const wednesday = '2026-12-30';

test('checklist captions never add a repeat to a one-off', () => {
  assert.equal(checklistTime(''), '');
  assert.equal(checklistTime('09:00'), '09:00');
  assert.equal(checklistTime('', []), 'Daily');
  assert.equal(checklistTime('08:00', [1, 2, 3, 4, 5]), '08:00 · Weekdays');
  assert.equal(checklistTime(undefined, [0, 6]), 'Weekends');
  assert.equal(checklistTime('', [3, 1, 5]), 'Mon, Wed, Fri');
  assert.equal(checklistTime('', [], 3), '3 days a week');
});

test('both resistance wins count once and corrections preserve earlier wins', () => {
  let journal = journalSchema.parse({});
  for (const [day, note] of [[monday, 'Avoided'], [tuesday, 'Close call'], [wednesday, 'Avoided']]) {
    journal = record(journal, day, 'later', { goal: basic, amount: 0, note });
  }
  assert.equal(resistanceStreak(journal, 'later', wednesday, 'Avoided'), 3);
  assert.equal(resistanceStreak(journal, 'later', wednesday, 'Close call'), 3);
  assert.equal(resistanceStreak(journal, 'later', wednesday, 'It happened'), 0);
  journal = record(journal, wednesday, 'later');
  assert.equal(resistanceStreak(journal, 'later', wednesday), 2);
  assert.equal(resistanceStreak(journal, 'later', '2026-12-31'), 0);
  assert.equal(resistanceStreak(journal, 'other', wednesday), 0);
});

const pages = { ...basic, unit: 'Pages', minimum: 3, target: 10 };
const read = {
  id: 'read', title: 'Read', start: monday, block: 'Evening', time: '20:00',
  days: [], once: false, goal: pages,
};
const walk = { id: 'walk', kind: 'academy', habit: 'Walk' };
const scroll = { id: 'scroll', kind: 'jail', habit: 'Late scrolling' };
const checked = { goal: basic, amount: 1 };
const note = (value) => ({ goal: basic, amount: 0, note: value });
const empty = journalSchema.parse({});

test('the suggested pace resets at midnight without rewriting measured goals or checks', () => {
  const goal = { ...pages, stretch: 20 };
  const light = changePace(empty, monday, 'Light');
  assert.equal(suggestedGoal(goal, paceFor(light, monday)), 3);
  assert.equal(nextStep(goal, 1, paceFor(light, monday)), 2);
  const stretch = changePace(light, monday, 'Stretch');
  const saved = personalOnly(workspace.parse({ checks: {}, offsets: {}, journal: stretch }));
  assert.equal(suggestedGoal(goal, paceFor(saved.journal, monday)), 20);
  assert.equal(suggestedGoal(basic, 'Stretch'), 1);
  assert.equal(suggestedGoal(pages, 'Stretch'), 10);
  assert.equal(paceFor(saved.journal, tuesday), 'Regular');
  assert.equal(paceFor(changePace(stretch, monday, 'Regular'), monday), 'Regular');
  assert.equal(goal.target, 10);
  assert.equal(unitName(goal, 1), 'page');
  assert.equal(unitName(goal, 2), 'pages');
});

test('minute quick-adds stop at the next goal and respect the journal limit', () => {
  const goal = { ...basic, unit: 'Minutes', target: 12, minimum: 3, stretch: 18 };
  assert.equal(nextStep(goal, 0, 'Regular'), 5);
  assert.equal(nextStep(goal, 10, 'Regular'), 2);
  assert.equal(nextStep(goal, 17, 'Stretch'), 1);
  assert.equal(nextStep(goal, 99998, 'Regular'), 1);
  assert.equal(nextStep(goal, 99999, 'Regular'), 0);
});

test('a stale tab cannot overwrite personal entries with an older game snapshot', async () => {
  const saved = new Map();
  const driver = {
    getItem: async key => saved.get(key) ?? null,
    setItem: async (key, value) => { saved.set(key, value); },
  };
  const first = orderedStorage(driver, true);
  const second = orderedStorage(driver, true);
  await first.write('a', { routines: {} });
  await second.read('a');
  await first.write('a', { routines: { read } });
  await second.write('a', { routines: {} });
  await assert.rejects(second.write('a', { routines: {}, checks: {} }), WorkspaceConflict);
  assert.deepEqual(JSON.parse(await second.read('a')), { routines: { read } });
  await second.write('a', { routines: { read }, checks: {} });
});

test('old mission workspaces open unchanged with no routines or active focus', () => {
  const legacy = {
    checks: { plan: [0, 2] }, offsets: { plan: -12 }, steps: { plan: ['Open book'] },
    pins: ['walk'], weekdays: { walk: [1, 2] }, notes: { scroll: { day: monday, value: 'Avoided' } },
    journal: { ...empty, entries: { [monday]: { walk: checked } } },
  };
  const restored = workspace.parse(JSON.parse(JSON.stringify(legacy)));
  assert.deepEqual(restored, { ...legacy, routines: {}, reminderTimes: {}, starts: {} });
  assert.equal(restored.focus, undefined);
  assert.deepEqual(workspace.parse({ checks: {}, offsets: {} }).pins, []);
  assert.equal(workspace.safeParse({ ...legacy, checks: { plan: [-1] } }).success, false);
});

test('demo reload keeps personal routines, journal snapshots and focus, clearing sample game data', () => {
  const focus = startFocus('read', 'Read', tuesday, 15, 5000);
  const journal = {
    goals: { walk: basic }, light: tuesday,
    entries: {
      [monday]: { read: { goal: pages, amount: 4 }, walk: checked },
      [tuesday]: { read: note('Rest') },
      [wednesday]: { scroll: note('Close call') },
    },
  };
  const full = workspace.parse({
    journal, focus, routines: { read: [read] }, reminderTimes: { 'habit:walk': '08:00' },
    pins: ['walk'], starts: { walk: monday }, weekdays: { walk: [1] }, notes: { scroll: { day: wednesday, value: 'Close call' } },
    steps: { plan: ['Step'] }, checks: { plan: [0] }, offsets: { plan: 60 },
  });
  const restored = workspace.parse(JSON.parse(JSON.stringify(personalOnly(full))));
  assert.deepEqual(restored, {
    routines: { read: [read] }, focus, reminderTimes: {},
    journal: {
      goals: {}, light: tuesday,
      entries: { [monday]: { read: { goal: pages, amount: 4 } }, [tuesday]: { read: note('Rest') } },
    },
    pins: [], starts: {}, weekdays: {}, notes: {}, steps: {}, checks: {}, offsets: {},
  });
  assert.deepEqual(full.journal, journal);
  assert.equal(personalOnly({ ...full, focus: { ...focus, id: 'walk' } }).focus, undefined);
  assert.deepEqual(personalOnly(workspace.parse({ checks: {}, offsets: {} })).journal, empty);
});

// Hold the first write so the tests exercise an actual overlapping read and save.
function delayedStorage() {
  const gate = Promise.withResolvers();
  const saved = new Map();
  const calls = [];
  const storage = orderedStorage({
    async getItem(key) {
      calls.push('read ' + key);
      return saved.get(key) ?? null;
    },
    async setItem(key, json) {
      calls.push('write ' + key);
      if (calls.length === 1) await gate.promise;
      saved.set(key, json);
    },
  });
  return { storage, gate, calls };
}

test('each owner can save independently while a returning owner reads their latest snapshot', async () => {
  const { storage, gate, calls } = delayedStorage();
  const first = storage.write('a', { day: monday });
  const next = { day: tuesday };
  const second = storage.write('a', next);
  next.day = wednesday;
  const returning = storage.read('a');
  await storage.write('b', { day: wednesday });
  assert.deepEqual(JSON.parse(await storage.read('b')), { day: wednesday });
  assert.deepEqual(calls, ['write a', 'write b', 'read b']);
  gate.resolve();
  await Promise.all([first, second]);
  assert.deepEqual(JSON.parse(await returning), { day: tuesday });
  assert.deepEqual(calls.slice(-2), ['write a', 'read a']);
});

test('a rejected save reports its failure and the next queued save can still succeed', async () => {
  const { storage, gate } = delayedStorage();
  const first = storage.write('a', { day: monday });
  const second = storage.write('a', { day: tuesday });
  const read = storage.read('a');
  gate.reject(new Error('storage unavailable'));
  await assert.rejects(first, /storage unavailable/);
  await second;
  assert.deepEqual(JSON.parse(await read), { day: tuesday });
  await storage.write('a', { day: wednesday });
  assert.deepEqual(JSON.parse(await storage.read('a')), { day: wednesday });
});

test('a failed last write releases the owner and leaves the saved journal readable', async () => {
  const { storage, gate } = delayedStorage();
  const failed = storage.write('a', { day: monday });
  gate.reject(new Error('out of space'));
  await assert.rejects(failed, /out of space/);
  assert.equal(await storage.read('a'), null);
  const journal = { ...empty, entries: { [tuesday]: { walk: checked } } };
  await storage.write('a', { journal });
  assert.deepEqual(JSON.parse(await storage.read('a')), { journal });
});

function agenda(date, overrides = {}) {
  return agendaFor({
    today: tuesday, date, routines: {}, journal: empty, sunday: false,
    roster: [walk, scroll], pins: ['walk'], weekdays: {}, ...overrides,
  });
}
const ids = (rows) => rows.map((row) => row.item.id);

test('a future habit stays out of today’s count, respects weekdays and preserves earlier checks', () => {
  const plan = { starts: { walk: wednesday }, weekdays: { walk: [2, 3] } };
  assert.equal(dayStats(agenda(tuesday, plan), []).total, 0);
  const first = agenda(wednesday, plan);
  assert.equal(first[0].item.start, wednesday);
  assert.equal(dayStats(first, []).total, 1);
  assert.deepEqual(agenda('2026-12-31', plan), []);
  const journal = { ...empty, entries: { [monday]: { walk: checked } } };
  assert.equal(dayStats(agenda(monday, { ...plan, journal }), []).done, 1);
});

test('calendar combines dated personal plans with current and future pins without inventing history', () => {
  const task = { ...read, id: 'call', block: 'Morning', once: true, goal: basic, start: tuesday };
  const plan = {
    routines: { read: [read], call: [task] },
    weekdays: { walk: [1, 2, 4] },
  };
  assert.deepEqual(ids(agenda(monday, plan)), ['read']);
  const rows = agenda(tuesday, plan);
  assert.deepEqual(ids(rows), ['call', 'read', 'walk']);
  assert.equal(schedule(rows[0].item), 'Once · ' + tuesday);
  assert.equal(schedule(rows[1].item), 'Every day');
  assert.equal(schedule(rows[2].item), 'Mon, Tue, Thu');
  assert.deepEqual(ids(agenda(wednesday, plan)), ['read']);
  assert.deepEqual(ids(agenda('2026-12-31', plan)), ['read', 'walk']);
  assert.deepEqual(ids(agenda(tuesday, { roster: [{ ...walk, archived: true }] })), []);
});

test('recorded history survives unpinning and archiving, while practice credit alone is not a check', () => {
  const journal = { ...empty, entries: { [monday]: { walk: checked } } };
  const old = agenda(monday, { pins: [], journal, roster: [{ ...walk, archived: true }] });
  assert.deepEqual(ids(old), ['walk']);
  assert.ok(completed(old[0]));
  const training = agenda(tuesday, { roster: [{ ...walk, lastPractice: tuesday }] });
  assert.ok(!completed(training[0]));
  const filed = agenda(monday, { roster: [{ ...walk, lastSeen: monday }] });
  assert.ok(completed(filed[0]));
  const measured = agenda(tuesday, {
    roster: [{ ...walk, lastSeen: tuesday }], journal: { ...empty, goals: { walk: pages } },
  });
  assert.ok(!completed(measured[0]));
});

test('minimum, partial, rest and blank days are distinct, with one total per row', () => {
  const rows = agenda(tuesday, {
    routines: { read: [read] }, pins: ['walk', 'scroll', 'notes'],
    roster: [walk, scroll, { ...walk, id: 'notes' }],
    journal: {
      ...empty,
      entries: { [tuesday]: { read: { goal: pages, amount: 3 }, walk: note('Rest'), scroll: note('Close call') } },
    },
  });
  assert.deepEqual(activity(rows), { done: 2, rest: 1, started: 0, total: 4 });
  assert.deepEqual(activity(agenda(monday)), { done: 0, rest: 0, started: 0, total: 0 });
});

test('a one-off counts once on its own date and keeps its original goal after an edit', () => {
  const plan = {
    pins: [],
    routines: { read: [{ ...read, once: true, goal: { ...pages, minimum: 5 } }] },
    journal: { ...empty, entries: { [monday]: { read: { goal: pages, amount: 3 } } } },
  };
  const rows = agenda(monday, plan);
  assert.deepEqual(activity(rows), { done: 1, rest: 0, started: 0, total: 1 });
  assert.equal(rows[0].item.goal.minimum, 3);
  assert.deepEqual(agenda(tuesday, plan), []);
});

test('a confirmed incident never earns completion even when an earlier local note says Avoided', () => {
  const check = (value, filed = false) => agenda(tuesday, {
    pins: ['scroll'], roster: [{ ...scroll, lastSeen: filed ? tuesday : null }],
    journal: value ? { ...empty, entries: { [tuesday]: { scroll: note(value) } } } : empty,
  });
  assert.equal(activity(check('Avoided')).done, 1);
  assert.equal(activity(check('Close call')).done, 1);
  for (const value of ['It happened', 'Avoided', 'Close call', undefined]) {
    const rows = check(value, true);
    assert.equal(rows.length, 1);
    assert.equal(activity(rows).done, 0, String(value));
  }
  assert.equal(activity(check('It happened')).done, 0);
});

test('weekly game pins hide after quota and reappear on the chosen week boundary', () => {
  const goal = { ...basic, weekly: 2 };
  const entry = { goal, amount: 1 };
  const journal = { ...empty, goals: { walk: goal }, entries: {
    [monday]: { walk: entry }, [tuesday]: { walk: entry },
  } };
  const today = agenda(tuesday, { journal });
  assert.equal(schedule(today[0].item), '2 days a week');
  assert.equal(activity(today).done, 1);
  assert.deepEqual(agenda(wednesday, { journal }), []);
  assert.deepEqual(agenda('2027-01-03', { journal }), []);
  assert.deepEqual(ids(agenda('2027-01-03', { journal, sunday: true })), ['walk']);
  assert.deepEqual(ids(agenda('2027-01-04', { journal })), ['walk']);
});

test('Calendar leaves unscheduled missions in Dispatch and shows scheduled or started work once', () => {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const due = (id, day) => ({ id, active: true, plan: { when: day + ' 12:00', zone } });
  const missions = [
    due('late', monday), due('next', wednesday), { id: 'open', active: true },
    { id: 'started', active: true, startedAt: monday + 'T10:00:00Z' },
    { id: 'ran', active: false, finishedOn: monday },
    { id: 'focus:read', active: true }, { id: 'cancelled', active: false, finishedOn: monday, cancelled: true },
  ];
  const list = date => assignmentsOn(missions, date, tuesday);
  assert.deepEqual(list(monday).map(m => m.id), ['ran']);
  assert.deepEqual(list(tuesday).map(m => m.id), ['late', 'started']);
  assert.deepEqual(list(wednesday).map(m => m.id), ['next']);
  assert.deepEqual(dayStats([], list(monday)), { done: 1, rest: 0, started: 0, incidents: 0, total: 1 });
});

test('partial checklists survive reload, follow reordered steps and reset each day', () => {
  const item = { ...read, goal: basic, steps: ['Pack', 'Walk', 'Pack'] };
  const journal = record(empty, monday, item.id, { goal: basic, amount: 0, checked: [1, 2] });
  const saved = workspace.parse(JSON.parse(JSON.stringify({ journal, routines: { read: [item] }, checks: {}, offsets: {} })));
  const next = { ...item, steps: ['Pack', 'Pack', 'Walk'] };
  const edited = reconcileSteps(saved.journal, monday, item, next);
  assert.deepEqual(edited.entries[monday].read.checked, [1, 2]);
  const plan = { routines: { read: [next] }, journal: edited, pins: [] };
  assert.equal(activity(agenda(monday, plan)).started, 1);
  assert.equal(agenda(tuesday, plan)[0].entry, undefined);
  const reduced = reconcileSteps(edited, monday, next, { ...item, steps: ['Walk'] });
  assert.equal(reduced.entries[monday].read.amount, 1);
});

test('the checklist interleaves tasks, habit reminders and missions without jumping on completion', () => {
  const rows = [
    { item: { ...read, id: 'any', block: 'Anytime', time: '' } },
    { item: { ...read, id: 'early', time: '06:30' }, entry: checked },
    { item: { ...read, id: 'walk', time: '' }, member: walk },
    { item: { ...read, id: 'late', block: 'Evening', time: '' } },
  ];
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const missions = [{ id: 'mission', active: true, plan: { when: monday + ' 12:00', zone } }];
  const list = dailyList(rows, missions, { 'habit:walk': '09:30' });
  assert.deepEqual(list.map(x => x.mission?.id ?? x.row.item.id), ['early', 'walk', 'mission', 'late', 'any']);
  assert.deepEqual(list.map(x => x.time), ['06:30', '09:30', '12:00', '', '']);
  assert.equal(rows[0].item.id, 'any');
});

test('switching a task to Academy keeps past totals and schedules one row and reminder', () => {
  const original = { ...read, reminder: true };
  const member = { ...walk, habit: original.title };
  const journal = record(empty, monday, read.id, { goal: pages, amount: 6 });
  const routines = saveRoutine({ read: [original] }, { ...original, archived: true }, tuesday);
  const scope = { roster: [member], pins: [member.id], starts: { walk: tuesday }, weekdays: {} };
  const plan = { ...scope, routines, journal };
  assert.deepEqual(ids(agenda(tuesday, plan)), ['walk']);
  assert.deepEqual(ids(agenda(monday, plan)), ['read']);
  assert.equal(agenda(monday, plan)[0].entry.amount, 6);
  assert.equal(agenda(tuesday, plan)[0].entry, undefined);
  const alerts = shiftAlerts({ ...scope, reminderTimes: { 'habit:walk': '20:00' },
    missions: [], recorded: [], day: tuesday });
  const now = +new Date(tuesday + 'T08:00:00');
  const reminders = upcoming(routines, journal, false, now, alerts);
  assert.equal(reminders.filter(x => x.at === +new Date(tuesday + 'T20:00:00')).length, 1);
});
