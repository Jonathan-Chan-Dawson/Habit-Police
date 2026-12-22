import { useSyncExternalStore } from 'react';
import type { CaseEvent, Portrait } from '@/services/precinct';

export type ActiveJailMission = { id: string; caseId: string; title: string };
export type CompletedJailMission = { title: string; date: string; note: string; difficulty: number; better: string };
const active = new Map<string, ActiveJailMission>();
const completed = new Set<string>();
const counts = new Map<string, number>();
const logs = new Map<string, CompletedJailMission[]>();
const portraits = new Map<string, Portrait>();
export const jailPortraitChoices: Portrait[] = ['mugshot-raccoon', 'mugshot-sloth', 'mugshot-cat', 'mugshot-rabbit'];
const academyPortraits = new Map<string, Portrait>();
export const academyPortraitChoices: Portrait[] = ['academy-raccoon', 'academy-sloth', 'academy-cat', 'academy-rabbit'];
let completedEvents: CaseEvent[] = [];
export function useJailEvents(){return useSyncExternalStore(subscribe,()=>completedEvents,()=>completedEvents)}
const listeners = new Set<() => void>();
let snapshot: ActiveJailMission[] = [];
let revision = 0;
function subscribe(listener: () => void) { listeners.add(listener); return () => listeners.delete(listener); }
function notify() { snapshot = [...active.values()]; revision += 1; listeners.forEach((listener) => listener()); }
export function seedJailMissionCount(caseId: string, count: number) { if (!counts.has(caseId)) counts.set(caseId, count); }
export function getJailCaseStage(caseId: string, current: string) {
  const count = counts.get(caseId);
  if (count === undefined) return current;
  return count >= 7 ? 'Closed' : count >= 5 ? 'Contained' : current;
}
export function ensureJailPortrait(caseId: string, fallback: Portrait) {
  if (!portraits.has(caseId)) portraits.set(caseId, jailPortraitChoices[Math.floor(Math.random() * jailPortraitChoices.length)] ?? fallback);
}
export function getJailPortrait(caseId: string, fallback: Portrait) { return portraits.get(caseId) ?? fallback; }
export function chooseJailPortrait(caseId: string, portrait: Portrait) { portraits.set(caseId, portrait); notify(); }
export function ensureAcademyPortrait(memberId: string, fallback: Portrait) {
  if (!academyPortraits.has(memberId)&&memberId.startsWith('custom-'))academyPortraits.set(memberId,fallback);
  if (!academyPortraits.has(memberId)) academyPortraits.set(memberId, academyPortraitChoices[Math.floor(Math.random() * academyPortraitChoices.length)] ?? fallback);
}
export function getAcademyPortrait(memberId: string, fallback: Portrait) { return academyPortraits.get(memberId) ?? fallback; }
export function chooseAcademyPortrait(memberId: string, portrait: Portrait) { academyPortraits.set(memberId, portrait); notify(); }
export function startJailMission(caseId: string, title: string) {
  const id = `${caseId}:${new Date().toDateString()}`;
  if (!active.has(id) && !completed.has(id)) { active.set(id, { id, caseId, title }); notify(); }
}
export function completeJailMission(caseId: string, log: CompletedJailMission) {
  const id = `${caseId}:${new Date().toDateString()}`;
  if (completed.has(id)) return;
  completedEvents = [{ id, memberId: caseId, mission: true, at: new Date().toISOString(), summary: 'Completed · ' + log.title }, ...completedEvents];
  active.delete(id); completed.add(id);
  counts.set(caseId, (counts.get(caseId) ?? 0) + 1);
  logs.set(caseId, [log, ...(logs.get(caseId) ?? [])]);
  notify();
}
export function isJailMissionCompleted(caseId: string) {
  return completed.has(`${caseId}:${new Date().toDateString()}`);
}
export function useActiveJailMissions() {
  return useSyncExternalStore(subscribe, () => snapshot, () => snapshot);
}
export function useJailMissionRevision() {
  return useSyncExternalStore(subscribe, () => revision, () => revision);
}
export function useJailMissionProgress(caseId: string) {
  useSyncExternalStore(subscribe, () => revision, () => revision);
  return { count: counts.get(caseId) ?? 0, logs: logs.get(caseId) ?? [], completedToday: isJailMissionCompleted(caseId) };
}
