import type { Member, Mission } from '../../services/precinct';
import { achieved, dateKey, resisted, tier, type Entry, type Goal, type Journal } from './model.ts';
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

// A check-in can leave the to-do list without being a win. Never infer success
// from a closed row, an expired timer or an unreviewed mission.
export function completedToday(
  { total, done, rest }: { total: number; done: number; rest: number },
  assignments: Mission[], pendingTimer: boolean,
) {
  return !pendingTimer && done > 0 && done + rest === total &&
    assignments.every(m => !m.active && m.result === 'worked');
}

function weeklyHighlight(groups: ReviewGroup[]) {
  // Each habit has at most one entry per local date. Use only the records
  // already visible under that habit, including the goal as it was that day.
  let best: { id: string; text: string; days: number } | undefined;
  for (const group of groups) {
    const wins = group.records.filter(record => achieved(record.entry));
    const days = wins.length;
    if (days < 3 || days <= (best?.days ?? 0) || wins.some(record => record.title !== group.title)) continue;
    const resistedDays = wins.filter(record => record.entry.note === 'Close call').length;
    const minimum = group.counts.minimum;
    let run = 1, longest = 1;
    for (let i = 1; i < days; i++) {
      run = wins[i].date === dateKey(wins[i - 1].date, -1) ? run + 1 : 1;
      longest = Math.max(longest, run);
    }
    const text = resistedDays ? 'You resisted on ' + resistedDays + ' of your ' + days + ' winning days.'
      : minimum ? 'Your minimum earned ' + minimum + ' of your ' + days + ' wins.'
      : longest >= 3 ? 'You logged wins ' + longest + ' days in a row.'
      : 'You logged wins on ' + wins.map(({ date }) =>
          new Date(date + 'T12:00:00').toLocaleDateString('en', { weekday: 'short' })).reverse().join(', ') + '.';
    best = { id: group.id, text, days };
  }
  return best;
}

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
        ? resisted(entry.note) && member.lastSeen !== date ? 'full' : undefined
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
  const groups = Array.from(habits.values());
  const highlight = period === 7 ? weeklyHighlight(groups) : undefined;
  if (highlight) {
    const index = groups.findIndex(group => group.id === highlight.id);
    if (index > 0) groups.unshift(...groups.splice(index, 1));
  }
  return {
    from: dateKey(today, 1 - period), through: today, practiceDays, counts,
    habits: groups, tasks, highlight,
  };
}
