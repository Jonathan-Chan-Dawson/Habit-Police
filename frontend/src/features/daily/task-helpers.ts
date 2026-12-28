import { achieved, type Journal } from './model.ts';
import type { Routine, Routines } from './routines.ts';

function unfinished(item: Routine, journal: Journal, today: string) {
  if (!item.once || item.start >= today) return false;
  const entry = journal.entries[item.start]?.[item.id];
  return !achieved(entry) && entry?.note !== 'Rest';
}

export function recoveryItems(routines: Routines, journal: Journal, today: string, archived = false) {
  const items: Routine[] = [];
  for (const history of Object.values(routines)) {
    const item = history.at(-1);
    if (!item || !!item.archived !== archived) continue;
    if (archived || unfinished(item, journal, today)) items.push(item);
  }
  return items.sort((a, b) => b.start.localeCompare(a.start) || a.title.localeCompare(b.title));
}

// Only change the schedule. Earlier amounts stay on their original dates under the same ID.
export function recoverItem(item: Routine, journal: Journal, today: string, focusId?: string) {
  if (item.id === focusId) return;
  const move = unfinished(item, journal, today);
  if (!item.archived && !move) return;
  return { ...item, archived: false, start: move ? today : item.start };
}
