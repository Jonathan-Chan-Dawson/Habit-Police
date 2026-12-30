import { z } from 'zod';
import { groupingFields } from '../features/agenda/groups.ts';
import { journalSchema } from '../features/agenda/model.ts';
import { routinesSchema } from '../features/agenda/routines.ts';
import { focusSchema } from '../features/agenda/focus.ts';

const fields = z.object({
  journal: journalSchema.optional(),
  routines: routinesSchema.default({}),
  focus: focusSchema.optional(),
  // Habits follow a local clock. Mission reminders represent a single instant.
  reminderTimes: z.record(z.string(), z.union([z.iso.time({ precision: -1 }), z.iso.datetime()])).default({}),
  pins: z.array(z.string()).default([]),
  starts: z.record(z.string(), z.iso.date()).default({}),
  weekdays: z.record(z.string(), z.array(z.number().int().min(0).max(6))).default({}),
  notes: z.record(z.string(), z.object({
    day: z.string(),
    value: z.enum(['Small step', 'Avoided', 'Close call', 'It happened']),
  })).default({}),
  steps: z.record(z.string(), z.array(z.string().max(400)).max(40)).default({}),
  checks: z.record(z.string(), z.array(z.number().int().nonnegative())),
  offsets: z.record(z.string(), z.number().int()),
});
export const backup = fields.extend({
  journal: journalSchema,
  settings: z.object({
    ...groupingFields,
    viewMode: z.enum(['Minimal', 'Coach', 'Detective']),
    sunday: z.boolean(),
    coachHiddenOn: z.iso.date().optional(),
  }),
});
export type Backup = z.infer<typeof backup>;
export const workspace = fields.extend({
  cloudBase: backup.optional(),
});
export type Workspace = z.infer<typeof workspace>;
export class WorkspaceConflict extends Error {}

// Keep the public game's sample records, reports and AI interactions ephemeral.
export function personalOnly({ routines, journal, focus }: Workspace): Workspace {
  const entries: NonNullable<Workspace['journal']>['entries'] = {};
  for (const [day, items] of Object.entries(journal?.entries ?? {})) {
    const own = Object.entries(items).filter(([id]) => Object.hasOwn(routines, id));
    if (own.length) entries[day] = Object.fromEntries(own);
  }
  return {
    routines,
    focus: focus && Object.hasOwn(routines, focus.id) ? focus : undefined,
    reminderTimes: {},
    journal: {
      entries, goals: {}, light: journal?.light ?? '',
      ...(journal?.stretchDay && { stretchDay: journal.stretchDay }),
    },
    pins: [], starts: {}, weekdays: {}, notes: {}, steps: {}, checks: {}, offsets: {},
  };
}

// A slow earlier write must never replace a newer snapshot. Wait on reads too,
// including a rapid switch back to an account that's still saving.
export function orderedStorage(storage: {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
}, guardChanges = false) {
  const pending = new Map<string, Promise<void>>();
  const observed = new Map<string, string | null>();
  return {
    async read(key: string) {
      await pending.get(key);
      const value = (await storage.getItem(key)) ?? null;
      if (guardChanges) observed.set(key, value);
      return value;
    },
    write(key: string, value: unknown) {
      const json = JSON.stringify(value);
      const previous = pending.get(key);
      const save = async () => {
        // Refreshes and inactive tabs must not replace a newer checklist.
        if (guardChanges) {
          if (observed.get(key) === json) return;
          const current = (await storage.getItem(key)) ?? null;
          if (current !== json && current !== (observed.get(key) ?? null)) {
            throw new WorkspaceConflict('A newer list is saved on this device.');
          }
        }
        await storage.setItem(key, json);
        if (guardChanges) observed.set(key, json);
      };
      const result = previous ? previous.then(save, save) : save();
      pending.set(key, result);
      const release = () => {
        if (pending.get(key) === result) pending.delete(key);
      };
      void result.then(release, release);
      return result;
    },
  };
}
