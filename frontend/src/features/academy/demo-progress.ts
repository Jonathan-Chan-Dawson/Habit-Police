import { useSyncExternalStore } from 'react';

export type DemoProgress = { level: number; xp: number; day: string | null };

// Demo-only progress, kept while the app is open. Every screen that shows a
// recruit's level or XP reads from here, so they always agree.
let revision = 0;
export function useDemoRevision() {
  return useSyncExternalStore(
    subscribe,
    () => revision,
    () => revision,
  );
}
export function currentLevel(id: string, initial: number) {
  return progress.get(id)?.level ?? initial;
}
const progress = new Map<string, DemoProgress>();
// Starting values, created once per recruit so React sees a stable object.
const starts = new Map<string, DemoProgress>();
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function read(id: string, start: { level: number; xp: number }): DemoProgress {
  const saved = progress.get(id);
  if (saved) return saved;
  let first = starts.get(id);
  if (!first) {
    first = { level: start.level, xp: start.xp, day: null };
    starts.set(id, first);
  }
  return first;
}

export function useDemoProgress(id: string, start: { level: number; xp: number }): DemoProgress {
  // The returned value comes straight from the store, so React re-renders
  // whenever it changes.
  return useSyncExternalStore(
    subscribe,
    () => read(id, start),
    () => read(id, start),
  );
}

export function saveDemoProgress(id: string, next: DemoProgress) {
  progress.set(id, next);
  revision++;
  listeners.forEach((listener) => listener());
}

export function allPracticedToday(ids: string[], today: string) {
  return ids.length > 0 && ids.every((id) => progress.get(id)?.day === today);
}
