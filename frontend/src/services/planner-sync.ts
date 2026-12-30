import { z } from 'zod';
import { backup, type Backup } from './workspace.ts';

export type Choice = 'device' | 'cloud';
export class ConcurrentEdit extends Error {}
const version = z.object({ revision: z.int().nonnegative() });
const response = version.extend({ snapshot: backup.nullable() });

export function same(a: unknown, b: unknown) {
  // Object order is not stable after a PostgreSQL jsonb round trip.
  function canonical(_key: string, value: unknown) {
    return value && typeof value === 'object' && !Array.isArray(value)
      ? Object.fromEntries(Object.entries(value).sort(([x], [y]) => x < y ? -1 : x > y ? 1 : 0))
      : value;
  }
  return a === b || JSON.stringify(a, canonical) === JSON.stringify(b, canonical);
}

// Merge independent rows, never individual fields of a measured entry or timer.
export function reconcile(base: Backup | undefined, local: Backup, remote: Backup, choice?: Choice) {
  function pick<T>(before: T | undefined, left: T, right: T) {
    if (same(left, right) || same(before, right)) return left;
    if (same(before, left)) return right;
    if (!choice) throw new ConcurrentEdit();
    return choice === 'device' ? left : right;
  }
  function records<T>(before: Record<string, T> = {}, left: Record<string, T>, right: Record<string, T>) {
    const entries = new Set([...Object.keys(left), ...Object.keys(right)]);
    return Object.fromEntries([...entries].sort().flatMap(key => {
      const value = pick(before[key], left[key], right[key]);
      return value === undefined ? [] : [[key, value]];
    }));
  }
  const a = base?.journal, b = local.journal, c = remote.journal;
  const previous = base?.focus;
  const focus = pick(previous, local.focus, remote.focus);
  const kept = focus === local.focus ? local : remote;
  const other = kept === local ? remote : local;
  // Saving a timer adds minutes and removes its review in one action. If the
  // user keeps an edited review instead, don't import the other device's save
  // for that same row. Unrelated dates, items and discarded timers merge normally.
  const keepReview = previous && focus && focus.id === previous.id && focus.day === previous.day &&
    (other.focus?.id !== previous.id || other.focus.day !== previous.day) &&
    (other.journal.entries[previous.day]?.[previous.id]?.amount ?? 0) >
      (a?.entries[previous.day]?.[previous.id]?.amount ?? 0);
  const entries: Backup['journal']['entries'] = {};
  for (const day of [...new Set([...Object.keys(b.entries), ...Object.keys(c.entries)])].sort()) {
    const items = records(a?.entries[day], b.entries[day] ?? {}, c.entries[day] ?? {});
    if (keepReview && day === previous.day) {
      const original = kept.journal.entries[day]?.[previous.id];
      if (original) items[previous.id] = original;
      else delete items[previous.id];
    }
    if (Object.keys(items).length) entries[day] = items;
  }
  const pins = [...new Set([...local.pins, ...remote.pins])].filter(id =>
    pick(!!base?.pins.includes(id), local.pins.includes(id), remote.pins.includes(id)));
  const { groupLabels: priorLabels, ...prior } = base?.settings ?? { viewMode: 'Detective', sunday: false };
  const { groupLabels: localLabels, ...localSettings } = local.settings;
  const { groupLabels: remoteLabels, ...remoteSettings } = remote.settings;
  const groupLabels = records(priorLabels, localLabels ?? {}, remoteLabels ?? {});
  const result = backup.parse({
    settings: {
      ...records<unknown>(prior, localSettings, remoteSettings),
      ...(Object.keys(groupLabels).length ? { groupLabels } : {}),
    },
    journal: {
      entries, goals: records(a?.goals, b.goals, c.goals),
      ...pick({ light: a?.light ?? '', stretchDay: a?.stretchDay },
        { light: b.light, stretchDay: b.stretchDay }, { light: c.light, stretchDay: c.stretchDay }),
    },
    routines: records(base?.routines, local.routines, remote.routines),
    focus,
    pins: pins.sort(),
    ...Object.fromEntries((['starts', 'weekdays', 'notes', 'steps', 'checks', 'offsets', 'reminderTimes'] as const).map(key =>
      [key, records<unknown>(base?.[key], local[key], remote[key])])),
  });
  if (result.focus === undefined) delete result.focus;
  if (!result.journal.stretchDay) delete result.journal.stretchDay;
  return result;
}

export async function syncPlanner(
  request: (body?: object) => Promise<unknown>, base: Backup | undefined, local: Backup, choice?: Choice,
) {
  const { revision, snapshot } = response.parse(await request());
  if ((revision === 0) !== (snapshot === null)) throw new Error('Invalid planner version');
  const merged = snapshot ? reconcile(base, local, snapshot, choice) : backup.parse(local);
  if (!snapshot || !same(merged, snapshot)) {
    const saved = version.parse(await request({ revision, snapshot: merged }));
    if (saved.revision !== revision + 1) throw new Error('Missing save confirmation');
  }
  return merged;
}
