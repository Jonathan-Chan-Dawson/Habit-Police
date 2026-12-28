import { z } from 'zod';
import { dateKey, goalSchema, record, weekCount, type Journal } from './model.ts';

export const blocks = ['Morning', 'Afternoon', 'Evening', 'Anytime'] as const;

const daySchema = z.iso.date();
const idSchema = z.string().trim().min(1).refine((id) => !(id in Object.prototype));

export const routineSchema = z
  .object({
    id: idSchema,
    title: z.string().trim().min(1),
    block: z.enum(blocks),
    time: z.string().regex(/^(?:([01]\d|2[0-3]):[0-5]\d)?$/),
    start: daySchema,
    days: z.array(z.int().min(0).max(6)).refine((days) => new Set(days).size === days.length),
    once: z.boolean(),
    steps: z.array(z.string().trim().min(1).max(400)).max(40).optional(),
    goal: goalSchema,
    archived: z.boolean().optional(),
    reminder: z.boolean().optional(),
    // An edit today can postpone a start date without leaving the old schedule active.
    effective: daySchema.optional(),
  })
  .refine(({ days, once, goal }) =>
    once ? !days.length && !goal.weekly : !days.length || !goal.weekly,
  );

export type Routine = z.infer<typeof routineSchema>;
export type Routines = Record<string, Routine[]>;
const effective = (item: Routine) => item.effective ?? item.start;

export const routinesSchema = z.record(idSchema, z.array(routineSchema).min(1)).refine((routines) =>
  Object.entries(routines).every(([id, history]) =>
    history.every((item, i) => item.id === id && (!i || effective(history[i - 1]) < effective(item))),
  ),
);

// Reconcile only today's checks. Earlier dates still use the original routine.
export function reconcileSteps(journal: Journal, day: string, previous: Routine | undefined, item: Routine) {
  const entry = journal.entries[day]?.[item.id];
  const before = previous?.steps;
  if (!entry || entry.note || !before?.length || item.archived) return journal;
  const after = item.steps ?? [];
  if (before.length === after.length && before.every((text, i) => text === after[i])) return journal;
  const indices = before.map((_, i) => i);
  const checked = after.flatMap((text, i) => {
    const match = indices.findIndex(index => before[index] === text);
    if (match === -1) return [];
    const [index] = indices.splice(match, 1);
    return (entry.checked?.includes(index) ?? !!entry.amount) ? [i] : [];
  });
  const amount = after.length ? Number(checked.length === after.length) : entry.amount;
  return record(journal, day, item.id, { ...entry, checked: after.length ? checked : undefined, amount });
}

export function saveRoutine(routines: Routines, item: Routine, effectiveDay: string): Routines {
  const next = routineSchema.parse({ ...item, effective: effectiveDay });
  const earlier = (routines[next.id] ?? []).filter((r) => effective(r) < effectiveDay);
  return { ...routines, [next.id]: [...earlier, next] };
}

function snapshot(history: Routine[], day: string) {
  for (let i = history.length - 1; i >= 0; i--) {
    if (effective(history[i]) <= day) return history[i];
  }
}

export function routineOn(routines: Routines, id: string, day: string): Routine | undefined {
  const item = snapshot(routines[id] ?? [], day);
  return item && item.start <= day ? item : undefined;
}

// A start date can fall outside the selected weekdays (e.g. a study plan created on Sunday).
export function firstScheduled(item: Pick<Routine, 'start' | 'days'>) {
  if (!item.days.length) return item.start;
  const weekday = new Date(item.start + 'T12:00:00').getDay();
  const delta = Math.min(...item.days.map(day => (day - weekday + 7) % 7));
  return dateKey(item.start, delta);
}

function compare(a: Routine, b: Routine) {
  return (
    blocks.indexOf(a.block) - blocks.indexOf(b.block) ||
    (a.time || '24:00').localeCompare(b.time || '24:00') ||
    a.title.localeCompare(b.title)
  );
}

export function routinesOn(routines: Routines, journal: Journal, day: string, sunday = false) {
  const weekday = new Date(day + 'T12:00:00').getDay();
  const rows: Routine[] = [];
  for (const history of Object.values(routines)) {
    const item = snapshot(history, day);
    if (!item) continue;
    const entry = journal.entries[day]?.[item.id];
    // Keep a logged row available for correction even after reaching a quota or editing the plan.
    if (entry) {
      rows.push({ ...item, goal: entry.goal });
      continue;
    }
    if (item.archived || item.start > day || (item.once && item.start !== day)) continue;
    if (item.days.length && !item.days.includes(weekday)) continue;
    if (item.goal.weekly && weekCount(journal, item.id, day, sunday) >= item.goal.weekly) continue;
    rows.push(item);
  }
  return rows.sort(compare);
}

export function activeRoutines(routines: Routines, day: string): Routine[] {
  return Object.values(routines)
    .map((history) => history[history.length - 1])
    .filter((item) => !item.archived && (!item.once || item.start >= day))
    .sort(compare);
}
