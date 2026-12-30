import type { Portrait, Recruit, Suspect } from '@/services/precinct';
import { useSyncExternalStore } from 'react';

type DemoRecruit = Extract<Recruit, { source: 'demo' }>;

// Characters the user adds in the demo. Session only, like the rest of the demo data.
let recruits: (DemoRecruit | Suspect)[] = [];
let counter = 0;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useCustomMembers() {
  return useSyncExternalStore(
    subscribe,
    () => recruits,
    () => recruits,
  );
}

export function addCustomMember(input: {
  kind: 'academy' | 'jail';
  habit: string;
  name: string;
  portrait: Portrait;
  checkInLabel?: string;
}) {
  const habit = input.habit.trim();
  counter += 1;
  const recruit: DemoRecruit | Suspect =
    input.kind === 'jail'
      ? {
          id: 'custom-' + counter,
          kind: 'jail',
          checkInLabel: input.checkInLabel,
          stage: 'Investigating',
          portrait: input.portrait,
          habit,
          name: input.name.trim() || 'The ' + habit + ' Bandit',
          quote: 'You’ll have to catch me in the act.',
          tip: 'Notice the first cue and pause for ten seconds.',
        }
      : {
          id: `custom-${counter}`,
          kind: 'academy',
          source: 'demo',
          portrait: input.portrait,
          name: input.name.trim() || `Rookie ${habit}`,
          habit,
          level: 1,
          xp: 0,
          quote: 'Day one. Let’s go!',
          ability: 'Fresh Start',
          tip: `Start tiny: spend just two minutes on ${habit.toLowerCase()} today.`,
        };
  // A new array each time, so React notices the change.
  recruits = [...recruits, recruit];
  listeners.forEach((listener) => listener());
  return recruit;
}
