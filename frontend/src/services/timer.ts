import type { Mission } from './precinct';

// One active clock across saved missions, local attempts and timed habits.
export function hasRunningTimer(m: Mission, offsets: Record<string, number>, now = Date.now()) {
  return m.active && m.minutes > 0 && !!m.startedAt && !m.pausedAt && !m.local?.pausedAt &&
    timerLeft(m.startedAt, m.minutes, offsets[m.id] ?? 0, now) > 0;
}

/** Seconds left on a mission. The server's start time survives a reload, so the timer does too. */
export function secondsLeft(startedAt: string, minutes: number, now: number) {
  return timerLeft(startedAt, minutes, 0, now);
}
export const clock = (seconds: number) =>
  Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');

// A countdown reaching zero releases the clock, never the result.
export function timerLeft(start: string, minutes: number, offset: number, now = Date.now()) {
  const elapsed = Math.max(0, Math.floor((now - Date.parse(start)) / 1000));
  return Math.max(0, minutes * 60 + offset - elapsed);
}

// A timer that has already expired extends from now. Never revive an old deadline.
export function adjustedOffset(
  start: string,
  minutes: number,
  offset: number,
  now: number,
  delta: number,
) {
  const elapsed = Math.max(0, Math.floor((now - Date.parse(start)) / 1000));
  return elapsed + Math.max(0, timerLeft(start, minutes, offset, now) + delta) - minutes * 60;
}
