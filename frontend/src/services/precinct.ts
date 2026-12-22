export type Portrait = 'later' | 'snooze' | 'cloud' | 'scroll' | 'focus' | 'books' | 'riff' | 'strong' | 'mugshot-raccoon' | 'mugshot-sloth' | 'mugshot-cat' | 'mugshot-rabbit' | 'academy-raccoon' | 'academy-sloth' | 'academy-cat' | 'academy-rabbit';
type Character = {
  id: string;
  portrait: Portrait;
  name: string;
  habit: string;
  quote: string;
  tip: string;
};
export type Suspect = Character & {
  kind: 'jail';
  stage: 'Investigating' | 'Contained' | 'Closed' | 'Jailbreak';
};
export type Rank = 'Recruit' | 'Private' | 'Corporal' | 'Sergeant';
export type Recruit = Character & { kind: 'academy' } & (
    | { source: 'demo'; level: number; xp: number; ability: string }
    | { source: 'server'; rank: Rank; streak: number }
  );
export type Member = Suspect | Recruit;
export type Mission = { id: string; title: string; active: boolean };
export type CaseEvent = { id: string; memberId: string; summary: string };
export type Mood = 0 | 1 | 2 | 3 | 4 | 5;
export type ReportInput = { text: string; mood: Mood; timezone: string };
export type Report = {
  visitor?: boolean;
  id: string;
  text: string;
  mood: Mood;
  createdAt: string;
  reply: string;
  flagged: boolean;
};
export type Snapshot = {
  history: CaseEvent[];
  members: Member[];
  missions: Mission[];
  reports: Report[];
  detective: string;
};
export type OfficerResponse = {
  id: string;
  reply: string;
  type: 'reply_only' | 'evidence_added' | 'mission_update';
  flagged: boolean;
  habits: {
    leadId: string;
    key: string;
    kind: 'bad' | 'good';
    label: string;
    quote: string;
    confidence: number;
  }[];
  leads: {
    id: string;
    key: string;
    label: string;
    kind: 'bad' | 'good';
    days: number;
    count: number;
    announcement: string;
    firstSeen: string;
    lastSeen: string;
  }[];
  updates: { event: 'contained' | 'closed' | 'jailbreak' | 'rank_up'; member: Member }[];
};
export type Receipt = {
  members?: Member[];
  missions?: Mission[];
  history?: CaseEvent[];
  response: OfficerResponse;
  reports: Report[];
};
// `key` is sent as Idempotency-Key, so the same write can be resent without saving it twice.
export type PendingWrite = {
  input: ReportInput;
  key?: string;
  knownIds: string[];
  response?: OfficerResponse;
};
export interface PrecinctService {
  mode: 'demo' | 'local' | 'shared' | 'test';
  load(): Promise<Snapshot>;
  submit(input: ReportInput, previous: Report[]): Promise<Receipt>;
  reconcile?(pending: PendingWrite): Promise<Receipt | null>;
}
