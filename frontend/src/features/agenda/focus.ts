import { z } from 'zod';
import { linked, localDay } from '../../services/attempt.ts';
import { goalFor, maxAmount, type Journal } from './model.ts';
import type { Member, Mission } from '../../services/precinct';
import { clock, hasRunningTimer } from '../../services/timer.ts';

const minute = 60_000;
export const focusSchema = z.object({
  id: z.string().trim().min(1),
  title: z.string().trim().min(1),
  day: z.iso.date(),
  minutes: z.int().min(1).max(9999),
  // Optional for sessions saved before time adjustments and manual-log checks.
  durationSeconds: z.int().min(1).max(9999 * 60).optional(),
  checkOff: z.literal(true).optional(),
  startingAmount: z.int().nonnegative().optional(),
  startedAt: z.int().nonnegative().max(8_640_000_000_000_000),
  elapsedMs: z.int().nonnegative(),
  reviewMinutes: z.string().regex(/^\d{0,4}$/).optional(),
  status: z.enum(['running', 'paused', 'review']),
}).refine((focus) => focus.elapsedMs <= (focus.durationSeconds ?? focus.minutes * 60) * 1000);

export type Focus = z.infer<typeof focusSchema>;

export function focusReviewLabel(focus: Focus | undefined, journal: Journal) {
  if (!focus) return 'Review';
  if (!focus.checkOff) return 'Log time';
  return goalFor(journal, focus.id, focus.day).unit === 'Pages' ? 'Log pages' : 'Review';
}

const duration = (focus: Focus) => focus.durationSeconds ?? focus.minutes * 60;

// The adjustment travels with this session, never with the reusable habit id.
export function timerOffsets(focus: Focus | undefined, saved: Record<string, number>) {
  return focus ? { ...saved, ['focus:' + focus.id]: duration(focus) - focus.minutes * 60 } : saved;
}

// Project the saved interval onto the mission clock. Only the original focus
// record is persisted, so reopening an old session never creates a second timer.
export function focusMission(focus: Focus): Mission {
  const elapsed = focus.status === 'review' ? duration(focus) * 1000 : focus.elapsedMs;
  return {
    id: 'focus:' + focus.id,
    title: focus.title,
    active: true,
    memberId: '',
    minutes: focus.minutes,
    startedAt: new Date(focus.startedAt - elapsed).toISOString(),
    pausedAt: focus.status === 'paused' ? new Date(focus.startedAt).toISOString() : undefined,
  };
}

// Older clients could start both clocks. Respect a running mission and retain
// the other interval for explicit resume or review, without awarding minutes.
export function resolveFocusConflict(
  focus: Focus, missions: Mission[], offsets: Record<string, number>, now = Date.now(),
) {
  if (focus.status === 'running' && missions.some(m => hasRunningTimer(m, offsets, now))) {
    return changeFocus(focus, 'pause', now);
  }
  return focus;
}

export function startFocus(id: string, title: string, day: string, minutes: number, now = Date.now(), startingAmount = 0): Focus {
  return focusSchema.parse({
    id, title, day, minutes, startingAmount, startedAt: now, elapsedMs: 0, status: 'running',
  });
}

// Only bank elapsed time on a transition. Suspended or delayed ticks never extend the session.
export function readFocus(focus: Focus, now = Date.now()) {
  const segment = focus.status === 'running' ? Math.max(0, now - focus.startedAt) : 0;
  const limit = duration(focus) * 1000;
  const elapsedMs = Math.min(limit, focus.elapsedMs + segment);
  const remainingMs = limit - elapsedMs;
  return {
    elapsedMs,
    remainingMs,
    status: remainingMs === 0 ? 'review' as const : focus.status,
    suggestedMinutes: Math.floor(elapsedMs / minute),
  };
}

export function adjustFocus(focus: Focus, seconds: number, now = Date.now()): Focus {
  const { elapsedMs, status } = readFocus(focus, now);
  if (status === 'review') return focus;
  const durationSeconds = Math.min(9999 * 60, duration(focus) + seconds);
  // A large subtraction ends the interval without erasing time already worked.
  if (durationSeconds * 1000 <= elapsedMs) return changeFocus(focus, 'finish', now);
  return { ...focus, durationSeconds };
}

// A check-off or a synced log can cover this session already. Require an
// explicit new amount in that case, including for older sessions with no baseline.
export function focusCredit(focus: Focus, logged: number, now = Date.now()) {
  const { suggestedMinutes, elapsedMs } = readFocus(focus, now);
  const changed = logged !== (focus.startingAmount ?? 0);
  return { elapsedMs, changed, minutes: changed ? 0 : suggestedMinutes };
}

// A timer belongs to its start date even when the same task is due again today.
export function focusSummary(focus: Focus, today: string, now = Date.now()) {
  const { status, suggestedMinutes } = readFocus(focus, now);
  const date = focus.day === today ? 'Today'
    : new Date(focus.day + 'T12:00:00').toLocaleDateString('en', { month: 'short', day: 'numeric' });
  const detail = status === 'review' ? (suggestedMinutes ? suggestedMinutes + ' min tracked' : 'Under 1 min tracked')
    : (focus.durationSeconds ? clock(duration(focus)) : focus.minutes + ' min') + ' timer · ' + (status === 'paused' ? 'Paused' : 'Running');
  return { date, detail, action: status === 'review' ? 'Review' : 'View timer' };
}

export function changeFocus(focus: Focus, action: 'pause' | 'resume' | 'finish', now = Date.now()): Focus {
  const { elapsedMs, status } = readFocus(focus, now);
  if (focus.status === 'review') return focus;
  if (status === 'review' || action === 'finish') return { ...focus, elapsedMs, status: 'review' };
  if (action === 'pause' && status === 'running') return { ...focus, elapsedMs, status: 'paused' };
  if (action === 'resume' && status === 'paused') return { ...focus, startedAt: now, status: 'running' };
  return focus;
}

// Only propose a transfer for one explicitly linked, time-based recruit.
// Pause/resume already shifts startedAt. Stop at Finish, before the debrief.
export function missionTimeOffer(
  mission: Mission, roster: Member[], journal: Journal, offset: number, finish: number,
) {
  if (!mission.startedAt || !mission.minutes || mission.id.startsWith('focus:')) return;
  const start = Date.parse(mission.startedAt);
  const paused = mission.pausedAt ?? mission.local?.pausedAt;
  const end = paused ? Math.min(finish, Date.parse(paused)) : finish;
  const seconds = Math.min((end - start) / 1000, mission.minutes * 60 + offset);
  const minutes = Math.floor(seconds / 60);
  if (!Number.isFinite(minutes) || minutes < 1) return;
  const day = localDay(new Date(start));
  const eligible = roster.filter(m => !m.archived && m.kind === 'academy' && linked(mission, m.id)
    && goalFor(journal, m.id, day).unit === 'Minutes');
  const member = eligible.find(m => m.id === mission.memberId) ?? (eligible.length === 1 ? eligible[0] : undefined);
  if (!member) return;
  const entry = journal.entries[day]?.[member.id];
  const before = entry?.amount ?? 0;
  if (entry?.note === 'Rest' || before + minutes > maxAmount) return;
  return { id: member.id, day, minutes, before };
}
