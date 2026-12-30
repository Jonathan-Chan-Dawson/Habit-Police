import { finished, itemGroup, type DayItem, type Labels } from './groups.ts';
import { achieved, dateKey, nextStep, paceFor, suggestedGoal, weekCount, type Goal, type Journal } from './model.ts';
import { routineOn, type Routine, type Routines } from './routines.ts';
import type { AgendaRow } from './schedule.ts';

function quantity(unit: Goal['unit'], n: number) {
  if (unit === 'Minutes') return n + (n === 1 ? ' minute' : ' minutes');
  if (unit === 'Pages') return n + (n === 1 ? ' page' : ' pages');
  if (unit === 'Glasses') return n + (n === 1 ? ' glass' : ' glasses');
  return n + (n === 1 ? ' count' : ' counts');
}

// Use the goal saved with the entry, even if tomorrow's target has already changed.
export function remainingPractice({ entry, member }: AgendaRow, light: boolean) {
  if (!entry?.amount || entry.note || achieved(entry) || member?.kind === 'jail') return;
  const { unit, target, minimum } = entry.goal;
  if (unit === 'Check') return;
  const left = (light && minimum ? minimum : target) - entry.amount;
  const amount = unit === 'Count' ? String(left) : quantity(unit, left);
  return amount + (light && minimum ? ' to your minimum' : ' to go');
}

// HQ only offers a link when there's something concrete to resume or attend to.
// Unscheduled, untouched rows can wait for an explicit “What's next?”.
export function deskPrompt(list: DayItem[], labels: Labels, now: string, light: boolean) {
  for (const part of suggestionsForToday(list, labels, now)) {
    if (!('row' in part)) continue;
    const { item, entry, member, filed } = part.row;
    if (member?.kind === 'jail' || filed || (part.time && part.time > now)) continue;
    const progress = remainingPractice(part.row, light);
    const step = entry?.checked?.length && item.steps?.find((_, i) => !entry.checked?.includes(i));
    const detail = progress || (step ? 'Next up · ' + step : part.time ? 'Scheduled for ' + part.time : '');
    if (detail) return { id: item.id, title: item.title, detail };
  }
}

function previous(item: Routine, routines: Routines, journal: Journal, today: string) {
  if (item.once) return;
  for (let back = 1; back <= 7; back++) {
    const date = dateKey(today, -back);
    const entry = journal.entries[date]?.[item.id];
    if (!entry || !entry.amount || entry.note || entry.goal.unit !== item.goal.unit) continue;
    const prior = routineOn(routines, item.id, date);
    if (!prior || prior.once || prior.title !== item.title) continue;
    const label = item.goal.unit === 'Check' ? 'Checked off' : quantity(item.goal.unit, entry.amount);
    return { date, label };
  }
}

// Start from the same personal rows as Today. An entry kept for correction can be off schedule.
export function coachHint(
  personal: Routine[], routines: Routines, journal: Journal, today: string, sunday: boolean,
) {
  const entries = journal.entries[today] ?? {};
  const weekday = new Date(today + 'T12:00:00').getDay();
  const due = personal.filter(item => {
    if (!Object.hasOwn(routines, item.id)) return false;
    if (item.archived || item.start > today || (item.once && item.start !== today)) return false;
    if (item.days.length && !item.days.includes(weekday)) return false;
    if (item.goal.weekly && weekCount(journal, item.id, today, sunday) >= item.goal.weekly) return false;
    const entry = entries[item.id];
    return !entry?.note && !achieved(entry);
  });
  const item = due.find(row => entries[row.id]?.amount) ?? due[0];
  if (!item) return;
  const { title, goal } = item;
  const amount = entries[item.id]?.amount ?? 0;
  const source = amount ? undefined : previous(item, routines, journal, today);
  if (goal.unit === 'Check') {
    const when = item.time ? ' at ' + item.time : '';
    const plan = item.once ? 'Due today' : 'On your plan today';
    return { title, message: plan + when + '. Check it off when you finish.', source };
  }

  const pace = paceFor(journal, today);
  const stretch = pace === 'Stretch' && !!goal.stretch;
  const aim = stretch ? goal.stretch : goal.minimum || suggestedGoal(goal, pace);
  const label = stretch ? 'stretch goal' : goal.minimum ? 'minimum' : 'target';
  const step = Math.min(aim - amount, nextStep(goal, amount, pace));
  const progress = amount ? quantity(goal.unit, amount) + ' logged today. ' : '';
  const action = amount ? 'Add ' : 'Start with ';
  const purpose = amount + step === aim
    ? ' to reach your ' + label
    : ' toward your ' + label + ' of ' + aim;
  return { title, message: progress + action + quantity(goal.unit, step) + purpose + '.', source };
}

// Pick one suggestion from the exact rows on Today. No model call or mutation.
export function suggestionsForToday(list: DayItem[], labels: Labels, now: string, minutes?: number) {
  const ready = list.filter(part => !finished(part) && !('row' in part && part.row.member?.archived));
  function rank(part: DayItem) {
    if ('mission' in part && part.mission.startedAt) return 0;
    if (part.time) return part.time <= now ? 1 : 8;
    const period = itemGroup(part, 'time', labels);
    if ((period === 'Tonight' && now < '17:00') || (period === 'Afternoon' && now < '12:00')) return 8;
    if ('row' in part && (part.row.entry?.amount || part.row.entry?.checked?.length)) return 2;
    const priority = itemGroup(part, 'commitment', labels);
    if (priority === 'Must do') return 3;
    if (priority === 'If there’s time') return 7;
    if ('row' in part && part.row.member?.kind === 'jail') return 6;
    return period === 'Anytime' ? 5 : 4;
  }
  function fits(part: DayItem) {
    if (minutes === undefined) return true;
    if ('mission' in part) return (part.mission.minutes ?? 0) <= minutes;
    const { item, entry } = part.row;
    return item.goal.unit !== 'Minutes' || item.goal.target - (entry?.amount ?? 0) <= minutes;
  }
  return ready.sort((a, b) => Number(fits(b)) - Number(fits(a)) || rank(a) - rank(b));
}

// A suggestion takes the user to the same row or timer they can use manually.
// No log is inferred from opening a suggestion or running a timer.
export function suggestionAction(part: DayItem) {
  if ('mission' in part) return { label: part.mission.startedAt ? 'Continue mission' : 'Open mission' };
  const { item, member, entry } = part.row;
  if (member?.kind === 'jail') return { label: 'Check in' };
  if (item.steps?.length) return { label: entry?.checked?.length ? 'Continue routine' : 'Open routine' };
  if (item.goal.unit === 'Minutes' || (item.goal.unit === 'Check' && member)) {
    const minutes = item.goal.unit === 'Check' ? 5 : Math.max(1, Math.min(5, item.goal.target - (entry?.amount ?? 0)));
    return { label: 'Start ' + minutes + ' min', minutes };
  }
  return { label: item.goal.unit === 'Check' ? 'Open task' :
    item.goal.unit === 'Pages' ? 'Log pages' : item.goal.unit === 'Glasses' ? 'Log glasses' : 'Log amount' };
}
