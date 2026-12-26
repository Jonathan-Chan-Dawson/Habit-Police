import { onFile, relatedRecords, strategyRecord } from '../src/services/guidance.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import { ApiError } from '../src/services/api.ts';
import { connectedService, explain } from '../src/services/connected.ts';
import { createDemo } from '../src/services/demo.ts';
import { trace } from '../src/services/trace.ts';
import { visitorAsk, visitorReport } from '../src/services/visitor.ts';
import { mapResult } from '../src/services/wire.ts';

const uuid = (n) => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const question = 'What happened just before?';

function setup(reply, status = 200) {
  const calls = [];
  const service = connectedService({
    mode: 'test',
    development: true,
    baseUrl: 'http://127.0.0.1:8000',
    transport: async (url, { method, body }) => {
      if (method !== 'POST') return Response.json([]);
      calls.push([new URL(url).pathname, JSON.parse(body)]);
      return Response.json(reply, { status });
    },
  });
  return { service, calls };
}

test('asking about an old report goes to /ask and never files a report', async () => {
  const { service, calls } = setup({
    reply: 'Watch the boss emails.',
    safety_flag: false,
    follow_up: question,
    mission: { character_id: uuid(1), character_name: 'Baron', text: 'Walk', minutes: 5 },
  });
  const answer = await service.ask({
    intent: 'Investigate',
    text: 'Why?',
    timezone: 'UTC',
    reference: { kind: 'Recent report', id: uuid(9), preview: 'private words' },
  });
  assert.equal(answer.followUp, question);
  assert.deepEqual(answer.mission, {
    memberId: uuid(1),
    memberName: 'Baron',
    title: 'Walk',
    minutes: 5,
  });
  assert.deepEqual(calls, [
    [
      '/ask',
      {
        intent: 'investigate',
        text: 'Why?',
        timezone: 'UTC',
        reference: { kind: 'report', id: uuid(9) },
      },
    ],
  ]);
});

test('a suggested mission is saved only when it is accepted', async () => {
  const { service, calls } = setup({
    id: uuid(3),
    character_id: uuid(1),
    text: 'Walk',
    status: 'open',
    result: null,
    minutes: 5,
    started_at: null,
    created_at: '2026-12-21T12:10:00+00:00',
  });
  const offer = { memberId: uuid(1), memberName: 'Baron', title: 'Walk', minutes: 5 };
  const { mission } = await service.cases.accept(offer);
  assert.equal(mission.active, true);
  assert.deepEqual(calls, [[`/characters/${uuid(1)}/missions`, { text: 'Walk', minutes: 5 }]]);
});

test('a rate limit asks for patience and never looks like a lost report', async () => {
  const { service } = setup({}, 429);
  const input = { text: 'hi', mood: 3, timezone: 'UTC' };
  for (const send of [() => service.submit(input, []), () => service.ask({ ...input, intent: 'Advice' })]) {
    const error = await send().catch((e) => e);
    assert(error instanceof ApiError);
    assert.match(explain(error), /in a minute/);
  }
  assert.match(explain(new ApiError(409), 'accept'), /already started/);
});

test('the trail uses only saved facts', () => {
  const base = {
    report_id: uuid(1),
    reply: 'Noted.',
    response_type: 'evidence_added',
    safety_flag: false,
    newly_ready_leads: [],
    character_updates: [],
    habits_found: [
      { lead_id: uuid(2), habit_key: 'a', label: 'Scrolling', kind: 'bad', quote: 'scrolled', confidence: 0.9 },
    ],
  };
  const last = (raw, members = []) => trace(mapResult(raw), members)[0].steps.at(-1).text;
  // A result stored before the day counts existed still opens.
  assert.equal(last(base), 'Keep reporting to build the case');
  assert.equal(mapResult(base).counted, true);
  const counted = (distinct_days, days_left) => ({
    ...base,
    habits_found: [{ ...base.habits_found[0], distinct_days, days_left }],
  });
  assert.equal(last(counted(2, 1)), '1 day more to find the suspect');
  assert.equal(last(counted(3, 0)), 'Enough evidence to meet the suspect');
  assert.equal(last(counted(4, 0), [{ leadId: uuid(2), name: 'Baron' }]), 'Added to Baron’s file');
});

test('the demo answers without filing anything', async () => {
  const demo = createDemo();
  const answer = await demo.ask({ intent: 'Advice', text: 'help', timezone: 'UTC' });
  assert.ok(answer.reply);
  assert.equal(answer.mission, undefined);
  assert.deepEqual((await demo.load()).reports, []);
});

test('a visitor can ask and answer, and the sample case stays on the device', async () => {
  const bodies = [];
  const transport = async (_, init) => {
    bodies.push(JSON.parse(init.body));
    return Response.json({ reply: 'Try this.', flagged: false, follow_up: question });
  };
  const report = await visitorReport('synthetic-key', { text: 'hi', mood: 3 }, [], transport);
  assert.equal(report.response.followUp, question);
  await visitorAsk(
    'synthetic-key',
    {
      intent: 'Investigate',
      text: 'boredom',
      reference: { kind: 'Case', id: 'later' },
      followUpTo: { text: 'hi', question },
    },
    transport,
  );
  assert.deepEqual(bodies[1], {
    intent: 'investigate',
    text: 'boredom',
    follow_up_to: { text: 'hi', question },
  });
});

test('a misread report can be counted, even if the refresh after it fails', async () => {
  const { service, calls } = setup({
    report_id: uuid(1),
    reply: 'Counted.',
    response_type: 'reply_only',
    safety_flag: false,
    habits_found: [],
    newly_ready_leads: [],
    character_updates: [],
    counted: true,
  });
  const receipt = await service.count(uuid(1), []);
  assert.equal(receipt.response.counted, true);
  assert.deepEqual(calls, [[`/reports/${uuid(1)}/count`, {}]]);

  const offline = connectedService({
    mode: 'test',
    development: true,
    baseUrl: 'http://127.0.0.1:8000',
    transport: async (_, { method }) => {
      if (method !== 'POST') throw new TypeError('offline');
      return Response.json({ ...receipt.response, report_id: uuid(1), response_type: 'reply_only',
        safety_flag: false, habits_found: [], newly_ready_leads: [], character_updates: [] });
    },
  });
  const previous = [{ id: uuid(1) }];
  assert.equal((await offline.count(uuid(1), previous)).reports, previous);
});

test('record suggestions use the current note, prior clues and an explicit preference', () => {
  const caseFile = {kind: 'suspect', title: 'Cloudhead', preview: 'Daydreaming'};
  const order = {kind: 'memory', id: 'preference', title: 'My preference', preview: 'No timers'};
  const items = [caseFile, order];
  assert.deepEqual(relatedRecords(items, 'Cloudhead daydreaming mission', ''), items);
  assert.deepEqual(relatedRecords(items, '', 'Cloudhead'), [caseFile]);
  assert.deepEqual(relatedRecords(items, 'Laundry', 'Cloudhead'), []);
  assert.deepEqual(relatedRecords(items, 'self harm Cloudhead', ''), []);
});

test('strategy ratings count only rated attempts for the same objective and person', () => {
  const a = {memberId: 'a', title: 'Read', result: 'worked'};
  assert.equal(strategyRecord(a, [a, {...a, memberId: 'b'}, {...a, result: undefined}]), '');
  assert.equal(strategyRecord(a, [a, {...a, result: 'didnt'}]), 'Rated helpful 1 of 2 times');
});

test('a reworded habit opens its existing file instead of offering a copy', () => {
  const scroll = { id: 's', kind: 'jail', habit: 'Scrolling in bed' };
  const walk = { id: 'w', kind: 'academy', habit: 'Morning walks' };
  const roster = [scroll, walk];
  const find = (habit, kind = 'suspect') => onFile(roster, { kind, habit });
  for (const habit of ['scrolling in bed', 'Scrolling in bed until 1am', 'Scrolling', 'Late-night scrolling in my bed'])
    assert.equal(find(habit), scroll, habit);
  assert.equal(find('Morning walk', 'recruit'), walk);
});

test('different habits and opposite departments still get their own file', () => {
  const roster = [
    { id: 's', kind: 'jail', habit: 'Skipping breakfast' },
    { id: 'e', kind: 'academy', habit: 'Exercise' },
    { id: 'n', kind: 'jail', habit: 'Late night' },
  ];
  for (const habit of ['Skipping class', 'Skipping exercise', 'Eating in bed', 'Until 2am', '\u0641\u0648\u0646'])
    assert.equal(onFile(roster, { kind: 'suspect', habit }), undefined, habit);
});
