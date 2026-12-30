import test from 'node:test';
import assert from 'node:assert/strict';
import { connectedService, explain } from '../src/services/connected.ts';
import { ApiError } from '../src/services/api.ts';
import { createDemo, initialCalendarPins } from '../src/services/demo.ts';
import { agendaFor } from '../src/features/agenda/schedule.ts';
import { journalSchema } from '../src/features/agenda/model.ts';
import { clock, secondsLeft, timerLeft, adjustedOffset } from '../src/services/timer.ts';

const uuid = (n) => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const stamp = '2026-12-21T12:10:00+00:00';
test('demo Calendar starts with five unchecked roster habits and no history or account pins', async () => {
  const { members: roster } = await createDemo().load();
  const today = '2026-12-21';
  const pins = initialCalendarPins(false);
  const rows = date => agendaFor({ date, today, roster, pins, weekdays: {}, sunday: false,
    journal: journalSchema.parse({}), routines: {} });
  const items = rows(today);
  assert.deepEqual(items.map(r => r.member.habit), ['Procrastination', 'Staying up late', 'Studying', 'Reading', 'Exercise']);
  assert.ok(items.every(r => r.item.goal.unit === 'Check' && !r.entry && !r.filed));
  assert.deepEqual(rows('2026-12-20'), []);
  pins.pop();
  assert.equal(rows(today).length, 4);
  assert.equal(initialCalendarPins(false).length, 5);
  assert.deepEqual(initialCalendarPins(true), []);
});

const suspect = {
  id: uuid(1),
  lead_id: uuid(2),
  name: 'Baron Von Scroll',
  title: 'Late-night scrolling',
  kind: 'suspect',
  status: 'investigating',
  rank: null,
  streak: 0,
  clean_days: 2,
  created_at: stamp,
  triggers: ['Phone in bed'],
  portrait_key: 'scroll',
  description: 'He never sleeps.',
};
const lead = {
  id: uuid(2),
  habit_key: 'scrolling',
  label: 'Late-night scrolling',
  kind: 'bad',
  evidence_count: 4,
  distinct_days: 3,
  first_seen: '2026-12-18',
  last_seen: '2026-12-21',
  status: 'ready',
};
const mission = {
  id: uuid(3),
  character_id: uuid(1),
  text: 'Charge your phone in the hall',
  status: 'open',
  result: null,
  minutes: 5,
  started_at: null,
  created_at: stamp,
};
const quote = (n, day) => ({
  id: uuid(n),
  report_id: uuid(9),
  quote: 'quote ' + n,
  report_date: day,
});
const detail = {
  ...suspect,
  evidence: [quote(5, '2026-12-18'), quote(6, '2026-12-21')],
  missions: [mission],
};

function setup(posts = {}, reads = {}) {
  const writes = [];
  const service = connectedService({
    mode: 'test',
    development: true,
    baseUrl: 'http://127.0.0.1:8000',
    transport: async (url, { method, body }) => {
      const path = new URL(url).pathname;
      if (method === 'POST') {
        writes.push([path, JSON.parse(body)]);
        return Response.json(posts[path] ?? {}, { status: posts[path] ? 200 : 409 });
      }
      if (path in reads) return Response.json(reads[path]);
      return Response.json(path === '/health' ? { status: 'ok' } : []);
    },
  });
  return { service, writes };
}

test('a ready lead survives a reload and can become a character', async () => {
  const { service, writes } = setup(
    { [`/leads/${lead.id}/promote`]: detail },
    { '/leads': [lead], '/jail': [suspect] },
  );
  const [ready] = (await service.load()).leads;
  assert.equal(ready.announcement, 'Suspect found!');
  assert.equal(ready.days, 3);
  const opened = await service.cases.promote(ready.id);
  assert.equal(opened.member.name, suspect.name);
  assert.equal(opened.member.cleanDays, 2);
  assert.equal(opened.members.length, 1);
  assert.deepEqual(writes, [[`/leads/${lead.id}/promote`, {}]]);
});

test('a case file shows the newest evidence first', async () => {
  const { service } = setup({}, { ['/characters/' + suspect.id]: detail });
  const file = await service.cases.dossier(suspect.id);
  assert.deepEqual(file.triggers, ['Phone in bed']);
  assert.deepEqual(
    file.evidence.map((e) => e.day),
    ['2026-12-21', '2026-12-18'],
  );
  assert.equal(file.missions[0].memberId, suspect.id);
});

test('a mission can be started and finished, and brings the next one', async () => {
  const url = '/missions/' + mission.id;
  const { service, writes } = setup({
    [url + '/start']: { ...mission, started_at: stamp },
    [url + '/result']: {
      ...mission,
      status: 'done',
      result: 'worked',
      next_mission: { ...mission, id: uuid(4), text: 'Read a page' },
      character_updates: [{ event: 'contained', character: { ...suspect, status: 'contained' } }],
    },
  });
  assert.equal((await service.cases.start(mission.id)).startedAt, stamp);
  const done = await service.cases.finish(mission.id, 'worked');
  assert.equal(done.next.title, 'Read a page');
  assert.equal(done.updates[0].member.stage, 'Contained');
  assert.equal(writes[1][1].result, 'worked');
  // The day a mission counts for is the user's, not the server's.
  assert.equal(writes[1][1].timezone, Intl.DateTimeFormat().resolvedOptions().timeZone);
});

test('a saved action still counts when the refresh after it fails', async () => {
  const { service } = setup(
    { [`/leads/${lead.id}/promote`]: detail },
    { '/jail': [{ broken: true }] },
  );
  const opened = await service.cases.promote(lead.id);
  assert.equal(opened.member.id, suspect.id);
  assert.equal(opened.members, undefined);
  assert.equal(opened.assigned[0].memberId, suspect.id);
});

test('a conflict explains the case instead of the report', async () => {
  const { service } = setup();
  const error = await service.cases.start(mission.id).catch((e) => e);
  assert(error instanceof ApiError);
  assert.match(explain(error, 'case'), /changed somewhere else/);
  assert.match(explain(error), /report/);
});

test('offline discovery, feedback and next mission stay in one demo session', async () => {
  const demo = createDemo();
  const input = { text: 'I kept scrolling', mood: 2, timezone: 'UTC' };
  const first = await demo.submit(input, []);
  const [lead] = first.response.leads;
  await demo.cases.dismiss(lead.id);
  const retry = await demo.submit(input, first.reports);
  assert.equal(retry.response.leads.length, 1);
  const { member, assigned } = await demo.cases.promote(lead.id);
  assert.equal(member.leadId, lead.id);
  assert.equal((await demo.cases.promote(lead.id)).assigned.length, 1);
  const [mission] = assigned;
  const started = await demo.cases.start(mission.id);
  assert.equal((await demo.cases.start(mission.id)).startedAt, started.startedAt);
  const done = await demo.cases.finish(mission.id, 'partly');
  assert.equal(done.next.active, true);
  assert.equal(done.missions[1].result, 'partly');
  assert.equal((await demo.cases.finish(mission.id, 'partly')).history.length, done.history.length);
  assert.equal((await demo.cases.finish(done.next.id, 'worked')).next, undefined);
  assert.equal((await demo.submit(input, retry.reports)).response.leads.length, 0);
  assert.equal((await demo.cases.dossier(member.id)).evidence.length, 2);
  assert.equal(
    (await createDemo().load()).members.some((m) => m.id === member.id),
    false,
  );
});

test('the timer follows the start time and never leaves its range', () => {
  const start = Date.parse(stamp);
  assert.equal(secondsLeft(stamp, 5, start + 60_000), 240);
  assert.equal(secondsLeft(stamp, 5, start - 60_000), 300);
  assert.equal(secondsLeft(stamp, 5, start + 3_600_000), 0);
  assert.equal(clock(240), '4:00');
  assert.equal(clock(9), '0:09');
});

test('clues count distinct report IDs, days and counterexamples separately', async () => {
  const { groupClues } = await import('../src/features/characters/evidence.ts');
  const row = { id:'1', reportId:'a', day:'2026-12-20', quote:'A late start', clue:'Late start' };
  const groups = groupClues([row, {...row,id:'2'}, {...row,id:'3',reportId:'b',clue:'late start'},
    {...row,id:'4',reportId:'c',day:'2026-12-21',clue:'Started early',quote:'I began early.'},
    {...row,id:'5',reportId:undefined}]);
  assert.deepEqual(groups.map(g=>[g.reports,g.days,g.entries.length]), [[2,1,3],[1,1,1]]);
});

import { planFor, savePlan, available, linked, changeAttempt, missionDue, scheduleTime } from '../src/services/attempt.ts';

test('group attempt pauses without drift and records a result only once',()=>{
 const people=['a','b','c','d'].map((id,i)=>({id,kind:i<2?'suspect':'recruit'}))
 const draft={...planFor('Read',people),minutes:2}
 const saved=savePlan(draft,'1',false,stamp)
 assert.ok(people.every(p=>linked(saved,p.id)))
 assert.equal(saved.startedAt,undefined)
 const change=(m,action,seconds,result)=>changeAttempt(m,{action,result},new Date(Date.parse(stamp)+seconds*1000).toISOString())
 const start=change(saved,'start',0)
 const paused=change(start,'pause',15)
 const resume=change(paused,'resume',75)
 assert.equal(secondsLeft(resume.startedAt,2,Date.parse(stamp)+76000),104)
 const done=change(resume,'finish',90,'partly')
 assert.equal(change(done,'finish',91,'worked'),done)
 assert.equal(done.result,'partly')
 assert.equal(change(start,'finish',1).result,undefined)
 assert.equal(change(saved,'cancel',1).local.cancelled,true)
 assert.equal(available(done),false)
})
test('scheduled plans follow the saved zone across travel and DST boundaries', () => {
  const plan = { ...planFor('Read'), when: '2026-12-25 09:00', zone: 'America/New_York' };
  const due = Date.parse('2026-12-25T14:00:00Z');
  for (const item of [{ ...mission, plan, active: true }, savePlan(plan, 'a', false, stamp)]) {
    assert.equal(missionDue(item), due);
    assert.equal(available(item, due - 1), false);
    assert.equal(available(item, due), true);
  }
  assert.equal(scheduleTime('2026-07-01 09:00', plan.zone), Date.parse('2026-07-01T13:00Z'));
  assert.equal(scheduleTime('2026-11-01 01:30', plan.zone), Date.parse('2026-11-01T05:30Z'));
  assert.equal(scheduleTime('2026-12-25 09:00', 'Asia/Kathmandu'), Date.parse('2026-12-25T03:15Z'));
  assert.ok(Number.isNaN(scheduleTime('2026-03-08 02:30', plan.zone)));
  assert.ok(Number.isNaN(scheduleTime(plan.when, 'Invalid/Zone')));
});

test('skipping a linked rating refreshes history without inventing a result', async () => {
  const path = `/missions/${mission.id}/control/skip`;
  const posts = { [path]: { ...mission, status: 'done', started_at: stamp } };
  const event = {
    id: uuid(12), mission_id: mission.id, character_id: suspect.id, character_name: suspect.name,
    character_kind: 'suspect', event: 'mission_done', report_id: null, result: null, created_at: stamp,
  };
  const { service } = setup(posts, { '/events': [event] });
  const updated = await service.cases.control(mission.id, 'skip');
  assert.equal(updated.mission.active, false);
  assert.equal(updated.history[0].missionId, mission.id);
  assert.equal(updated.history[0].summary, 'Mission done · Unrated');
  const stale = setup(posts, { '/events': [{}] });
  const saved = await stale.service.cases.control(mission.id, 'skip');
  assert.equal(saved.history, undefined);
  assert.equal(saved.mission.active, false);
});

test('future plans stay off the badge until due or explicitly started',()=>{
 assert.ok(Number.isNaN(scheduleTime('2026-02-30 00:10')))
 const scheduled=savePlan({...planFor('Read'),when:'2030-01-01 13:00'},'a',false,stamp)
 assert.equal(available(scheduled,Date.parse(stamp)),false)
 assert.equal(changeAttempt(scheduled,{action:'start'},stamp),scheduled)
 assert.equal(available(scheduled,scheduleTime(scheduled.local.plan.when)),true)
 const started=changeAttempt(scheduled,{action:'start',early:true},stamp)
 assert.equal(started.startedAt,stamp)
 assert.equal(available(started,Date.parse(stamp)),true)
 assert.equal(available(changeAttempt(started,{action:'pause'},stamp),Date.parse(stamp)),true)
 assert.equal(available(changeAttempt(started,{action:'finish'},stamp),Date.parse(stamp)),false)
 assert.equal(available({...scheduled,plan:scheduled.local.plan,local:undefined,startedAt:stamp},Date.parse(stamp)),true)
})

import {missionDraft,suggestion,observations,sensitive,support,sharedClues} from '../src/services/guidance.ts';
test('local suggestions respond to outcomes, corrections and safety',()=>{
 const prior={title:'Put phone away.'}
 const replies=[undefined,'worked','partly','didnt'].map(result=>suggestion('study',{...prior,result}))
 assert.equal(new Set(replies).size,4)
 assert.notEqual(suggestion('huge'),suggestion('unclear'))
 assert.equal(suggestion('self-harm',prior),support)
})
test('local observations do not count plans, negations, moods or references',async()=>{
 for(const text of ["I didn't scroll","I kept scrolling yesterday","My friend scrolled","I want to scroll","If I scrolled","I am bored"])assert.deepEqual(observations(text),[])
 assert.deepEqual(observations('I kept scrolling and studied. I scrolled.'),['Scrolling','Study'])
 const sample='I kept scrolling. Synthetic mention of abuse.'
 assert.ok(sensitive(sample))
 const {response}=await createDemo().submit({text:sample,mood:0},[])
 assert.equal(response.flagged,true)
 assert.deepEqual(response.leads,[])
})

import {tally} from '../src/services/attempt.ts'
test('helpful excludes duplicates, cancellations and unrated attempts from denominator',()=>{
 const list=['worked','worked','partly','didnt',undefined].map((result,id)=>({id,result,active:false}))
 const {done,...counts}=tally([...list,list[0],{id:8,local:{cancelled:true}},{id:9,active:true}])
 assert.equal(done.length,5)
 assert.deepEqual(counts,{worked:2,rated:4,missed:1,partly:1,unrated:1})
})

test('the demo offers recurrence review only for current first-person sightings',()=>{
 for(const text of ["I daydreamed yesterday.","My friend daydreamed.","I didn't daydream.","I remember when I daydreamed.","I studied."])assert.ok(!observations(text).includes('Daydreaming'))
 assert.ok(observations('I daydreamed today.').includes('Daydreaming'))
})

test('timed goals preserve explicit steps and reject ambiguous reports',()=>{
  assert.deepEqual(missionDraft('I want a small mission to Study calculus for 15 minutes\n- Open notes\n- Solve one problem'),{objective:'Study calculus',minutes:15,steps:['Open notes','Solve one problem']});
  for(const note of ['I studied for 10 minutes','Read for 241 minutes','Read for 0 min','Read for 20 min\nActually never mind'])assert.equal(missionDraft(note),undefined);
});

test('connected Ask Bean uses authenticated read-only guidance and validates the reply', async () => {
  const question = {text:'Help me start',mode:'Advice',answers:[]};
  const controller = new AbortController();
  let minutes = 2;
  const service = connectedService({
    mode:'shared', development:false, baseUrl:'https://example.test',
    getAccessToken:async()=> 'test-only',
    transport:async(url,init)=>{
      assert.equal(url,'https://example.test/ask');
      assert.equal(init.headers.get('Authorization'),'Bearer test-only');
      assert.deepEqual(JSON.parse(init.body),{...question,choice_limit:4});
      return Response.json({reply:'Pick a time.',question:'When?',choices:['Morning','Noon','Evening','Night'],goal:'',minutes});
    }
  });
  const answer = await service.guide(question,controller.signal);
  assert.equal(answer.minutes,2);
  assert.equal(answer.choices.length,4);
  minutes=999;
  await assert.rejects(service.guide(question,controller.signal));
});

test('timer adjustments preserve real elapsed time and never create negative time', () => {
  const start = '2026-01-01T09:00:00Z';
  const now = Date.parse(start) + 75_000;
  assert.equal(timerLeft(start, 2, 60, now), 105);
  assert.equal(timerLeft(start, 2, -60, now), 0);
  assert.equal(timerLeft(start, 1, 15, now), 0);
  for (const delta of [10, 60, 600]) {
    const extra = adjustedOffset(start, 1, 0, now, delta);
    assert.equal(timerLeft(start, 1, extra, now), delta);
    const less = adjustedOffset(start, 2, 0, now, -delta);
    assert.equal(timerLeft(start, 2, less, now), Math.max(0, 45 - delta));
  }
});

test('HQ needs a direct link or two separate days of admissible evidence', () => {
 const cast = [{id:'a',leadId:'1',kind:'jail',habit:'Scrolling'}, {id:'b',leadId:'2',kind:'academy',habit:'Walking'}]
 const note = {id:'r',day:'2026-12-20',text:'Scrolling and walking',counted:true,evidenceLeads:['1','2']}
 const next = {...note,day:'2026-12-21',id:'s'}
 assert.equal(sharedClues(cast,[note,{...note,id:'t'}]),undefined)
 assert.equal(sharedClues(cast,[note,next]).days.size,2)
 assert.equal(sharedClues(cast,[note,next],['a|b']),undefined)
 assert.equal(sharedClues(cast,[{...note,text:'Scrolling then walking'}]).days.size,1)
 assert.equal(sharedClues(cast,[{...note,text:'Scrolling then walking might be connected'}]),undefined)
 for(const change of [{flagged:true},{visitor:true},{counted:false},{evidenceLeads:['1']},{text:'I want to die'}]){
  assert.equal(sharedClues(cast,[note,{...next,...change}]),undefined)
 }
 assert.equal(sharedClues([cast[0],{...cast[1],archived:true}],[note,next]),undefined)
})
