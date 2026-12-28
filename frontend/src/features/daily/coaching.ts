import { achieved, dateKey, nextStep, paceFor, suggestedGoal, weekCount, type Goal, type Journal } from './model.ts';
import { routineOn, type Routine, type Routines } from './routines.ts';

function quantity(unit: Goal['unit'], n: number) {
  if (unit === 'Minutes') return n + (n === 1 ? ' minute' : ' minutes');
  if (unit === 'Pages') return n + (n === 1 ? ' page' : ' pages');
  if (unit === 'Glasses') return n + (n === 1 ? ' glass' : ' glasses');
  return n + (n === 1 ? ' count' : ' counts');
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
