import { maxAmount, unitName, type Goal } from '../agenda/model.ts';

// Only the wording varies. The journal, reminders and case history use the original values.
const phrases: [RegExp, string][] = [
  [/scroll/i, 'I scrolled'],
  [/impulse (buy|shop)|unplanned purchase/i, 'I bought it'],
  [/procrastinat|putting off|avoiding homework/i, 'I delayed'],
  [/staying up late|late nights?/i, 'Stayed up'],
  [/oversleep/i, 'Overslept'],
  [/daydream|mind wandering/i, 'Drifted off'],
  [/skipping (meals|breakfast|lunch|dinner|rehearsal)/i, 'Skipped it'],
  [/binge[ -]watch/i, 'I binged'],
  [/forgetting water/i, 'Forgot'],
  [/sitting for hours/i, 'Sat too long'],
  [/negative self[ -]talk/i, 'Self-doubt'],
  [/running late/i, 'I was late'],
  [/interrupting/i, 'Cut in'],
  [/overthinking/i, 'Overthought'],
  [/nail bit|bit.*nails/i, 'Bit nails'],
  [/working through breaks/i, 'No breaks'],
  [/snooz/i, 'I snoozed'],
  [/snack/i, 'I snacked'],
];

export const slipLabels = [
  ...phrases.map(([, label]) => label), 'I slipped', 'I checked', 'I watched',
  'I played', 'I spent', 'I smoked', 'I drank', 'I swore', 'I yelled', 'I picked',
];

export function checkInLabels(habit: string, custom?: string) {
  const known = phrases.find(([test]) => test.test(habit))?.[1];
  const fallback = custom && slipLabels.includes(custom) ? custom : 'I slipped';
  return ['Avoided', 'Resisted', known ?? fallback];
}

export function dailyAmount(goal: Goal, amount: number) {
  if (goal.unit === 'Check') return;
  const unit = goal.unit === 'Count' ? '' : ' ' + unitName(goal, goal.target);
  return amount + '/' + goal.target + unit;
}

export function checkInCue(note?: string | null) {
  return note === 'Avoided' ? 'badge' : note === 'Close call' ? 'worked' : 'tick';
}

export function resistedLine(habit: string) {
  if (/procrastinat|putting off/i.test(habit)) return 'You beat me to it?!';
  if (/staying up late|late nights?/i.test(habit)) return 'But it’s barely midnight!';
  if (/oversleep|snooz/i.test(habit)) return 'There goes my snooze button.';
  if (/impulse buy|impulse shop/i.test(habit)) return 'My cart was ready!';
  if (/scroll/i.test(habit)) return 'You found the exit?!';
}

// The + action is relative. Only the pencil editor replaces the daily total.
export function practiceIncrement(goal: Goal, amount: number) {
  if (goal.unit === 'Check' || amount >= maxAmount) return;
  return {
    label: goal.unit === 'Count' ? '+1' : '+1 ' + unitName(goal, 1),
    total: amount + 1,
  };
}
