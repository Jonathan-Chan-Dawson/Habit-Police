import assert from 'node:assert/strict';
import test from 'node:test';
import { visitorReport } from '../src/services/visitor.ts';

const note = { text: 'Read a book', mood: 0, timezone: 'UTC' };
const token = 'synthetic-key';

test('visitor sends one note to the same origin and keeps credentials out of history', async () => {
  const result = await visitorReport(token, note, [{ text: 'private history' }], async (url, init) => {
    assert.equal(url, '/api/analyze');
    assert.equal(init.headers.Authorization, 'Bearer ' + token);
    assert.equal(init.redirect, 'error');
    assert.equal(init.credentials, 'omit');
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
