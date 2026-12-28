import assert from 'node:assert/strict';
import test from 'node:test';
import {
  changeFocus, focusMission, focusSchema, focusSummary, readFocus, resolveFocusConflict, startFocus,
} from '../src/features/agenda/focus.ts';
import { timerLeft } from '../src/services/timer.ts';
import { available, shiftGroup } from '../src/services/attempt.ts';

const start = Date.parse('2026-12-31T23:58:00Z');
const session = startFocus('deep-work', 'Deep work', '2026-12-31', 5, start);
const restore = (focus) => focusSchema.parse(JSON.parse(JSON.stringify(focus)));

test('calendar separates today’s timer from a previous day still awaiting review', () => {
  assert.deepEqual(focusSummary(session, '2026-12-31', start), {
    date: 'Today', detail: '5 min timer · Running', action: 'View timer',
  });
  assert.deepEqual(focusSummary(session, '2027-01-01', start + 301_000), {
    date: 'Dec 31', detail: '5 min tracked', action: 'Review',
  });
  const short = changeFocus(session, 'finish', start + 21_000);
  assert.equal(focusSummary(short, '2026-12-31', start + 22_000).detail, 'Under 1 min tracked');
});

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
    { startedAt: Number.MAX_SAFE_INTEGER },
  ]) {
    assert.equal(focusSchema.safeParse({ ...session, ...patch }).success, false);
  }
});

test('HQ and Dispatch see the same focus countdown during pause, resume and review', () => {
  const projected = (f, now) => {
    const m = focusMission(restore(f));
    assert.equal(m.id, 'focus:deep-work');
    assert.equal(m.title, 'Deep work');
    assert.equal(available(m, now), true);
    assert.equal(shiftGroup(m, new Date(now)), 'today');
    return timerLeft(m.startedAt, m.minutes, 0, m.pausedAt ? Date.parse(m.pausedAt) : now);
  };
  assert.equal(projected(session, start + 78_500), 222);
  const paused = changeFocus(session, 'pause', start + 78_500);
  assert.equal(projected(paused, start + 200_000), 222);
  const resumed = changeFocus(paused, 'resume', start + 202_500);
  assert.equal(projected(resumed, start + 220_000), 204);
  assert.equal(projected(resumed, start + 424_000), 0);
  const reviewed = changeFocus(resumed, 'finish', start + 220_000);
  assert.equal(projected(reviewed, start + 220_000), 0);
  assert.equal(readFocus(reviewed, start + 230_000).suggestedMinutes, 1);
});

test('restoring conflicting active timers pauses focus and retains its minutes', () => {
  const mission = {
    id: 'server', active: true, startedAt: new Date(start).toISOString(), minutes: 1,
  };
  const now = start + 65_000;
  const offsets = { server: 10 };
  const resolved = resolveFocusConflict(session, [mission], offsets, now);
  assert.equal(resolved.status, 'paused');
  assert.equal(resolved.elapsedMs, 65_000);
  assert.equal(resolveFocusConflict(resolved, [mission], offsets, now), resolved);
  assert.equal(resolveFocusConflict(session, [mission], {}, now), session);
  for (const patch of [
    { active: false }, { minutes: 0 }, { startedAt: undefined },
    { pausedAt: mission.startedAt }, { local: { pausedAt: mission.startedAt } },
  ]) {
    assert.equal(resolveFocusConflict(session, [{ ...mission, ...patch }], offsets, now), session);
  }
});
