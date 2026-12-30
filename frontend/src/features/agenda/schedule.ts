import { localDay, missionDue } from '../../services/attempt.ts';
import type { Member, Mission } from '../../services/precinct';
import { achieved, resisted, goalFor, weekCount, type Entry, type Journal } from './model.ts';
import { routinesOn, type Routine, type Routines } from './routines.ts';

// Only scheduled or started missions belong on the calendar. Drafts live in Dispatch.
// A focus timer already has a row for the habit it tracks.
export function assignmentsOn(missions: Mission[], date: string, today: string) {
  return missions.filter(m => {
    if (m.id.startsWith('focus:') || m.cancelled || m.local?.cancelled) return false;
    if (!m.active) return (m.finishedOn ?? (m.local?.endedAt && localDay(new Date(m.local.endedAt)))) === date;
    const due = missionDue(m);
    if (!m.startedAt && (!due || !Number.isFinite(due))) return false;
    const scheduled = due && Number.isFinite(due) ? localDay(new Date(due)) : today;
    return (scheduled < today ? today : scheduled) === date;
  });
}

// Keep rows in place as people check them off. Explicit times take priority
// over a general daypart, and unplanned work follows the scheduled items.
export function dailyList(rows: AgendaRow[], missions: Mission[], times: Record<string, string> = {}) {
  const byBlock = { Morning: '08:00', Afternoon: '13:00', Evening: '18:00', Anytime: '24:00' };
  const items = rows.map(row => {
    const time = row.member ? times['habit:' + row.item.id] ?? '' : row.item.time;
    return { row, time, order: time || byBlock[row.item.block] };
  });
  const assignments = missions.map(mission => {
    const due = missionDue(mission);
    const time = due && Number.isFinite(due) ? new Date(due).toTimeString().slice(0, 5) : '';
    return { mission, time, order: time || '24:00' };
  });
  return [...items, ...assignments].sort((a, b) => a.order.localeCompare(b.order));
}

export function dayStats(rows: AgendaRow[], missions: Mission[]) {
  const stats = activity(rows);
  stats.total += missions.length;
  stats.done += missions.filter(m => !m.active).length;
  stats.started += missions.filter(m => m.active && !!m.startedAt).length;
  const incidents = rows.filter(row => row.entry?.note !== 'Rest' && incident(row)).length;
  return { ...stats, incidents };
}

export type AgendaRow = {
  item: Routine;
  entry?: Entry;
  member?: Member;
  filed?: boolean;
};

export function agendaFor({
  today, date, routines, journal, sunday, roster, pins, weekdays, starts = {},
}: {
  today: string;
  date: string;
  routines: Routines;
  journal: Journal;
  sunday: boolean;
  roster: Member[];
  pins: string[];
  weekdays: Record<string, number[]>;
  starts?: Record<string, string>;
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
    const start = starts[id] ?? today;
    const filed = member.lastSeen === date;
    if (!entry && !filed) {
      if (member.archived || date < today || date < start || !pins.includes(id)) continue;
      if (days.length && !days.includes(new Date(date + 'T12:00:00').getDay())) continue;
      if (goal.weekly && weekCount(journal, id, date, sunday) >= goal.weekly) continue;
    } else if (!entry && !pins.includes(id)) continue;
    rows.push({
      item: { id, title: habit, start, block: 'Anytime', time: '', days, goal, once: false },
      entry, member, filed,
    });
  }
  return rows;
}

export function completed(row: AgendaRow) {
  if (row.member?.kind === 'jail') return !row.filed && resisted(row.entry?.note);
  return achieved(row.entry) || (row.item.goal.unit === 'Check' && !!row.filed);
}

export function incident(row: AgendaRow) {
  return row.member?.kind === 'jail' && (!!row.filed || row.entry?.note === 'It happened');
}

// An unmeasured start (small step or active mission) has no honest percentage.
export function startedProgress(rows: AgendaRow[], missions: Mission[]) {
  const starts: (number | null)[] = [];
  for (const row of rows) {
    const { entry, item } = row;
    if (!entry || row.member?.kind === 'jail' || entry.note === 'Rest' || completed(row)) continue;
    if (item.steps?.length && entry.checked?.length) {
      starts.push(Math.min(1, entry.checked.length / item.steps.length));
    } else if (entry.amount > 0) {
      starts.push(Math.min(1, entry.amount / entry.goal.target));
    } else if (entry.note === 'Small step') starts.push(null);
  }
  for (const m of missions) if (m.active && m.startedAt) starts.push(null);
  return starts;
}

// A check-in can finish a row without earning a win. Rest is outside the target.
export function dailyProgress(rows: AgendaRow[], missions: Mission[]) {
  const { done, total, rest, incidents } = dayStats(rows, missions);
  const logged = done + incidents;
  const label = !total ? '' : rest === total ? 'All skipped' :
    logged + ' of ' + (total - rest) + (logged > done ? ' logged' : ' done');
  return { done, total, rest, logged, label };
}

export function activity(rows: AgendaRow[]) {
  let done = 0, rest = 0;
  for (const row of rows) {
    if (completed(row)) done++;
    else if (row.entry?.note === 'Rest') rest++;
  }
  return { done, rest, started: startedProgress(rows, []).length, total: rows.length };
}

export function schedule(item: Routine) {
  if (item.once) return 'Once · ' + item.start;
  return frequency(item.days, item.goal.weekly);
}

function frequency(days: number[], weekly: number) {
  if (weekly) return weekly === 1 ? 'Once a week' : weekly + ' days a week';
  if (days.length === 5 && !days.includes(0) && !days.includes(6)) return 'Weekdays';
  if (days.length === 2 && days.includes(0) && days.includes(6)) return 'Weekends';
  const labels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return days.length && days.length !== 7
    ? [...days].sort((a, b) => (a + 6) % 7 - (b + 6) % 7).map(day => labels[day]).join(', ')
    : 'Every day';
}

// An absent schedule is a one-off task or an unscheduled habit. An empty day list repeats daily.
export function checklistTime(time: string | undefined, days?: number[], weekly = 0) {
  const repeat = days && frequency(days, weekly);
  return [time, repeat === 'Every day' ? 'Daily' : repeat].filter(Boolean).join(' · ');
}
