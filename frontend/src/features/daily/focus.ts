import { z } from 'zod';

const minute = 60_000;
export const focusSchema = z.object({
  id: z.string().trim().min(1),
  title: z.string().trim().min(1),
  day: z.iso.date(),
  minutes: z.int().min(1).max(9999),
  startedAt: z.int().nonnegative(),
  elapsedMs: z.int().nonnegative(),
  reviewMinutes: z.string().regex(/^\d{0,4}$/).optional(),
  status: z.enum(['running', 'paused', 'review']),
}).refine((focus) => focus.elapsedMs <= focus.minutes * minute);

export type Focus = z.infer<typeof focusSchema>;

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

export function changeFocus(focus: Focus, action: 'pause' | 'resume' | 'finish', now = Date.now()): Focus {
  const { elapsedMs, status } = readFocus(focus, now);
  if (focus.status === 'review') return focus;
  if (status === 'review' || action === 'finish') return { ...focus, elapsedMs, status: 'review' };
  if (action === 'pause' && status === 'running') return { ...focus, elapsedMs, status: 'paused' };
  if (action === 'resume' && status === 'paused') return { ...focus, startedAt: now, status: 'running' };
  return focus;
}
