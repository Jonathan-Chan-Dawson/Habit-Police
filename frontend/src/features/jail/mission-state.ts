import { useSyncExternalStore } from 'react';
import type { CaseEvent, Member, Portrait } from '@/services/precinct';

export type CompletedJailMission = { title: string; date: string; note: string; difficulty: number; better: string };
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
let revision = 0;
function subscribe(listener: () => void) { listeners.add(listener); return () => listeners.delete(listener); }
function notify() { revision += 1; listeners.forEach((listener) => listener()); }
export function seedJailMissionCount(caseId: string, count: number) { if (!counts.has(caseId)) counts.set(caseId, count); }
export function getJailCaseStage(caseId: string, current: string) {
  if (current === 'Jailbreak') return current;
  const count = counts.get(caseId);
  if (count === undefined) return current;
  return count >= 7 ? 'Closed' : count >= 3 ? 'Contained' : current;
}
export function ensureJailPortrait(caseId: string, fallback: Portrait) {
  if (!portraits.has(caseId)) portraits.set(caseId,getJailPortrait(caseId,fallback));
}
export function getJailPortrait(caseId: string, fallback: Portrait) { return portraits.get(caseId) ?? jailPortraitChoices[['later','snooze','cloud'].indexOf(caseId)] ?? fallback; }
export function chooseJailPortrait(caseId: string, portrait: Portrait) { portraits.set(caseId, portrait); notify(); }
export function ensureAcademyPortrait(memberId: string, fallback: Portrait) {
  if(!academyPortraits.has(memberId)) academyPortraits.set(memberId,getAcademyPortrait(memberId,fallback));
}
export function getAcademyPortrait(memberId: string, fallback: Portrait) { return academyPortraits.get(memberId) ?? academyPortraitChoices[['books','strong','riff','focus'].indexOf(memberId)] ?? fallback; }
export function chooseAcademyPortrait(memberId: string, portrait: Portrait) { academyPortraits.set(memberId, portrait); notify(); }
export function completeJailMission(caseId: string, missionId:string, log: CompletedJailMission) {
  const id = `${caseId}:${new Date().toDateString()}`;
  if (completed.has(id)) return;
  completedEvents = [{ id, missionId, memberId: caseId, mission: true, at: new Date().toISOString(), summary: 'Completed · ' + log.title }, ...completedEvents];
 completed.add(id);
  if (log.better === 'worked') counts.set(caseId, (counts.get(caseId) ?? 0) + 1);
  logs.set(caseId, [log, ...(logs.get(caseId) ?? [])]);
  notify();
}
export function isJailMissionCompleted(caseId: string) {
  return completed.has(`${caseId}:${new Date().toDateString()}`);
}
export function useJailMissionRevision() {
  return useSyncExternalStore(subscribe, () => revision, () => revision);
}

// Read the selected portrait itself so mounted rosters and HQ update after a change.
export function useMemberPortrait(member: Member | undefined, connected: boolean) {
  function read() {
    if (!member || connected || member.leadId) return member?.portrait;
    return member.kind === 'jail'
      ? getJailPortrait(member.id, member.portrait)
      : getAcademyPortrait(member.id, member.portrait);
  }
  return useSyncExternalStore(subscribe, read, read);
}
export function useJailMissionProgress(caseId: string) {
  // Subscribe to the displayed values themselves so a mounted case file
  // updates after a debrief in Dispatch, without reopening the route.
  const readCount = () => counts.get(caseId) ?? 0;
  const readToday = () => isJailMissionCompleted(caseId);
  const count = useSyncExternalStore(subscribe, readCount, readCount);
  const completedToday = useSyncExternalStore(subscribe, readToday, readToday);
  return { count, completedToday };
}
