import test from 'node:test';
import assert from 'node:assert/strict';
import { syncPlanner, reconcile, ConcurrentEdit } from '../src/services/planner-sync.ts';
import { startFocus, changeFocus } from '../src/features/agenda/focus.ts';
import { backup } from '../src/services/workspace.ts';
import { basic } from '../src/features/agenda/model.ts';
import { missionReminderAt, normalizeTime, shiftAlerts, upcoming } from '../src/features/agenda/reminders.ts';

const monday = '2026-12-28';
const now = +new Date(monday + 'T08:00');
const task = { id:'read', title:'Read', start:monday, time:'09:30', once:false, days:[1,3],
  goal:basic, block:'Morning', reminder:true };
const empty = () => backup.parse({ journal:{}, checks:{}, offsets:{}, settings:{viewMode:'Detective',sunday:false} });
function server() {
  let snapshot = null, revision = 0;
  return async body => {
    if (!body) return structuredClone({snapshot, revision});
    assert.equal(body.revision, revision);
    snapshot = structuredClone(body.snapshot);
    return {revision: ++revision};
  };
}

test('two devices restore, merge offline edits and propagate a cleared entry without extra writes', async () => {
  const request = server();
  const a = empty();
  a.routines.read = [structuredClone(task)];
  a.settings.viewMode = 'Coach';
  const first = await syncPlanner(request, undefined, a);
  const restored = await syncPlanner(request, undefined, empty());
  assert.deepEqual(restored, first);
  const b = structuredClone(restored);
  b.journal.entries[monday] = {read:{goal:basic,amount:1}};
  await syncPlanner(request, restored, b);
  a.routines.read[0].time = '11:00';
  const merged = await syncPlanner(request, first, a);
  assert.equal(merged.routines.read[0].time, '11:00');
  assert.equal(merged.journal.entries[monday].read.amount, 1);
  assert.equal((await request()).revision, 3);
  await syncPlanner(request, merged, {...merged, journal:empty().journal});
  const other = await syncPlanner(request, merged, merged);
  assert.deepEqual(other.journal.entries, {});
  assert.equal((await request()).revision, 4);
});

test('habit start dates sync independently and merge with offline check-ins', async () => {
  const request = server();
  const a = empty();
  a.pins = ['walk'];
  a.starts.walk = '2027-01-05';
  const base = await syncPlanner(request, undefined, a);
  const b = await syncPlanner(request, undefined, empty());
  assert.equal(b.starts.walk, '2027-01-05');
  b.starts.walk = '2027-01-06';
  await syncPlanner(request, base, b);
  a.journal.entries[monday] = { read: { goal: basic, amount: 1 } };
  const merged = await syncPlanner(request, base, a);
  assert.equal(merged.starts.walk, '2027-01-06');
  assert.equal(merged.journal.entries[monday].read.amount, 1);
  assert.equal(backup.safeParse({ ...merged, starts: { walk: '2027-02-30' } }).success, false);
});

test('conflicting changes stop without overwriting either version', async () => {
  const request = server();
  const base = empty();
  base.routines.read = [task];
  await syncPlanner(request, undefined, base);
  const local = structuredClone(base), remote = structuredClone(base);
  local.routines.read[0].time = '12:00';
  remote.routines.read[0].time = '13:00';
  await syncPlanner(request, base, remote);
  await assert.rejects(syncPlanner(request, base, local), ConcurrentEdit);
  assert.equal((await request()).revision, 2);
  assert.deepEqual(await syncPlanner(request, base, local, 'cloud'), remote);
  assert.deepEqual(await syncPlanner(request, base, local, 'device'), local);
});
test('calendar grouping and per-item assignments merge across devices and can be cleared', async () => {
  const request = server();
  const base = await syncPlanner(request, undefined, empty());
  const a = empty(), b = empty();
  a.settings.grouping = 'area';
  a.settings.groupLabels = { 'row:read': { area: 'Learning' } };
  b.settings.groupLabels = { 'mission:m': { commitment: 'Must do' } };
  await syncPlanner(request, base, a);
  const merged = await syncPlanner(request, base, b);
  assert.equal(merged.settings.grouping, 'area');
  assert.deepEqual(merged.settings.groupLabels, { ...a.settings.groupLabels, ...b.settings.groupLabels });
  assert.deepEqual(await syncPlanner(request, undefined, empty()), merged);
  const reset = await syncPlanner(request, merged, empty());
  assert.deepEqual(reset.settings, empty().settings);
  assert.equal((await request()).revision, 4);
});
test('network errors and malformed backups fail closed', async () => {
  await assert.rejects(syncPlanner(async()=>{throw Error('offline')}, undefined, empty()));
  await assert.rejects(syncPlanner(async()=>({snapshot:{},revision:1}), undefined, empty()));
});

test('a saved focus and a revised review never combine into duplicate minutes in either direction', () => {
  const goal = { ...basic, unit: 'Minutes', target: 20 };
  for (const before of [0, 5]) {
    const base = empty();
    base.focus = changeFocus(startFocus('read', 'Read', monday, 15, now), 'finish', now + 900000);
    if (before) base.journal.entries[monday] = { read: { goal, amount: before } };
    const review = structuredClone(base), saved = structuredClone(base);
    review.focus.reviewMinutes = '14';
    review.journal.entries['2026-12-29'] = { read: { goal, amount: 3 } };
    delete saved.focus;
    saved.journal.entries[monday] = { read: { goal, amount: before + 15 }, walk: { goal: basic, amount: 1 } };
    for (const [device, cloud] of [[review, saved], [saved, review]]) {
      assert.throws(() => reconcile(base, device, cloud), ConcurrentEdit);
      for (const choice of ['device', 'cloud']) {
        const kept = choice === 'device' ? device : cloud;
        const result = reconcile(base, device, cloud, choice);
        assert.deepEqual(result.focus, kept.focus);
        assert.deepEqual(result.journal.entries[monday].read, kept.journal.entries[monday]?.read);
        assert.equal(result.journal.entries[monday].walk.amount, 1);
        assert.equal(result.journal.entries['2026-12-29'].read.amount, 3);
      }
    }
    assert.deepEqual(reconcile(base, base, saved), saved);
  }
});

test('keeping a paused timer after discard preserves an independent entry and drops no other dates', () => {
  const base = empty();
  base.focus = startFocus('read', 'Read', monday, 15, now);
  const paused = structuredClone(base), discard = structuredClone(base);
  paused.focus = changeFocus(base.focus, 'pause', now + 60000);
  delete discard.focus;
  discard.journal.entries[monday] = { read: { goal: basic, amount: 0, note: 'Rest' } };
  const result = reconcile(base, paused, discard, 'device');
  assert.deepEqual(result.focus, paused.focus);
  assert.deepEqual(result.journal.entries, discard.journal.entries);
});

test('alerts follow local weekdays, rest, completions, opt-out, archive and exact times', () => {
  const journal = empty().journal;
  const events = patch => upcoming({read:[{...task,...patch}]},journal,false,now);
  assert.equal(events()[0].at,+new Date(monday+'T09:30'));
  for (const entry of [{goal:basic,amount:1},{goal:basic,amount:0,note:'Rest'}]) {
    journal.entries[monday] = {read:entry};
    assert.equal(events()[0].at,+new Date('2026-12-30T09:30'));
  }
  assert.equal(events({archived:true}).length,0);
  assert.equal(events({reminder:false}).length,0);
  assert.equal(events({once:true,days:[],start:'2027-05-10'}).length,1);
});
test('flexible schedules skip the rest of a completed week and cap pending alerts', () => {
  const journal = empty().journal;
  journal.entries[monday] = {read:{goal:basic, amount:1}};
  const daily = {...task,days:[],goal:{...basic,weekly:1}};
  assert.equal(upcoming({read:[daily]},journal,false,now)[0].at,+new Date('2027-01-04T09:30'));
  assert.equal(upcoming({read:[daily],walk:[{...daily,id:'walk'}]},journal,false,now).length,60);
});

test('shift reminders restore across devices, merge independently and keep removals', async () => {
  const request = server();
  const a = empty();
  a.reminderTimes['habit:read'] = '09:00';
  const first = await syncPlanner(request, undefined, a);
  const b = await syncPlanner(request, undefined, empty());
  assert.equal(b.reminderTimes['habit:read'], '09:00');
  b.reminderTimes['mission:read'] = new Date(now + 60_000).toISOString();
  await syncPlanner(request, first, b);
  delete a.reminderTimes['habit:read'];
  const merged = await syncPlanner(request, first, a);
  assert.deepEqual(merged.reminderTimes, { 'mission:read': b.reminderTimes['mission:read'] });
  assert.equal(backup.safeParse({ ...merged, reminderTimes: { 'habit:read': '24:00' } }).success, false);
});

test('pinned habits share the routine queue and respect schedule, progress and case reports', () => {
  const journal = empty().journal;
  const habit = { id: 'writing', habit: 'Writing' };
  const scope = {
    roster: [habit], pins: [habit.id], weekdays: { writing: [1, 3] }, day: monday, recorded: [],
    missions: [], reminderTimes: { 'habit:writing': '09:00' },
  };
  const events = (patch = {}) => upcoming({}, journal, false, now, shiftAlerts({ ...scope, ...patch }));
  const wednesday = +new Date('2026-12-30T09:00');
  assert.equal(events()[0].at, +new Date(monday + 'T09:00'));
  assert.equal(events({ starts: { writing: '2026-12-29' } })[0].at, wednesday);
  assert.equal(events({ starts: { writing: '2027-02-01' } })[0].at, +new Date('2027-02-01T09:00'));
  assert.deepEqual(events({ roster: [habit, habit] }), events());
  assert.equal(events({ pins: [] }).length, 0);
  assert.equal(events({ roster: [{ ...habit, archived: true }] }).length, 0);
  assert.equal(events({ roster: [{ ...habit, lastSeen: monday }] })[0].at, wednesday);
  assert.equal(events({ recorded: [habit] })[0].at, wednesday);
  for (const note of ['Avoided', 'Close call', 'It happened', 'Rest']) {
    journal.entries[monday] = { writing: { goal: basic, amount: 0, note } };
    assert.equal(events()[0].at, wednesday);
  }
  journal.goals.writing = { ...basic, weekly: 1 };
  journal.entries[monday] = { writing: { goal: basic, amount: 1 } };
  assert.equal(events()[0].at, +new Date('2027-01-04T09:00'));
  const all = upcoming({ read: [{ ...task, days: [] }] }, journal, false, now, shiftAlerts(scope));
  assert.equal(all.length, 60);
  assert.equal(new Set(all.map(r => r.id)).size, all.length);
});

test('a single mission reminder resolves the scheduled day and stops on start, cancellation or expiry', () => {
  const mission = { id: 'book', active: true, title: 'Return books' };
  assert.equal(normalizeTime('930'), '09:30');
  assert.equal(normalizeTime('1730'), '17:30');
  const at = missionReminderAt(mission, '07:00', now);
  assert.equal(at, +new Date('2026-12-29T07:00'));
  const plan = { when: '2027-01-04 12:00', zone: Intl.DateTimeFormat().resolvedOptions().timeZone };
  assert.equal(missionReminderAt({ ...mission, plan }, '09:30', now), +new Date('2027-01-04T09:30'));
  assert.ok(isNaN(missionReminderAt({ ...mission, plan: { ...plan, when: monday + ' 12:00' } }, '07:00', now)));
  const events = (patch, check = now) => upcoming({}, empty().journal, false, check, shiftAlerts({
    roster: [], pins: [], weekdays: {}, day: monday, recorded: [],
    missions: [{ ...mission, ...patch }], reminderTimes: { 'mission:book': new Date(at).toISOString() },
  }));
  assert.equal(events({})[0].at, at);
  assert.equal(events({}).length, 1);
  for (const patch of [{ startedAt: new Date(now).toISOString() }, { active: false }, { cancelled: true }]) {
    assert.deepEqual(events(patch), []);
  }
  assert.deepEqual(events({}, at + 60_000), []);
});
