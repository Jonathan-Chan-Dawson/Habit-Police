import { z } from 'zod';
import type { Mission } from '../../services/precinct';
import { hasRunningTimer } from '../../services/timer.ts';

const minute = 60_000;
export const focusSchema = z.object({
  id: z.string().trim().min(1),
  title: z.string().trim().min(1),
  day: z.iso.date(),
  minutes: z.int().min(1).max(9999),
  startedAt: z.int().nonnegative().max(8_640_000_000_000_000),
  elapsedMs: z.int().nonnegative(),
  reviewMinutes: z.string().regex(/^\d{0,4}$/).optional(),
  status: z.enum(['running', 'paused', 'review']),
}).refine((focus) => focus.elapsedMs <= focus.minutes * minute);

export type Focus = z.infer<typeof focusSchema>;

// Project the saved interval onto the mission clock. Only the original focus
// record is persisted, so reopening an old session never creates a second timer.
export function focusMission(focus: Focus): Mission {
  const elapsed = focus.status === 'review' ? focus.minutes * minute : focus.elapsedMs;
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

export function startFocus(id: string, title: string, day: string, minutes: number, now = Date.now()): Focus {
  return focusSchema.parse({
    id, title, day, minutes, startedAt: now, elapsedMs: 0, status: 'running',
  });
}

// Only bank elapsed time on a transition. Suspended or delayed ticks never extend the session.
export function readFocus(focus: Focus, now = Date.now()) {
  const segment = focus.status === 'running' ? Math.max(0, now - focus.startedAt) : 0;
  const duration = focus.minutes * minute;
  const elapsedMs = Math.min(duration, focus.elapsedMs + segment);
  const remainingMs = duration - elapsedMs;
  return {
    elapsedMs,
    remainingMs,
    status: remainingMs === 0 ? 'review' as const : focus.status,
    suggestedMinutes: Math.floor(elapsedMs / minute),
  };
}

// A timer belongs to its start date even when the same task is due again today.
export function focusSummary(focus: Focus, today: string, now = Date.now()) {
  const { status, suggestedMinutes } = readFocus(focus, now);
  const date = focus.day === today ? 'Today'
    : new Date(focus.day + 'T12:00:00').toLocaleDateString('en', { month: 'short', day: 'numeric' });
  const detail = status === 'review' ? (suggestedMinutes ? suggestedMinutes + ' min tracked' : 'Under 1 min tracked')
    : focus.minutes + ' min timer · ' + (status === 'paused' ? 'Paused' : 'Running');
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
