import assert from 'node:assert/strict';
import test from 'node:test';
import { openJudge, visitorReport, visitorGuide } from '../src/services/visitor.ts';

const note = { text: 'Read a book', mood: 0, timezone: 'UTC' };
const token = 'synthetic-key';

test('visitor sends one note to the same origin and keeps credentials out of history', async () => {
  const result = await visitorReport(token, note, [{ text: 'private history' }], async (url, init) => {
    assert.equal(url, '/api/analyze');
    assert.equal(init.headers.Authorization, 'Bearer ' + token);
    assert.equal(init.redirect, 'error');
    assert.equal(init.credentials, 'same-origin');
    assert.deepEqual(JSON.parse(init.body), { text: note.text, mood: 0 });
    return Response.json({ reply: 'Take care.', flagged: true });
  });
  assert.equal(result.response.flagged, true);
  assert.equal(result.reports[0].visitor, true);
  assert.equal(JSON.stringify(result).includes(token), false);
});

test('visitor errors never expose a provider response or silently use sample replies', async () => {
  for (const status of [401, 403, 429, 503, 200]) {
    await assert.rejects(
      visitorReport(token, note, [], async () => Response.json({ detail: token }, { status })),
      (error) => error.name === 'Error' && !error.message.includes(token),
    );
  }
});

test('judge access uses a same-origin session and sends no provider credential', async () => {
  assert.equal(await openJudge('pass', async (url, init) => {
    assert.equal(url, '/api/analyze');
    assert.equal(init.headers['X-Judge-Pass'], 'pass');
    assert.equal(init.credentials, 'same-origin');
    return Response.json({ ready: true });
  }), true);
  let left;
  const receipt = await visitorReport('judge', note, [], async (url, init) => {
    assert.equal(init.headers['X-Judge'], 'ask');
    assert.equal(init.headers.Authorization, undefined);
    return Response.json({ reply: 'Hello', flagged: false, offers: [
      { kind: 'good', habit: 'Reading', quote: 'Read a book' }
    ] }, { headers: { 'X-Judge-Remaining': '19' } });
  }, n => left = n);
  assert.equal(left, 19);
  assert.equal(receipt.response.offers.length, 1);
  assert.deepEqual(receipt.response.updates, []);
});

test('personal and judge access use the same bounded guided conversation', async (t) => {
  const payload = { mode: 'Investigate', text: 'Why?', answers: [], history: Array(8).fill({ note:'Hi', reply:'OK' }) };
  const answer = { reply: 'A clue', choices: ['Today', 'Yesterday'], goal:'', minutes:0 };
  t.mock.method(globalThis, 'fetch', async (_, init) => {
    const body = JSON.parse(init.body);
    assert.equal(body.history.length, 6);
    assert.equal(body.choice_limit, 4);
    assert.equal(body.mode, 'Investigate');
    return Response.json(answer);
  });
  for (const key of [token, 'judge']) {
    assert.deepEqual(await visitorGuide(key, payload, new AbortController().signal), answer);
  }
});

test('server errors do not tell a connected visitor that Bean is offline', async () => {
  await assert.rejects(
    visitorReport(token, note, [], async () => new Response('', { status: 503 })),
    /could not finish that reply/,
  );
});
