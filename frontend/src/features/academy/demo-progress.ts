import { useSyncExternalStore } from 'react';

export type DemoProgress = { level: number; xp: number; day: string | null };

// Demo-only progress, kept while the app is open. Every screen that shows a
// recruit's level or XP reads from here, so they always agree.
const progress = new Map<string, DemoProgress>();
const listeners = new Set<() => void>();
let version = 0;

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getVersion() {
  return version;
}

export function useDemoProgress(id: string, start: { level: number; xp: number }): DemoProgress {
  // Re-render whenever any recruit's progress changes.
  useSyncExternalStore(subscribe, getVersion, getVersion);
  return progress.get(id) ?? { level: start.level, xp: start.xp, day: null };
}

export function saveDemoProgress(id: string, next: DemoProgress) {
  progress.set(id, next);
  version += 1;
  listeners.forEach((listener) => listener());
}

export function allPracticedToday(ids: string[], today: string) {
  return ids.length > 0 && ids.every((id) => progress.get(id)?.day === today);
}