import { z } from 'zod';
import { completed, incident, type dailyList } from './schedule.ts';

export const groupingNames = {
  time: 'Time of day', type: 'Type', commitment: 'Commitment', area: 'Area of life', list: 'Plain list',
} as const;
const periods = ['Before noon', 'Afternoon', 'Anytime', 'Tonight'] as const;
const types = ['Tasks & routines', 'Habits', 'Missions'];
const priorities = ['Must do', 'Planned', 'If there’s time'] as const;
const areas = ['Learning', 'Home & errands', 'Wellbeing', 'Work', 'Personal'];
export const groupingFields = {
  grouping: z.enum(groupingNamesKeys()).optional(),
  groupLabels: z.record(z.string(), z.object({
    time: z.enum(periods).optional(),
    commitment: z.enum(priorities).optional(),
    area: z.string().trim().min(1).max(32).optional(),
  })).optional(),
};
export type Grouping = keyof typeof groupingNames;
export type Labels = NonNullable<z.infer<typeof groupingFields.groupLabels>>;
export type DayItem = ReturnType<typeof dailyList>[number];
export type EditableGroup = Exclude<Grouping, 'type' | 'list'>;

export function groupingNamesKeys() {
  return Object.keys(groupingNames) as Grouping[];
}

export function itemKey(part: DayItem) {
  return 'mission' in part ? 'mission:' + part.mission.id : 'row:' + part.row.item.id;
}

export function groupOptions(by: EditableGroup, labels: Labels) {
  if (by === 'time') return periods;
  if (by === 'commitment') return priorities;
  return [...new Set([...areas, ...Object.values(labels).flatMap(value => value.area && value.area !== 'Unassigned' ? [value.area] : [])])];
}

// Only the demo's built-in roster has sample labels. New items have neutral defaults.
const examples: Labels = {
  'row:focus': { time: 'Before noon', area: 'Learning', commitment: 'Must do' },
  'row:books': { area: 'Learning' },
  'row:strong': { area: 'Wellbeing', commitment: 'If there’s time' },
  'row:later': { area: 'Learning' },
  'row:midnight': { time: 'Tonight', area: 'Wellbeing' },
};

export function itemGroup(part: DayItem, by: Grouping, labels: Labels) {
  if (by === 'list') return '';
  const row = 'row' in part ? part.row : undefined;
  if (by === 'type') return !row ? types[2] : row.member ? types[1] : types[0];
  const key = itemKey(part);
  const preset = row?.member && !row.member.leadId ? examples[key] : undefined;
  const value = labels[key]?.[by] ?? preset?.[by];
  if (by === 'commitment') return value ?? 'Planned';
  if (by === 'area') return value ?? 'Unassigned';
  // Exact times always win, even after the reminder is rescheduled.
  if (part.time) return part.time < '12:00' ? 'Before noon' : part.time < '17:00' ? 'Afternoon' : 'Tonight';
  return value ?? (row?.item.block === 'Morning' ? 'Before noon'
    : row?.item.block === 'Evening' ? 'Tonight' : row?.item.block ?? 'Anytime');
}

export function finished(part: DayItem) {
  if ('mission' in part) return !part.mission.active;
  const row = part.row;
  return completed(row) || row.entry?.note === 'Rest' || incident(row);
}

// Finishing a check-in closes the task even when the result wasn't a win.
export function groupDay(list: DayItem[], by: Grouping, labels: Labels,
  held?: { key: string; wasFinished: boolean }, settling?: ReadonlySet<string>) {
  const groups = new Map<string, DayItem[]>();
  const checked: DayItem[] = [];
  for (const part of list) {
    if (held?.key === itemKey(part) ? held.wasFinished : !settling?.has(itemKey(part)) && finished(part)) {
      checked.push(part);
      continue;
    }
    const name = itemGroup(part, by, labels);
    const section = groups.get(name) ?? [];
    section.push(part);
    groups.set(name, section);
  }
  const order: readonly string[] = by === 'type' ? types : by === 'list' ? ['']
    : by === 'area' ? [...groupOptions(by, labels), 'Unassigned'] : groupOptions(by, labels);
  return { sections: order.flatMap(label => {
    const items = groups.get(label);
    return items ? [{ label, items }] : [];
  }), checked };
}
