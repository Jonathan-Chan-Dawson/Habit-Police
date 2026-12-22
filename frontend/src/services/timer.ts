/** Seconds left on a mission. The server's start time survives a reload, so the timer does too. */
export function secondsLeft(startedAt: string, minutes: number, now: number) {
  const total = minutes * 60;
  const left = Math.ceil(total - (now - Date.parse(startedAt)) / 1000);
  // A device clock behind the server's must not show more than the full time.
  return Math.min(total, Math.max(0, left));
}
export const clock = (seconds: number) =>
  Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
