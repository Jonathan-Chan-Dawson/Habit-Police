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
export function timerStep(left: number) {
  return left > 0 && left <= 15 ? 5 : left < 60 ? 15 : left <= 300 ? 60 : left <= 1800 ? 300 : 900;
}
