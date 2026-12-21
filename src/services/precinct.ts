export type Portrait = 'later' | 'snooze' | 'cloud' | 'scroll' | 'focus' | 'books' | 'riff' | 'strong';
type Character = {
  id: string;
  portrait: Portrait;
  name: string;
  habit: string;
  quote: string;
  tip: string;
};
export type Suspect = Character & { kind: 'jail'; stage: 'Investigating' | 'Contained' };
export type Recruit = Character & { kind: 'academy'; level: number; xp: number; ability: string };
export type Member = Suspect | Recruit;
export type Mission = { id: string; title: string; active: boolean };
export type Report = { id: string; text: string; createdAt: string };
export type CaseEvent = { id: string; suspectId: string; summary: string };
export type Snapshot = {
  history: CaseEvent[];
  members: Member[];
  missions: Mission[];
  reports: Report[];
  detective: string;
};

// Proposed frontend boundary. Map team DTOs here, keeping credentials and AI off the client.
export interface PrecinctService {
  load(): Promise<Snapshot>;
  log(text: string): Promise<Report>;
}
