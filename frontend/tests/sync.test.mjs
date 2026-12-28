import test from 'node:test';
import assert from 'node:assert/strict';
import { syncPlanner, ConcurrentEdit } from '../src/services/planner-sync.ts';
import { backup } from '../src/services/workspace.ts';
import { basic } from '../src/features/daily/model.ts';
import { upcoming } from '../src/features/daily/reminders.ts';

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
test('network errors and malformed backups fail closed', async () => {
  await assert.rejects(syncPlanner(async()=>{throw Error('offline')}, undefined, empty()));
  await assert.rejects(syncPlanner(async()=>({snapshot:{},revision:1}), undefined, empty()));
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
