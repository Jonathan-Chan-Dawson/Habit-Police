import assert from 'node:assert/strict';
import test from 'node:test';
import { ApiError, createApi } from '../src/services/api.ts';

const baseUrl = 'https://example.invalid/api/';

test('read requests preserve the API prefix and use a fresh token for private routes', async () => {
  const calls = [];
  let count = 0;
  const api = createApi({
    baseUrl,
    getAccessToken: async () => String(++count),
    transport: async (url, options) => {
      assert.equal(options.method ?? 'GET', 'GET');
      calls.push([url, options.headers.get('Authorization')]);
      return Response.json(url.endsWith('/health') ? { status: 'ok' } : []);
    },
  });

  assert.equal(calls.length, 0);
  assert.deepEqual(await api.health(), { status: 'ok' });
  await api.jail();
  await api.academy();
  await api.readyLeads();
  await api.reports(50);
  await api.character('a/b');
  await api.missions('open');
  await api.events(50);
  assert.deepEqual(calls, [
    [baseUrl + 'health', null],
    [baseUrl + 'jail', 'Bearer 1'],
    [baseUrl + 'academy', 'Bearer 2'],
    [baseUrl + 'leads?status=ready', 'Bearer 3'],
    [baseUrl + 'reports?limit=50&offset=50', 'Bearer 4'],
    [baseUrl + 'characters/a%2Fb', 'Bearer 5'],
    [baseUrl + 'missions?status=open', 'Bearer 6'],
    [baseUrl + 'events?limit=50&offset=50', 'Bearer 7'],
  ]);
});

test('missing configuration fails before contacting a server', async () => {
  assert.throws(() => createApi({ baseUrl: '' }), /base URL/);
  const api = createApi({ baseUrl, getAccessToken: async () => '', transport: assert.fail });
  await assert.rejects(api.reports(), /Missing access token/);
});

test('HTTP errors expose status without echoing private data or returning demo data', async () => {
  for (const status of [401, 422, 503]) {
    const api = createApi({ baseUrl, transport: async () => new Response('private', { status }) });
    await assert.rejects(api.jail(), (err) =>
      err instanceof ApiError && err.status === status && !err.message.includes('private')
    );
  }
});

test('cancellation is forwarded to the transport', async () => {
  const controller = new AbortController();
  const api = createApi({
    baseUrl,
    transport: async (_, { signal }) => signal.throwIfAborted(),
  });
  controller.abort();
  await assert.rejects(api.academy(controller.signal), { name: 'AbortError' });
});

test('a report carries its idempotency key', async () => {
  let key;
  const api = createApi({
    baseUrl,
    transport: async (_, options) => {
      key = options.headers.get('Idempotency-Key');
      return Response.json({});
    },
  });
  await api.submit({ text: 'Walk', mood: 3, timezone: 'UTC' }, 'abc');
  assert.equal(key, 'abc');
});

test('approval sends ordered IDs and checklist without chat or display context', async () => {
  const api = createApi({baseUrl, transport: async (url, options) => {
    assert.equal(url,baseUrl+'missions');
    assert.equal(options.headers.get('Idempotency-Key'),'draft-1');
    const {plan,minutes,start}=JSON.parse(options.body);
    assert.equal(minutes,0);
    assert.equal(start,false);
    assert.deepEqual(plan.people,['one','two']);
    assert.deepEqual(plan.steps,['Begin']);
    assert(!options.body.includes('private'));
    return Response.json({});
  }});
  await api.approveMission({objective:'Read',minutes:0,people:[{id:'one',preview:'private'},{id:'two'}],steps:['  Begin ','']},false,'draft-1');
});


import { readHistory } from '../src/services/connected.ts';

test('reports and events include every page and deduplicate overlapping boundaries', async () => {
  for (const count of [0, 10, 50, 51, 150, 365]) {
    const rows = Array.from({ length: count }, (_, i) => ({ id: String(i) }));
    assert.deepEqual(await readHistory(async offset => rows.slice(offset, offset + 50)), rows);
  }
  const page = Array.from({ length: 50 }, (_, i) => ({ id: String(i) }));
  assert.equal((await readHistory(async offset => offset ? [page[49], {id:'50'}] : page)).length, 51);
  await assert.rejects(readHistory(async () => page), /did not advance/);
  await assert.rejects(readHistory(async offset => {
    if (offset) throw new Error('disconnected');
    return page;
  }), /disconnected/);
});
