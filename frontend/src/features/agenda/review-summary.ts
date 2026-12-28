import type { Member } from '../../services/precinct';
import { dateKey, tier, type Entry, type Goal, type Journal } from './model.ts';
import type { Routines } from './routines.ts';

export const periods = [7, 30, 365] as const;
export type Period = (typeof periods)[number];
type Counts = { full: number; minimum: number; partial: number; rest: number };
type Source = { date: string; title: string; entry: Entry };
export type ReviewGroup = {
  id: string;
  title: string;
  counts: Counts;
  totals: Partial<Record<Goal['unit'], number>>;
  records: Source[];
};

const emptyCounts = (): Counts => ({ full: 0, minimum: 0, partial: 0, rest: 0 });
const group = (id: string, title: string): ReviewGroup => ({
  id, title, counts: emptyCounts(), totals: {}, records: [],
});

function category(entry: Entry): keyof Counts | undefined {
  switch (tier(entry)) {
    case 'Done':
    case 'Extra':
      return 'full';
    case 'Minimum':
      return 'minimum';
    case 'Started':
    case 'Small step':
      return 'partial';
    case 'Rest':
      return 'rest';
  }
}

export function reviewSummary(
  routines: Routines, journal: Journal, today: string, period: Period, roster: Member[] = [],
) {
  const members = new Map(roster.map(member => [member.id, member]));
  const counts = emptyCounts();
  const habits = new Map<string, ReviewGroup>();
  const tasks = group('tasks', 'One-time tasks');
  const versions = new Map<string, number>();
  let practiceDays = 0;
  for (let offset = 0; offset < period; offset++) {
    const date = dateKey(today, -offset);
    const entries = journal.entries[date];
    if (!entries) continue;
    let practiced = false;
    for (const [id, entry] of Object.entries(entries)) {
      const member = members.get(id);
      const kind = member?.kind === 'jail'
        ? entry.note === 'Avoided' && member.lastSeen !== date ? 'full' : undefined
        : category(entry);
      if (!kind) continue;
      let item: { title: string; once: boolean };
      if (member) {
        item = { title: member.habit, once: false };
      } else {
        if (!Object.hasOwn(routines, id)) continue;
        // Walk each history backwards once. A logged day survives edits to its start date.
        const history = routines[id];
        let i = versions.get(id) ?? history.length - 1;
        while (i >= 0 && (history[i].effective ?? history[i].start) > date) i--;
        versions.set(id, i);
        if (i < 0) continue;
        item = history[i];
      }
      let section = tasks;
      if (!item.once) {
        if (kind === 'full' || kind === 'minimum') practiced = true;
        counts[kind]++;
        section = habits.get(id) ?? group(id, item.title);
        habits.set(id, section);
      }
      section.counts[kind]++;
      section.records.push({ date, title: item.title, entry });
      const unit = entry.goal.unit;
      if (!item.once && kind !== 'rest' && unit !== 'Check' && entry.amount > 0) {
        section.totals[unit] = (section.totals[unit] ?? 0) + entry.amount;
      }
    }
    if (practiced) practiceDays++;
  }
  return {
    from: dateKey(today, 1 - period), through: today, practiceDays, counts,
    habits: Array.from(habits.values()), tasks,
  };
}
