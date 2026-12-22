import type { Portrait, Recruit } from '@/services/precinct';
import { useSyncExternalStore } from 'react';

type DemoRecruit = Extract<Recruit, { source: 'demo' }>;

// Recruits the user adds in the demo. Session only, like the rest of the demo data.
let recruits: DemoRecruit[] = [];
let counter = 0;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useCustomRecruits(): DemoRecruit[] {
  return useSyncExternalStore(
    subscribe,
    () => recruits,
    () => recruits,
  );
}

export function addCustomRecruit(input: { habit: string; name: string; portrait: Portrait }) {
  const habit = input.habit.trim();
  counter += 1;
  const recruit: DemoRecruit = {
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
}