import { useSyncExternalStore } from 'react';
import type { Rank } from '@/services/precinct';

export type DemoProgress = { level: number; xp: number; day: string | null; streak: number; best: number };
export type PracticeAward = { rank: Rank; promoted: boolean; level?: number };

export function demoRank(best: number): Rank {
  return best >= 7 ? 'Sergeant' : best >= 5 ? 'Corporal' : best >= 3 ? 'Private' : 'Recruit';
}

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
    first = { level: start.level, xp: start.xp, day: streak ? yesterday() : null, streak, best: streak };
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
  return ids.length > 0 && ids.every((id) => observations.get(id) === today);
}

// Mission credit survives undoing a separate observation on the same date.
const training = new Map<string, string>();
const observations = new Map<string, string>();
export function trainedOn(id: string, date: Date) {
  return training.get(id) === date.toDateString();
}
const previous = new Map<string, DemoProgress>();
export function practicedOn(id: string, date: Date) {
  return observations.get(id) === date.toDateString();
}
// Rank follows the best streak, while levels follow XP. Announce only changes
// from this practice, even if a mission already earned today's credit.
export function logDemoPractice(id: string, initial: { level: number; xp: number }) {
  const before = read(id, initial);
  const next = practiceOnce(id, initial);
  if (!next) return;
  const rank = demoRank(next.best);
  const promoted = rank !== demoRank(before.best);
  const level = next.level > before.level ? next.level : undefined;
  return { day: next.day, award: promoted || level ? { rank, promoted, level } : undefined };
}
export function practiceOnce(id: string, initial: { level: number; xp: number }, mission = false) {
  const before = read(id, initial);
  const today = new Date().toDateString();
  const entries = mission ? training : observations;
  if (entries.get(id) === today) return;
  entries.set(id, today);
  if (!mission) previous.set(id, before);
  if (before.day === today) {
    saveDemoProgress(id, before);
    return before;
  }
  const xp = before.xp + 25;
  const next = {
    day: new Date().toDateString(),
    xp: xp % 100,
    level: before.level + Number(xp >= 100),
    streak: activeStreak(before) + 1,
    best: Math.max(before.best, activeStreak(before) + 1),
  };
  saveDemoProgress(id, next);
  return next;
}
export function undoPractice(id: string) {
  const before = previous.get(id);
  if (!before || !practicedOn(id, new Date())) return;
  previous.delete(id);
  observations.delete(id);
  saveDemoProgress(id, trainedOn(id, new Date()) ? progress.get(id)! : before);
}
