import type { Member } from '../../services/precinct';
import { achieved, goalFor, weekCount, type Entry, type Journal } from './model.ts';
import { routinesOn, type Routine, type Routines } from './routines.ts';

export type AgendaRow = {
  item: Routine;
  entry?: Entry;
  member?: Member;
  filed?: boolean;
};

export function agendaFor({
  today, date, routines, journal, sunday, roster, pins, weekdays,
}: {
  today: string;
  date: string;
  routines: Routines;
  journal: Journal;
  sunday: boolean;
  roster: Member[];
  pins: string[];
  weekdays: Record<string, number[]>;
}): AgendaRow[] {
  const entries = journal.entries[date] ?? {};
  const rows: AgendaRow[] = routinesOn(routines, journal, date, sunday).map(item => ({
    item, entry: entries[item.id],
  }));
  // Older game pins have no start dates. Show actual past entries only.
  for (const member of roster) {
    const { id, habit } = member;
    const entry = entries[id];
    const goal = goalFor(journal, id, date);
    const days = weekdays[id] ?? [];
    const filed = member.lastSeen === date;
    if (!entry && !filed) {
      if (member.archived || date < today || !pins.includes(id)) continue;
      if (days.length && !days.includes(new Date(date + 'T12:00:00').getDay())) continue;
      if (goal.weekly && weekCount(journal, id, date, sunday) >= goal.weekly) continue;
    } else if (!entry && !pins.includes(id)) continue;
    rows.push({
      item: { id, title: habit, start: today, block: 'Anytime', time: '', days, goal, once: false },
      entry, member, filed,
    });
  }
  return rows;
}

export function completed(row: AgendaRow) {
  if (row.member?.kind === 'jail') return !row.filed && row.entry?.note === 'Avoided';
  return achieved(row.entry) || (row.item.goal.unit === 'Check' && !!row.filed);
}

export function activity(rows: AgendaRow[]) {
  let done = 0, rest = 0, started = 0;
  for (const row of rows) {
    if (completed(row)) done++;
    else if (row.entry?.note === 'Rest') rest++;
    else if (row.entry) started++;
  }
  return { done, rest, started, total: rows.length };
}

export function schedule(item: Routine) {
  if (item.once) return 'Once · ' + item.start;
  if (item.goal.weekly) return item.goal.weekly === 1 ? 'Once a week' : item.goal.weekly + ' days a week';
  const labels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return item.days.length && item.days.length !== 7
    ? [...item.days].sort((a, b) => (a + 6) % 7 - (b + 6) % 7).map(day => labels[day]).join(', ')
    : 'Every day';
}
