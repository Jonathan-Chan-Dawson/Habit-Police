import assert from 'node:assert/strict';
import test from 'node:test';
import { changeFocus, focusSchema, readFocus, startFocus } from '../src/features/daily/focus.ts';

const start = Date.parse('2026-12-31T23:58:00Z');
const session = startFocus('deep-work', 'Deep work', '2026-12-31', 5, start);
const restore = (focus) => focusSchema.parse(JSON.parse(JSON.stringify(focus)));

test('a missed tick or a reload counts elapsed time across midnight and caps it at expiry', () => {
  const afterReload = restore(session);
  assert.equal(readFocus(afterReload, start + 180_000).remainingMs, 120_000);
  assert.equal(afterReload.day, '2026-12-31');
  assert.equal(readFocus(afterReload, start + 299_999).status, 'running');
  assert.deepEqual(readFocus(afterReload, start + 300_000), {
    elapsedMs: 300_000, remainingMs: 0, status: 'review', suggestedMinutes: 5,
  });
  assert.deepEqual(readFocus(afterReload, start + 8 * 3600_000), readFocus(afterReload, start + 300_000));
  assert.equal(changeFocus(afterReload, 'pause', start + 301_000).status, 'review');
  assert.equal(afterReload.status, 'running');
});

test('time on pause is excluded across multiple interruptions, even after a restart', () => {
  const paused = restore(changeFocus(session, 'pause', start + 20_500));
  assert.equal(readFocus(paused, start + 360_000).remainingMs, 279_500);
  assert.equal(changeFocus(paused, 'pause', start + 360_000), paused);
  const resumed = changeFocus(paused, 'resume', start + 370_000);
  assert.equal(changeFocus(resumed, 'resume', start + 371_000), resumed);
  const twice = restore(changeFocus(resumed, 'pause', start + 409_500));
  assert.equal(readFocus(twice, start + 500_000).elapsedMs, 60_000);
  const running = changeFocus(twice, 'resume', start + 600_000);
  assert.equal(readFocus(running, start + 840_000).status, 'review');
});

test('finishing early freezes only whole tracked minutes for review, including zero', () => {
  const early = changeFocus(session, 'finish', start + 8_000);
  assert.equal(readFocus(early, start + 500_000).suggestedMinutes, 0);
  const paused = changeFocus(session, 'pause', start + 125_000);
  const finished = restore(changeFocus(paused, 'finish', start + 300_000));
  assert.deepEqual(readFocus(finished, start + 500_000), {
    elapsedMs: 125_000, remainingMs: 175_000, status: 'review', suggestedMinutes: 2,
  });
  assert.equal(changeFocus(finished, 'resume', start + 500_000), finished);
});

test('a backward clock change cannot subtract time already banked on pause', () => {
  const paused = changeFocus(session, 'pause', start + 90_000);
  const resumed = changeFocus(paused, 'resume', start + 120_000);
  assert.equal(readFocus(resumed, start).elapsedMs, 90_000);
});

test('persisted timers reject invalid dates, durations and elapsed time', () => {
  for (const patch of [
    { id: '' }, { title: ' ' }, { day: '2026-12-32' }, { minutes: 0 }, { minutes: 1.5 },
    { elapsedMs: -1 }, { elapsedMs: 300_001 }, { status: 'done' }, { startedAt: NaN },
  ]) {
    assert.equal(focusSchema.safeParse({ ...session, ...patch }).success, false);
  }
});
