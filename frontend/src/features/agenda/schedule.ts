import { localDay, missionDue } from '../../services/attempt.ts';
import type { Member, Mission } from '../../services/precinct';
import { achieved, goalFor, weekCount, type Entry, type Journal } from './model.ts';
import { routinesOn, type Routine, type Routines } from './routines.ts';

// Unscheduled and overdue assignments belong to today. A finished mission belongs
// only to its result date. Focus missions already have an underlying habit row.
export function assignmentsOn(missions: Mission[], date: string, today: string) {
  return missions.filter(m => {
    if (m.id.startsWith('focus:') || m.cancelled || m.local?.cancelled) return false;
    if (!m.active) return (m.finishedOn ?? (m.local?.endedAt && localDay(new Date(m.local.endedAt)))) === date;
    const due = missionDue(m);
    const scheduled = due && Number.isFinite(due) ? localDay(new Date(due)) : today;
    return (scheduled < today ? today : scheduled) === date;
  });
}

export function dayStats(rows: AgendaRow[], missions: Mission[]) {
  const stats = activity(rows);
  stats.total += missions.length;
  stats.done += missions.filter(m => !m.active).length;
  stats.started += missions.filter(m => m.active && !!m.startedAt).length;
  return stats;
}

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
