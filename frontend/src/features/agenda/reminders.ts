import { achieved, dateKey, weekCount, type Journal } from './model.ts';
import { activeRoutines, type Routines } from './routines.ts';
import { localDay, missionDue } from '../../services/attempt.ts';
import type { Member, Mission } from '../../services/precinct';

export type Reminder = { id: string; title: string; at: number };
export const prefix = 'hp-routine-';

export function normalizeTime(value: string) {
  const match = value.trim().match(/^(\d{1,2}):?(\d{2})$/);
  return match ? match[1].padStart(2, '0') + ':' + match[2] : value.trim();
}

// Use the scheduled local date, or the next occurrence of this time for an
// undated or overdue mission. Persist that instant so it won't repeat tomorrow.
export function missionReminderAt(mission: Mission, time: string, now = Date.now()) {
  const due = missionDue(mission);
  const today = localDay(new Date(now));
  const day = due > now ? localDay(new Date(due)) : today;
  const next = !(due > now) && new Date(day + 'T' + time).getTime() <= now
    ? dateKey(day, 1) : day;
  const at = new Date(next + 'T' + time);
  // Don't silently move a time in a daylight-saving gap.
  return +at > now && at.toTimeString().slice(0, 5) === time ? at.getTime() : NaN;
}

export type ReminderScope = {
  reminderTimes: Record<string, string>;
  pins: string[];
  weekdays: Record<string, number[]>;
  starts?: Record<string, string>;
  roster: Member[];
  missions: Mission[];
  recorded: Member[];
  day: string;
};

export function shiftAlerts({ reminderTimes, pins, weekdays, starts = {}, roster, missions, recorded, day }: ReminderScope) {
  const habits = [];
  const once: Reminder[] = [];
  for (const m of roster) {
    const time = reminderTimes['habit:' + m.id];
    if (!time || m.archived || !pins.includes(m.id)) continue;
    const skip = m.lastSeen === day || recorded.some(r => r.id === m.id);
    habits.push({ id: m.id, title: m.habit, time, start: starts[m.id], days: weekdays[m.id] ?? [], skip: skip ? day : undefined });
  }
  for (const m of missions) {
    const key = 'mission:' + m.id;
    const time = reminderTimes[key];
    if (!time || !m.active || m.cancelled || m.local?.cancelled || m.startedAt) continue;
    once.push({ id: prefix + key, title: m.title, at: Date.parse(time) });
  }
  return { habits, once };
}

// Schedule exact local occurrences so a rest or completion can cancel just one day.
export function upcoming(
  routines: Routines, journal: Journal, sunday: boolean, now = Date.now(),
  shift?: ReturnType<typeof shiftAlerts>,
) {
  const today = localDay(new Date(now));
  const alerts = new Map<string, Reminder>();
  for (const item of shift?.once ?? []) if (item.at > now) alerts.set(item.id, item);
  function add(item: {
    id: string; title: string; time: string; days: number[]; skip?: string;
  }, first: string, weekly: number, once = false) {
    for (let i = 0; i < (once ? 1 : 60); i++) {
      const day = dateKey(first, i);
      const when = new Date(day + 'T' + item.time + ':00');
      if (day === item.skip || !(+when > now) || when.toTimeString().slice(0, 5) !== item.time ||
        (item.days.length && !item.days.includes(when.getDay()))) continue;
      const entry = journal.entries[day]?.[item.id];
      if (achieved(entry) || (entry?.note && entry.note !== 'Small step')) continue;
      if (weekly && weekCount(journal, item.id, day, sunday) >= weekly) continue;
      const id = prefix + item.id + '-' + day;
      alerts.set(id, { id, title: item.title, at: +when });
    }
  }
  for (const item of activeRoutines(routines, today)) {
    if (item.reminder && item.time) {
      add(item, item.start > today ? item.start : today, item.goal.weekly, item.once);
    }
  }
  for (const item of shift?.habits ?? []) {
    add(item, item.start > today ? item.start : today, journal.goals[item.id]?.weekly ?? 0);
  }
  return [...alerts.values()].sort((a, b) => a.at - b.at).slice(0, 60);
}
