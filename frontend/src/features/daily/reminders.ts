import { achieved, dateKey, weekCount, type Journal } from './model.ts';
import { activeRoutines, type Routines } from './routines.ts';
import { localDay } from '../../services/attempt.ts';

export type Reminder = { id: string; title: string; at: number };
export const prefix = 'hp-routine-';

// Schedule exact local occurrences so a rest or completion can cancel just one day.
export function upcoming(routines: Routines, journal: Journal, sunday: boolean, now = Date.now()) {
  const today = localDay(new Date(now));
  const alerts: Reminder[] = [];
  for (const item of activeRoutines(routines, today)) {
    if (!item.reminder || !item.time) continue;
    const first = item.start > today ? item.start : today;
    for (let i = 0; i < (item.once ? 1 : 60); i++) {
      const day = dateKey(first, i);
      const when = new Date(day + 'T' + item.time + ':00');
      if (+when <= now || (item.days.length && !item.days.includes(when.getDay()))) continue;
      const entry = journal.entries[day]?.[item.id];
      if (achieved(entry) || entry?.note === 'Rest') continue;
      if (item.goal.weekly && weekCount(journal, item.id, day, sunday) >= item.goal.weekly) continue;
      alerts.push({ id: prefix + item.id + '-' + day, title: item.title, at: +when });
    }
  }
  return alerts.sort((a,b) => a.at - b.at).slice(0, 60);
}
