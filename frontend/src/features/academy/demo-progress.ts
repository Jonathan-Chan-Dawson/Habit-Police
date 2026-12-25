import { useSyncExternalStore } from 'react';

export type DemoProgress = { level: number; xp: number; day: string | null; streak: number };

// Fictional practice through yesterday, scoped to the four sample recruits only.
const sampleStreaks: Record<string, number> = { focus: 6, books: 3, strong: 4 };
function yesterday() {
  const date = new Date();
  date.setDate(date.getDate() - 1);
  return date.toDateString();
}

export function activeStreak({ day, streak }: DemoProgress) {
  return day === new Date().toDateString() || day === yesterday() ? streak : 0;
}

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
    const streak = sampleStreaks[id] ?? 0;
    first = { level: start.level, xp: start.xp, day: streak ? yesterday() : null, streak };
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

const previous = new Map<string, DemoProgress>();
export function practicedOn(id: string, date: Date) {
  return progress.get(id)?.day === date.toDateString();
}
export function practiceOnce(id: string, initial: { level: number; xp: number }) {
  const before = read(id, initial);
  if (practicedOn(id, new Date())) return;
  previous.set(id, before);
  const xp = before.xp + 25;
  const next = {
    day: new Date().toDateString(),
    xp: xp % 100,
    level: before.level + Number(xp >= 100),
    streak: activeStreak(before) + 1,
  };
  saveDemoProgress(id, next);
  return next;
}
export function undoPractice(id: string) {
  const before = previous.get(id);
  if (!before || !practicedOn(id, new Date())) return;
  previous.delete(id);
  saveDemoProgress(id, before);
}
