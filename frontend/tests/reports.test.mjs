import test from 'node:test';
import assert from 'node:assert/strict';
import { reportLabel } from '../src/services/precinct.ts';
import { connectedService, Unconfirmed, explain } from '../src/services/connected.ts';
import { ApiError, NetworkError } from '../src/services/api.ts';
import { pickScene, rememberOpening, nextOpening } from '../src/features/hq/opening.ts';
import { demo } from '../src/services/demo.ts';
import { userToken } from '../src/services/auth.ts';
import { leadSchema, mapResult } from '../src/services/wire.ts';
import storage from '@react-native-async-storage/async-storage';
import { loadWorkspace, saveWorkspace } from '../src/services/preferences.ts';
import { currentSeason, defaults, loadPreferences, savePreferences, readChat, writeChat } from '../src/services/preferences.ts';

test('a bad entry never replaces the last readable workspace or timer review', async t => {
  const saved = new Map();
  const original = { getItem: storage.getItem, setItem: storage.setItem };
  storage.getItem = async k => saved.get(k) ?? null;
  storage.setItem = async (k, value) => { saved.set(k, value); };
  t.after(() => Object.assign(storage, original));
  const goal = { unit: 'Minutes', target: 20, minimum: 5, stretch: 0, weekly: 0 };
  const day = '2026-12-27';
  const focus = {
    day, id: 'walk', title: 'Walk', status: 'review', minutes: 20,
    elapsedMs: 300000, startedAt: 123456, reviewMinutes: '4',
  };
  const state = amount => ({
    checks: {}, offsets: {}, focus, journal: { entries: { [day]: { walk: { goal, amount } } } },
  });
  await saveWorkspace('demo:qa', state(99999));
  await assert.rejects(saveWorkspace('demo:qa', state(100000)));
  const restored = await loadWorkspace('demo:qa');
  assert.equal(restored.journal.entries[day].walk.amount, 99999);
  assert.equal(restored.focus.reviewMinutes, '4');
  assert.equal(await loadWorkspace('demo:other'), undefined);
});

test('chat snapshots exclude attachments, stay scoped and can be deleted', async (t) => {
  const saved = new Map();
  const original = { getItem: storage.getItem, setItem: storage.setItem, removeItem: storage.removeItem };
  storage.getItem = async key => saved.get(key);
  storage.setItem = async (key, value) => saved.set(key, value);
  storage.removeItem = async key => saved.delete(key);
  t.after(() => Object.assign(storage, original));
  const turn = { note: 'hello', answer: { reply: 'Hi!', minutes: 0, goal: '' } };
  await writeChat('first', [{...turn, context:['private']}]);
  assert.deepEqual(await readChat('first'), [turn]);
  assert.equal(await readChat('second'), undefined);
  await writeChat('first');
  assert.equal(await readChat('first'), undefined);
});

test('older preferences migrate per detective without persisting unrelated fields', async (t) => {
  const saved = new Map([
    ['habit-police:preferences:first', JSON.stringify({
      name: 'Inspector', still: true, suggestions: false, draft: 'private',
    })],
    ['habit-police:preferences:second', '{broken'],
  ]);
  // Node exposes the storage package through a CommonJS wrapper.
  const original = { getItem: storage.getItem, setItem: storage.setItem };
  storage.getItem = async (key) => saved.get(key);
  storage.setItem = async (key, value) => saved.set(key, value);
  t.after(() => Object.assign(storage, original));
  const fresh = await loadPreferences('new-detective');
  assert.equal(fresh.jailBackground, true);
  assert.equal(fresh.academyBackground, true);
  const first = await loadPreferences('first');
  assert.deepEqual(first, {
    viewMode: 'Detective', profileHintSeen: false, unopenedProfiles: [],
    detectiveLayout: 'Cards', minimalLayout: 'Compact',
    showShift: false, desk: false, sunday: false, moodExpanded: true, tapGame: true,
    jailBackground: true, academyBackground: true,
    name: 'Inspector', season: 'Off', visitors: true, still: true, suggestions: false, humor: 'Moderate', guidance: 'Balanced',
    timerBean: true, minimalTimerBean: false, timerAwake: false,
    timerAlarm: true, effects: 60, musicVolume: 35, radio: 'Off',
  });
  saved.set('habit-police:preferences:holiday', JSON.stringify({ desk: false, season: 'Christmas' }));
  assert.equal((await loadPreferences('holiday')).desk, true);
  await savePreferences('first', {
    ...first, profileHintSeen: true, unopenedProfiles: ['new-case', 'new-recruit'],
    sunday: true, showShift: false, guidance: 'Quick', humor: 'Off', season: 'Christmas',
    visitors: false, jailBackground: true, academyBackground: false, minimalAudio: true, minimalBean: false,
    timerBean: false, minimalTimerBean: true, timerAwake: true,
  });
  const updated = await loadPreferences('first');
  assert.equal(updated.profileHintSeen, true);
  assert.deepEqual(updated.unopenedProfiles, ['new-case', 'new-recruit']);
  assert.equal(updated.timerBean, false);
  assert.equal(updated.minimalTimerBean, true);
  assert.equal(updated.timerAwake, true);
  assert.equal(updated.desk, false);
  assert.equal(updated.jailBackground, true);
  assert.equal(updated.academyBackground, false);
  assert.equal(updated.minimalAudio, true);
  assert.equal(updated.minimalBean, false);
  assert.equal((await loadPreferences('first')).sunday, true);
  assert.equal((await loadPreferences('first')).showShift, false);
  assert.equal((await loadPreferences('first')).season, 'Christmas');
  assert.equal((await loadPreferences('first')).visitors, false);
  assert.equal((await loadPreferences('first')).guidance, 'Quick');
  assert.equal((await loadPreferences('first')).humor, 'Off');
  assert.deepEqual(await loadPreferences('second'), defaults);
  saved.set('habit-police:preferences:legacy', JSON.stringify({ effects: 'Off', musicVolume: 'Full' }));
  const legacy = await loadPreferences('legacy');
  assert.equal(legacy.effects, 0);
  assert.equal(legacy.musicVolume, 100);
  savePreferences('legacy', { ...legacy, effects: 72, musicVolume: 0 });
  assert.equal((await loadPreferences('legacy')).effects, 72);
  assert.equal((await loadPreferences('legacy')).musicVolume, 0);
  assert.deepEqual(await loadPreferences('guest'), defaults);
  assert.equal(defaults.viewMode, 'Detective');
  assert.equal(defaults.detectiveLayout, 'Cards');
  assert.equal(defaults.minimalLayout, 'Compact');
  assert.equal(defaults.minimalColor, undefined);
  const custom = { ...defaults, detectiveLayout: 'Compact', minimalLayout: 'Cards', minimalColor: 'Forest' };
  await savePreferences('layout-test', custom);
  assert.deepEqual(await loadPreferences('layout-test'), custom);
  await savePreferences('layout-test', { ...custom, minimalColor: undefined });
  const automatic = await loadPreferences('layout-test');
  assert.equal(automatic.minimalColor, undefined);
  assert.equal(automatic.detectiveLayout, 'Compact');
  assert.equal(automatic.minimalLayout, 'Cards');
  await savePreferences('guest', { ...defaults, viewMode: 'Detective' });
  assert.equal((await loadPreferences('guest')).viewMode, 'Detective');
  await savePreferences('guest', { ...defaults, viewMode: 'Coach', coachHiddenOn: '2026-12-27' });
  assert.equal((await loadPreferences('guest')).viewMode, 'Coach');
  assert.equal((await loadPreferences('guest')).coachHiddenOn, '2026-12-27');
  await savePreferences('guest', { ...defaults, viewMode: 'Minimal' });
  assert.equal((await loadPreferences('guest')).viewMode, 'Minimal');
  assert.equal((await loadPreferences('first')).viewMode, 'Detective');
  assert.equal(defaults.radio, 'Off');
  assert.equal(defaults.effects, 60);
  savePreferences('guest', { ...defaults, radio: 'Mix' });
  assert.equal((await loadPreferences('guest')).radio, 'Mix');
  savePreferences('guest', { ...defaults, radio: 'Off' });
  assert.equal((await loadPreferences('guest')).radio, 'Off');
});

const id = '00000000-0000-4000-8000-000000000101';
test('the auth adapter refreshes tokens and rejects an account switch', async () => {
  let session = { user: { id }, access_token: 'first' };
  const token = userToken({ userId: id, getSession: async () => ({ data: { session } }) });
  assert.equal(await token(), 'first');
  session.access_token = 'refreshed';
  assert.equal(await token(), 'refreshed');
  session.user.id = 'another';
  await assert.rejects(token(), /Missing access token/);
  session = null;
  await assert.rejects(token(), /Missing access token/);
});
const leadId = '00000000-0000-4000-8000-000000000102';
const memberId = '00000000-0000-4000-8000-000000000103';
const input = { text: 'Morning walk', mood: 0, timezone: 'America/Chicago' };
const stamp = '2026-12-21T12:10:00+00:00';
const row = {
  id,
  text: input.text,
  mood: 0,
  created_at: stamp,
  ai_reply: 'Thanks for checking in.',
  report_date: '2026-12-21',
  safety_flag: false,
  response_type: 'evidence_added',
};
const member = {
  id: memberId,
  lead_id: leadId,
  name: 'Inspector Dawn',
  title: 'Early starts',
  kind: 'recruit',
  status: 'active',
  rank: 'sergeant',
  streak: 0,
  clean_days: 0,
  created_at: stamp,
  triggers: [],
  portrait_key: 'future-art',
  description: 'First up before sunrise.',
};
const result = {
  report_id: id,
  reply: row.ai_reply,
  response_type: row.response_type,
  safety_flag: false,
  habits_found: [
    {
      lead_id: leadId,
      habit_key: 'morning_walk',
      label: 'Morning walk',
      kind: 'good',
      quote: 'walk',
      confidence: 0.9,
    },
  ],
  newly_ready_leads: [],
  character_updates: [{ event: 'rank_up', character: member }],
};
const local = { mode: 'test', development: true, baseUrl: 'http://127.0.0.1:8000' };
const missionId = '00000000-0000-4000-8000-000000000104';
const mission = {
  id: missionId,
  character_id: memberId,
  text: 'Walk before class',
  status: 'open',
  result: null,
  minutes: 5,
  started_at: null,
  created_at: stamp,
};
const event = {
  id: '00000000-0000-4000-8000-000000000105',
  character_id: memberId,
  character_name: member.name,
  character_kind: 'recruit',
  event: 'rank_up',
  report_id: id,
  mission_id: null,
  result: null,
  created_at: stamp,
};
function fixture(post, history = () => [row], options = {}) {
  const writes = [];
  const keys = [];
  const service = connectedService({
    ...local,
    ...options,
    transport: async (url, request) => {
      if (request.method === 'POST') {
        writes.push(JSON.parse(request.body));
        keys.push(request.headers.get('Idempotency-Key'));
        assert.equal(url, local.baseUrl + '/reports');
        assert.equal(request.headers.get('Content-Type'), 'application/json');
        return post(request);
      }
      if (url.includes('/reports')) return Response.json(history());
      if (url.endsWith('/academy')) return Response.json([member]);
      if (url.endsWith('/health')) return Response.json({ status: 'ok' });
      if (url.endsWith('/missions')) return Response.json([mission]);
      if (url.includes('/events')) return Response.json([event]);
      return Response.json([]);
    },
  });
  return { writes, keys, service };
}
test('wire fields stay out of the view and rank survives a broken streak', async () => {
  const { service, writes } = fixture(() => Response.json(result));
  const snapshot = await service.load();
  assert.equal(snapshot.members[0].rank, 'Sergeant');
  assert.equal(snapshot.members[0].streak, 0);
  assert.equal(snapshot.members[0].portrait, 'focus');
  assert.equal(snapshot.members[0].xp, undefined);
  const receipt = await service.submit(input, []);
  assert.deepEqual(writes, [input]);
  assert.equal(receipt.response.id, id);
  assert.equal(receipt.response.habits[0].leadId, leadId);
  assert.equal(receipt.response.updates[0].member.id, memberId);
  assert.equal(receipt.reports[0].createdAt, stamp);
  assert.equal(receipt.reports[0].mood, 0);
});
test('an unrated report stays unrated after the history refresh', async () => {
  const { service, writes } = fixture(() => Response.json(result), () => [{ ...row, mood: null }]);
  const receipt = await service.submit({ ...input, mood: null }, []);
  assert.equal(writes[0].mood, null);
  assert.equal(receipt.reports[0].mood, null);
});
test('ready lead preserves ID and distinct days independently from evidence count', () => {
  const response = mapResult({
    ...result,
    newly_ready_leads: [
      {
        id: leadId,
        habit_key: 'walking',
        kind: 'good',
        label: 'Walking',
        announcement: 'Recruit found!',
        status: 'ready',
        first_seen: '2026-12-18',
        last_seen: '2026-12-21',
        distinct_days: 3,
        evidence_count: 7,
      },
    ],
  });
  assert.equal(response.leads[0].days, 3);
  assert.equal(response.leads[0].count, 7);
  assert.equal(response.leads[0].id, leadId);
  assert.throws(() => mapResult({ ...result, report_id: 'broken' }));
});
test('flagged reply retains the server message', () => {
  const response = mapResult({
    ...result,
    safety_flag: true,
    response_type: 'reply_only',
    habits_found: [],
    character_updates: [],
  });
  assert.equal(response.flagged, true);
  assert.equal(response.reply, result.reply);
});
test('a missing, invalid or fractional mood, empty text or invalid zone never reaches POST', async () => {
  const { service, writes } = fixture(assert.fail);
  for (const change of [
    { mood: undefined },
    { mood: 2.5 },
    { mood: -1 },
    { mood: 6 },
    { text: '  ' },
    { timezone: 'Mars/Base' },
  ]) {
    await assert.rejects(
      service.submit({ ...input, ...change }, []),
      (error) => error.status === 422,
    );
  }
  assert.equal(writes.length, 0);
});
test('authentication, validation, service and offline errors have distinct recovery copy', async () => {
  const messages = new Set([explain(new NetworkError('offline', false))]);
  for (const status of [401, 422, 503]) {
    const { service, writes } = fixture(() => Response.json({ detail: 'private' }, { status }));
    await assert.rejects(
      service.submit(input, []),
      (e) => e instanceof ApiError && e.status === status,
    );
    messages.add(explain(new ApiError(status)));
    assert.equal(writes.length, 1);
  }
  assert.equal(messages.size, 4);
});
test('ambiguous timeout finds a saved report in history without resending', async () => {
  const old = { ...row, id: memberId };
  let rows = [old];
  const { service, writes } = fixture(
    ({ signal }) =>
      new Promise((_, reject) => signal.addEventListener('abort', () => reject(new Error()))),
    () => rows,
    { timeoutMs: 10 },
  );
  const error = await service.submit(input, [old]).catch((e) => e);
  assert(error instanceof Unconfirmed);
  assert.equal(error.message, 'timeout');
  rows = [row, old];
  const recovered = await service.reconcile(error.pending);
  assert.equal(recovered.response.id, id);
  assert.equal(writes.length, 1);
});
test('a report missing from history is resent with the same idempotency key', async () => {
  const old = { ...row, id: memberId };
  let rows = [old];
  let first = true;
  const { service, writes, keys } = fixture(
    ({ signal }) => {
      if (!first) {
        rows = [row, old];
        return Response.json(result);
      }
      first = false;
      return new Promise((_, reject) =>
        signal.addEventListener('abort', () => reject(new Error())),
      );
    },
    () => rows,
    { timeoutMs: 10 },
  );
  const error = await service.submit(input, [old]).catch((e) => e);
  assert(error instanceof Unconfirmed);
  const recovered = await service.reconcile(error.pending);
  assert.equal(recovered.response.id, id);
  assert.equal(recovered.response.updates[0].event, 'rank_up');
  assert.deepEqual(writes, [input, input]);
  assert.equal(keys.length, 2);
  assert.ok(keys[0]);
  assert.equal(keys[0], keys[1]);
});
test('every new report gets its own idempotency key', async () => {
  const { service, keys } = fixture(() => Response.json(result));
  await service.submit(input, []);
  await service.submit(input, []);
  assert.equal(keys.length, 2);
  assert.notEqual(keys[0], keys[1]);
});
test('missions, case history and portraits come from the server', async () => {
  const { service } = fixture(() => Response.json(result));
  const snapshot = await service.load();
  assert.deepEqual(snapshot.missions, [
    { id: missionId, memberId, title: mission.text, active: true, minutes: 5 },
  ]);
  assert.deepEqual(snapshot.history, [
    { id: event.id, reportId: event.report_id, missionId: undefined, memberId, at: event.created_at, mission: false, summary: 'Promoted' },
  ]);
  const receipt = await service.submit(input, []);
  assert.equal(receipt.missions.length, 1);
  assert.equal(receipt.history[0].memberId, memberId);
  const riff = mapResult({
    ...result,
    character_updates: [{ event: 'rank_up', character: { ...member, portrait_key: 'riff' } }],
  });
  assert.equal(riff.updates[0].member.portrait, 'riff');
  // A suspect key on a recruit falls back to the recruit artwork.
  const wrong = mapResult({
    ...result,
    character_updates: [{ event: 'rank_up', character: { ...member, portrait_key: 'scroll' } }],
  });
  assert.equal(wrong.updates[0].member.portrait, 'focus');
});
test('a malformed response or interrupted history read never retries a write', async () => {
  for (const answer of [result, {}]) {
    let rows = [{ invalid: true }];
    const { service, writes } = fixture(
      () => Response.json(answer),
      () => rows,
    );
    const error = await service.submit(input, []).catch((e) => e);
    assert(error instanceof Unconfirmed);
    rows = [row];
    assert.equal((await service.reconcile(error.pending)).response.id, id);
    assert.equal(writes.length, 1);
  }
});
test('dev accounts require loopback, shared sessions require HTTPS and a user token', async () => {
  assert.throws(() => connectedService({ ...local, development: false }));
  assert.throws(() => connectedService({ ...local, baseUrl: 'https://shared.example' }));
  assert.throws(() =>
    connectedService({ ...local, mode: 'shared', getAccessToken: async () => 'token' }),
  );
  assert.throws(() =>
    connectedService({ ...local, mode: 'shared', baseUrl: 'https://shared.example' }),
  );
});
test('demo keeps synthetic notes isolated and resets on reload', async () => {
  const receipt = await demo.submit({ ...input, mood: 5 }, []);
  assert.equal(receipt.reports[0].mood, 5);
  assert.equal((await demo.load()).reports.length, 0);
});

test('draft context keeps order and scopes duplicate IDs by source', async () => {
  const { addReference, referenceKey } = await import('../src/services/precinct.ts');
  const rows = ['suspect', 'recruit', 'report', 'mission'].map(kind => ({
    kind, id: 'shared-id', title: kind, preview: 'local only',
  }));
  const items = [...rows, rows[0], rows[1]].reduce(addReference, []);
  assert.deepEqual(items, rows);
  assert.equal(new Set(items.map(referenceKey)).size, 4);
});

test('a roster member created from chat has no sighting dates before their first report', () => {
  const lead = leadSchema.parse({
    id: 'e39eb783-2dad-4ad9-b865-1a5ea97295a0',
    kind: 'good',
    status: 'promoted',
    habit_key: 'reading',
    label: 'Reading',
    evidence_count: 0,
    distinct_days: 0,
    first_seen: null,
    last_seen: null,
  });
  assert.equal(lead.last_seen, null);
});

test('welcome art gives new detectives the chase, protects a breakout and retires stale callbacks', async (t) => {
  const saved = new Map();
  const original = { getItem: storage.getItem, setItem: storage.setItem, removeItem: storage.removeItem };
  storage.getItem = async key => saved.get(key);
  storage.setItem = async (key, value) => saved.set(key, value);
  storage.removeItem = async key => saved.delete(key);
  t.after(() => Object.assign(storage, original));
  const update = event => [{ event, member: { portrait: 'later', name: 'Private' } }];
  await rememberOpening('a', update('jailbreak'));
  await rememberOpening('a', [], 'dawn', 'mission');
  assert.equal(await nextOpening('a','Christmas'), 'donut');
  assert.equal(await nextOpening('b','Off'), 'donut');
  assert.equal(await nextOpening('a','Off'), 'breakout');
  assert.equal(saved.has('habit-police:opening:a'), false);
  await rememberOpening('a', update('jailbreak'));
  await rememberOpening('a', update('contained'));
  assert.equal(await nextOpening('a','Off'), 'capture');
  await rememberOpening('a', update('rank_up'));
  assert.equal(await nextOpening('a','Off'), 'academy');
  await rememberOpening('a', update('closed'));
  assert.equal(await nextOpening('a','Off'), 'parade');
  await rememberOpening('a', [], 'dawn', 'mission');
  assert.equal(await nextOpening('a','Off'), 'dawn');
  saved.set('habit-police:opening:a', JSON.stringify({scene:'parade', priority:1, at:Date.now()}));
  assert.notEqual(await nextOpening('a','Off'), 'parade');
  saved.set('habit-police:opening:a', JSON.stringify({scene:'breakout', at:0}));
  assert.notEqual(await nextOpening('a','Off'), 'breakout');
  assert.ok(!JSON.stringify([...saved]).includes('Private'));
  for (const last of ['donut','snooze','laundry','winter','night','dawn','ufo','reverse']) {
    for (const roll of [0.01,0.08,0.3,0.75]) {
      assert.notEqual(pickScene(last, undefined, 'Christmas', 21, roll), last);
    }
  }
  assert.ok(['ufo','reverse'].includes(pickScene('donut',undefined,'Off',12,0.069)));
  assert.equal(pickScene('donut',undefined,'Off',7,0.07),'dawn');
  assert.equal(pickScene(undefined, undefined, 'Halloween', 20, 0.2), 'donut');
  assert.equal(pickScene('donut', undefined, 'Halloween', 20, 0.2), 'halloween');
  assert.notEqual(pickScene('halloween', undefined, 'Halloween', 20, 0.2), 'halloween');
  assert.equal(pickScene('donut', {scene:'breakout',priority:3}, 'Halloween', 20, 0.2), 'breakout');
});

test('history distinguishes Academy check-ins from written notes with the same prefix', () => {
  const record = {
    text: 'Academy practice: Reading',
    reply: 'Practice logged. Badge polished.',
    createdAt: '2026-12-25T18:00:00Z',
    flagged: false,
  };
  assert.match(reportLabel(record), /^Practice log · /);
  assert.doesNotMatch(reportLabel({ ...record, reply: 'Nice work.' }), /Practice log/);
  assert.doesNotMatch(reportLabel({ ...record, flagged: true }), /Practice log/);
});


test('interrupted practice and incident writes reuse their key, conflicts never retry', async () => {
  for (const incident of [false, true]) {
    const keys = [];
    const service = connectedService({
      ...local,
      transport: async (url, request) => {
        if (request.method !== 'POST') return Response.json([]);
        assert.ok(url.includes(incident ? '/incident/' : '/practice/'));
        keys.push(request.headers.get('Idempotency-Key'));
        if (keys.length === 1) throw new Error('lost acknowledgment');
        if (keys.length === 2) return Response.json(result);
        return new Response(null, { status: 409 });
      },
    });
    await service.cases.practice(memberId, [], incident);
    assert.ok(keys[0]);
    assert.equal(keys[0], keys[1]);
    await assert.rejects(service.cases.practice(memberId, [], incident), { status: 409 });
    assert.equal(keys.length, 3);
    assert.notEqual(keys[0], keys[2]);
  }
});

test('holiday choices override the local calendar, including New Year across December', () => {
  for (const [month, day, expected] of [
    [12, 17, 'Off'], [12, 18, 'Christmas'], [12, 26, 'Christmas'], [12, 27, 'Off'],
    [12, 30, 'New Year'], [1, 4, 'New Year'], [1, 5, 'Off'],
    [2, 14, 'Valentine'], [10, 31, 'Halloween'],
  ]) {
    const date = new Date(2026, month - 1, day);
    assert.equal(currentSeason('Automatic', date), expected);
    assert.equal(currentSeason('Off', date), 'Off');
    assert.equal(currentSeason('Christmas', date), 'Christmas');
  }
});
