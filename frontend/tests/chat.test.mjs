import assert from 'node:assert/strict';
import test from 'node:test';
import { answerOnDevice, caseFile, outgoing, sampleAnswer } from '../src/services/chat.ts';
import { connectedService } from '../src/services/connected.ts';
import { visitorChat } from '../src/services/visitor.ts';

const user = (text, extra) => ({ role: 'user', text, ...extra });
const bean = (text, extra) => ({ role: 'bean', text, ...extra });

test('a long chat keeps its latest messages and starts with the user', () => {
  const long = Array.from({ length: 41 }, (_, i) => (i % 2 ? bean : user)('m' + i));
  const { messages } = outgoing(long, []);
  assert.ok(messages.length <= 16);
  assert.equal(messages[0].role, 'user');
  assert.equal(messages.at(-1).text, 'm40');

  const wordy = [user('a'.repeat(1000)), bean('b'.repeat(5500)), user('last')];
  assert.deepEqual(outgoing(wordy, []).messages, [user('last')]);
});

test('messages answered on the device never reach the AI', () => {
  assert.match(answerOnDevice('I want to hurt myself'), /crisis line/);
  assert.equal(answerOnDevice('How do missions work?'), undefined);
  const thread = [user('private', { onDevice: true }), bean('support', { onDevice: true }), user('hi')];
  assert.deepEqual(outgoing(thread, ['x']), { messages: [user('hi')], case_file: ['x'] });
});

test('the case file describes the game without identifiers or archived files', () => {
  const base = { leadId: 'lead-id', portrait: 'later', quote: 'q', tip: 't' };
  const members = [
    { ...base, id: 'id-1', kind: 'jail', name: 'Baron', habit: 'Late\nscrolling', stage: 'Contained', cleanDays: 3 },
    { ...base, id: 'id-2', kind: 'academy', source: 'server', name: 'Stride', habit: 'Walks', rank: 'Private', streak: 4 },
    { ...base, id: 'id-3', kind: 'jail', name: 'Gone', habit: 'Old', stage: 'Closed', archived: true },
  ];
  const missions = [
    { id: 'm1', memberId: 'id-1', title: 'Phone in a drawer', active: true, minutes: 5 },
    { id: 'm2', memberId: 'id-1', title: 'Done already', active: false, minutes: 5 },
  ];
  const leads = [{ id: 'l', key: 'k', label: 'Snoozing', kind: 'bad', days: 2, count: 2, tracking: true }];
  assert.deepEqual(caseFile(members, missions, leads), [
    'Lead: Snoozing, unwanted habit, days seen: 2',
    'Open mission for Baron: Phone in a drawer',
    'Baron (Late scrolling): suspect, Contained, clean days: 3',
    'Stride (Walks): recruit, badge Private, streak: 4',
  ]);
  const crowd = Array.from({ length: 60 }, (_, i) => ({ ...members[0], id: 'c' + i, name: 'N'.repeat(300) }));
  const file = caseFile(crowd, [], []);
  assert.ok(file.length <= 40 && file.every((text) => text.length <= 200));
});

test('the demo explains the rules without AI', () => {
  for (const [question, answer] of [
    ['How do I play?', /recruits/],
    ['How do I close a case?', /Seven/],
    ['What are XP and badges?', /25 XP/],
    ['Tell me a detective joke', /alarm clock/],
    ['What is the capital of France?', /live AI/],
  ])
    assert.match(sampleAnswer(question), answer, question);
});

test('chat uses its own endpoint, and a visitor key stays in the header', async () => {
  const calls = [];
  const transport = async (url, init) => {
    calls.push([url, init]);
    return Response.json({ reply: ' Hello. ' });
  };
  const request = outgoing([user('hi')], ['Baron']);
  const { signal } = new AbortController();
  const service = connectedService({
    mode: 'test', development: true, baseUrl: 'http://127.0.0.1:8000', transport,
  });
  assert.deepEqual(await service.chat(request, signal), { reply: 'Hello.' });
  assert.deepEqual(await visitorChat('synthetic-key', request, signal, undefined, transport), { reply: 'Hello.' });
  assert.deepEqual(calls.map(([url]) => url), ['http://127.0.0.1:8000/chat', '/api/analyze']);
  assert.equal(calls[1][1].headers.Authorization, 'Bearer synthetic-key');
  for (const [, init] of calls) assert.deepEqual(JSON.parse(init.body), request);
  await assert.rejects(
    visitorChat('synthetic-key', request, signal, undefined, async () => Response.json({ reply: '' })),
    /missed that/,
  );
});
