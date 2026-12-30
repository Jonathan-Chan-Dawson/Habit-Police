export type Portrait =
  | 'later'
  | 'snooze'
  | 'cloud'
  | 'scroll'
  | 'focus'
  | 'books'
  | 'riff'
  | 'strong'
  | 'mugshot-raccoon'
  | 'mugshot-sloth'
  | 'mugshot-cat'
  | 'mugshot-rabbit'
  | 'academy-raccoon'
  | 'academy-sloth'
  | 'academy-cat'
  | 'academy-rabbit';
type Character = {
  lastSeen?: string | null;
  archived?: boolean;
  leadId?: string;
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
  cleanDays?: number;
  checkInLabel?: string;
};
export type Rank = 'Recruit' | 'Private' | 'Corporal' | 'Sergeant';
export type Recruit = Character & { kind: 'academy' } & (
    | { source: 'demo'; level: number; xp: number; ability: string }
    | { source: 'server'; rank: Rank; streak: number; practiceDays?: number; lastPractice?: string }
  );
export type Member = Suspect | Recruit;
export type MissionResult = 'worked' | 'partly' | 'didnt';
export type Plan = {
  id?: string;
  revision: number;
  objective: string;
  name: string;
  purpose: 'Personal' | 'Countermeasure' | 'Training';
  effort: 'Easy' | 'Standard' | 'Stretch';
  minutes: number;
  steps: string[];
  people: DraftReference[];
  resource: string;
  when: string;
  zone: string;
  daily?: boolean;
  recovery?: string;
};
export type LocalAttempt = {
  plan: Plan;
  pausedAt?: string;
  endedAt?: string;
  cancelled?: boolean;
  note?: string;
  difficulty?: number;
};
export type ApprovedPlan = Omit<
  Plan,
  'id' | 'revision' | 'daily' | 'recovery' | 'people' | 'objective' | 'minutes'
> & { people: string[] };
export type Mission = {
  finishedOn?: string;
  plan?: ApprovedPlan;
  cancelled?: boolean;
  pausedAt?: string;
  local?: LocalAttempt;
  id: string;
  memberId: string;
  title: string;
  active: boolean;
  minutes: number;
  startedAt?: string;
  result?: MissionResult;
};
export type Lead = {
  tracking?: boolean;
  id: string;
  key: string;
  label: string;
  kind: 'bad' | 'good';
  days: number;
  count: number;
  announcement: string;
  firstSeen: string | null;
  lastSeen: string | null;
};
export type Update = { event: 'contained' | 'closed' | 'jailbreak' | 'rank_up'; member: Member };
// Everything about one server character that the roster does not carry.
export type EvidenceRow = {
  id: string;
  reportId?: string;
  quote: string;
  day: string;
  at?: string;
  zone?: string;
  clue?: string;
};
export type Dossier = {
  triggers: string[];
  evidence: EvidenceRow[];
  missions: Mission[];
};
// A local calendar date is separate from the immutable audit timestamp.
export function recordDay(day?: string, at?: string) {
  return day ? new Date(day+'T12:00:00') : new Date(at ?? '');
}
export function reportLabel(r: Report){
  // Practice shares the report ledger. Match both server fields so a typed prefix alone stays a note.
  const practice = !r.flagged && r.text.startsWith('Academy practice: ') &&
    r.reply === 'Practice logged. Badge polished.';
  const date = recordDay(r.day, r.createdAt).toLocaleDateString();
  const time = new Date(r.createdAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  return (practice ? 'Practice log · ' : '') + date + ' · ' + time;
}
export type CaseEvent = {
  day?: string;
  stage?: Suspect['stage'];
  missionId?: string;
  reportId?: string;
  at?: string;
  mission?: boolean;
  id: string;
  memberId: string;
  summary: string;
};
export type Mood = 0 | 1 | 2 | 3 | 4 | 5;
export type Intent = 'Listen' | 'General' | 'Mission' | 'Advice' | 'Investigate';
// Display only. Never mix historical context into a new report.
export type DraftReference = {
  kind: 'suspect' | 'recruit' | 'mission' | 'report' | 'memory';
  id: string;
  title: string;
  preview: string;
};
// IDs are scoped to a source. Reopening a profile must keep selection order.
export const referenceKey = ({ kind, id }: DraftReference) => kind + ':' + id;
export function addReference(items: DraftReference[], item: DraftReference) {
  return items.some((r) => referenceKey(r) === referenceKey(item)) ? items : [...items, item];
}

export type ReportInput = { text: string; mood: Mood | null; timezone: string };

// A question for Bean. Unlike a report it is never saved or counted.
export type AskInput = {
  intent: Extract<Intent, 'Advice' | 'Mission' | 'Investigate'>;
  text: string;
  mood?: Mood;
  timezone: string;
  reference?: { kind: Exclude<DraftReference['kind'], 'memory'>; id: string };
  followUpTo?: { text: string; question: string };
};
export type MissionOffer = { memberId: string; memberName: string; title: string; minutes: number };
export type Answer = {
  reply: string;
  flagged: boolean;
  followUp?: string;
  mission?: MissionOffer;
};
export type Report = {
  evidenceLeads?: string[];
  counted?: boolean;
  visitor?: boolean;
  day?: string;
  id: string;
  text: string;
  mood: Mood | null;
  createdAt: string;
  reply: string;
  flagged: boolean;
};
export type Snapshot = {
  history: CaseEvent[];
  members: Member[];
  missions: Mission[];
  leads: Lead[];
  reports: Report[];
  detective: string;
};
export type OfficerResponse = {
  offers?: { kind: 'good' | 'bad'; habit: string; quote: string }[];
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
    days?: number;
    daysLeft?: number;
  }[];
  leads: Lead[];
  updates: Update[];
  missionsDone: Mission[];
  // False for a question or a mention of an earlier report, which leaves every case alone.
  counted?: boolean;
  followUp?: string;
};
// A part that could not be refreshed is left out, and the app keeps what it had.
export type Refresh = {
  members?: Member[];
  missions?: Mission[];
  history?: CaseEvent[];
  leads?: Lead[];
};
export type Receipt = Refresh & {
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
// What the user can do with a case. The guided demo uses the same contract. All are safe to repeat.
export type MissionControl = 'skip' | 'pause' | 'resume' | 'cancel';
export type ManualCharacter = {
  kind: 'suspect' | 'recruit';
  habit: string;
  name: string;
  portrait_key: Portrait;
  check_in_label?: string | null;
};
export interface CaseActions {
  confirmPattern?(id: string): Promise<Lead>;
  practice?(id: string, previous: Report[], incident?: boolean): Promise<Receipt>;
  archiveCharacter?(id: string, archived: boolean): Promise<Member>;
  createCharacter?(body: ManualCharacter): Promise<Member>;
  suggestCharacter?(
    body: Pick<ManualCharacter, 'kind' | 'habit'>,
  ): Promise<{ name: string; portrait_key: Portrait; check_in_label?: string | null }>;
  approve?(plan: Plan, start: boolean, key: string): Promise<Mission>;
  control?(id: string, action: MissionControl): Promise<{ mission: Mission; history?: CaseEvent[] }>;
  dossier(memberId: string): Promise<Dossier>;
  promote(leadId: string): Promise<Refresh & { member: Member; assigned?: Mission[] }>;
  dismiss(leadId: string): Promise<Refresh>;
  start(missionId: string): Promise<Mission>;
  // Saves a mission Bean suggested. The guided demo never suggests one.
  accept?(offer: MissionOffer): Promise<Refresh & { mission: Mission }>;
  finish(
    missionId: string,
    result: MissionResult,
  ): Promise<Refresh & { next?: Mission; updates: Update[] }>;
}
export type BeanTurn = { draftSteps?: string[]; acceptedId?: string; mode?: Intent; note: string; answer: Guidance };
export type BeanQuestion = {
  text: string;
  mode: Intent;
  answers: string[];
  style?: string;
  context?: string[];
  history?: { note: string; reply: string; question?: string }[];
};
export type Guidance = {
  safety_flag?: boolean;
  discovery?: (ManualCharacter & { quote: string; frequency: string }) | null;
  findings?: { label: string; quote: string }[];
  steps?: string[];
  question?: string;
  choices?: string[];
  reply: string;
  goal: string;
  minutes: number;
};
// `onDevice` messages were answered by the app itself and are never sent to the AI.
export type ChatMessage = { role: 'user' | 'bean'; text: string; onDevice?: boolean };
export type ChatRequest = { messages: Pick<ChatMessage, 'role' | 'text'>[]; case_file: string[] };
export interface PrecinctService {
  planner?: (body?: object) => Promise<unknown>;
  // Open conversation about the game or anything else. Saves nothing.
  chat?: (request: ChatRequest, signal: AbortSignal) => Promise<{ reply: string }>;
  guide?: (question: BeanQuestion, signal: AbortSignal) => Promise<Guidance>;
  cases?: CaseActions;
  mode: 'demo' | 'local' | 'shared' | 'test';
  load(): Promise<Snapshot>;
  submit(input: ReportInput, previous: Report[]): Promise<Receipt>;
  ask?(input: AskInput): Promise<Answer>;
  // Counts a message that Bean wrongly read as a question. Safe to repeat.
  count?(reportId: string, previous: Report[]): Promise<Receipt>;
  reconcile?(pending: PendingWrite): Promise<Receipt | null>;
}
