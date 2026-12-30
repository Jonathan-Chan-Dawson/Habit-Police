import { z } from 'zod';
import { localDay } from '../../services/attempt.ts';

export const units = ['Check', 'Count', 'Minutes', 'Pages', 'Glasses'] as const;
export const goalSchema = z
  .object({
    unit: z.enum(units),
    target: z.number().int().min(1).max(9999),
    minimum: z.number().int().min(0).max(9999),
    stretch: z.number().int().min(0).max(9999),
    weekly: z.number().int().min(0).max(7),
  })
  .refine(
    (g) =>
      (!g.minimum || g.minimum < g.target) &&
      (!g.stretch || g.stretch > g.target) &&
      (g.unit !== 'Check' || (g.target === 1 && !g.stretch && !g.minimum)),
  );
export type Goal = z.infer<typeof goalSchema>;
export const basic: Goal = { unit: 'Check', target: 1, minimum: 0, stretch: 0, weekly: 0 };
export const maxAmount = 99999;
export const entrySchema = z.object({
  goal: goalSchema,
  checked: z.array(z.number().int().min(0).max(39)).max(40).optional(),
  amount: z.number().int().min(0).max(maxAmount),
  practiceDue: z.number().int().nonnegative().optional(),
  note: z.enum(['Small step', 'Avoided', 'Close call', 'It happened', 'Rest']).optional(),
});
export type Entry = z.infer<typeof entrySchema>;
export const journalSchema = z.object({
  goals: z.record(z.string(), goalSchema).default({}),
  entries: z.record(z.string(), z.record(z.string(), entrySchema)).default({}),
  light: z.string().default(''),
  stretchDay: z.iso.date().optional(),
});
export type Journal = z.infer<typeof journalSchema>;
export const paces = ['Light', 'Regular', 'Stretch'] as const;
export type Pace = typeof paces[number];
export function paceFor(journal: Journal, day: string): Pace {
  return journal.light === day ? 'Light' : journal.stretchDay === day ? 'Stretch' : 'Regular';
}
export function changePace(journal: Journal, day: string, pace: Pace): Journal {
  return { ...journal, light: pace === 'Light' ? day : '', stretchDay: pace === 'Stretch' ? day : undefined };
}
export function suggestedGoal(goal: Goal, pace: Pace) {
  if (pace === 'Stretch' && goal.stretch) return goal.stretch;
  if (pace === 'Light' && goal.minimum) return goal.minimum;
  return goal.target;
}
export function nextStep(goal: Goal, amount: number, pace: Pace) {
  const aim = suggestedGoal(goal, pace);
  const step = pace === 'Light' && goal.minimum > amount ? goal.minimum - amount
    : goal.unit === 'Minutes' ? 5 : 1;
  return Math.min(maxAmount - amount, amount < aim ? aim - amount : step, step);
}
export function tier(e?: Entry) {
  if (!e) return 'Unknown';
  if (e.note) return e.note;
  const { goal, amount } = e;
  return goal.stretch && amount >= goal.stretch
    ? 'Extra'
    : amount >= goal.target
      ? 'Done'
      : goal.minimum && amount >= goal.minimum
        ? 'Minimum'
        : amount
          ? 'Started'
          : 'Unknown';
}
export function resisted(note?: string) {
  return note === 'Avoided' || note === 'Close call';
}
// A dated journal entry survives even when the separate quick-log note is missing.
// Keep the old note as a fallback for snapshots from before the journal.
export function jailCheckIn(entry: Entry | undefined, filed: boolean, legacyNote?: Entry['note']) {
  if (filed) return 'It happened';
  const note = entry?.note ?? legacyNote;
  return note === 'It happened' || resisted(note) ? note : undefined;
}
export function achieved(e?: Entry) {
  return resisted(e?.note) || ['Done', 'Extra', 'Minimum'].includes(tier(e));
}
export function unitName(goal: Goal, quantity?: number) {
  if (quantity === 1 && goal.unit === 'Pages') return 'page';
  if (quantity === 1 && goal.unit === 'Glasses') return 'glass';
  return goal.unit === 'Minutes'
    ? 'min'
    : goal.unit === 'Check'
      ? 'check-in'
      : goal.unit.toLowerCase();
}
export function dateKey(day: string, delta: number) {
  const d = new Date(day + 'T12:00:00');
  d.setDate(d.getDate() + delta);
  return localDay(d);
}
// Case credits belong to missions. Only consecutive daily wins count here.
export function resistanceStreak(journal: Journal, id: string, day: string, status?: string) {
  if (status === 'It happened') return 0;
  let wins = resisted(status) ? 1 : 0;
  for (let offset = 1; resisted(journal.entries[dateKey(day, -offset)]?.[id]?.note); offset++) wins++;
  return wins;
}
export function weekCount(j: Journal, id: string, day: string, startSunday = false) {
  const weekday = new Date(day + 'T12:00:00').getDay();
  const offset = startSunday ? weekday : (weekday + 6) % 7;
  let n = 0;
  for (let i = 0; i <= offset; i++) if (achieved(j.entries[dateKey(day, -i)]?.[id])) n++;
  return n;
}
// Keep the goal used on each date. Changing the target must not rewrite earlier wins.
export function record(j: Journal, day: string, id: string, entry?: Entry): Journal {
  const entries = { ...j.entries };
  const next = { ...entries[day] };
  if (entry && (entry.amount || entry.note || entry.checked?.length)) next[id] = entry;
  else delete next[id];
  if (Object.keys(next).length) entries[day] = next;
  else delete entries[day];
  return { ...j, entries };
}
export function goalFor(j: Journal, id: string, day: string) {
  return j.entries[day]?.[id]?.goal ?? j.goals[id] ?? basic;
}
export function summary(j: Journal, id: string, day: string, length: number) {
  let wins = 0,
    rests = 0,
    recorded = 0,
    minimum = 0;
  const totals: Partial<Record<Goal['unit'], number>> = {};
  for (let i = 0; i < length; i++) {
    const entry = j.entries[dateKey(day, -i)]?.[id];
    if (!entry) continue;
    recorded++;
    if (tier(entry) === 'Rest') rests++;
    if (tier(entry) === 'Minimum') minimum++;
    if (achieved(entry)) wins++;
    if (entry.amount) totals[entry.goal.unit] = (totals[entry.goal.unit] ?? 0) + entry.amount;
  }
  return { wins, rests, recorded, minimum, totals };
}
