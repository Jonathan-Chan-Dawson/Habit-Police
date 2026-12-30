import { z } from 'zod';
import type {
  Answer,
  CaseEvent,
  Dossier,
  Lead,
  Member,
  Mission,
  OfficerResponse,
  Portrait,
  Rank,
  Report,
  Suspect,
} from './precinct';

// Only this boundary knows the server's field names. Unrecognized extra fields are safe to ignore.
export const chatSchema = z.object({ reply: z.string().trim().min(1) });
export const guidanceSchema = z.object({
  discovery: z
    .object({
      kind: z.enum(['suspect', 'recruit']),
      habit: z.string().trim().min(1).max(40),
      name: z.string().trim().min(1).max(30),
      check_in_label: z.string().max(12).nullish().catch(undefined),
      portrait_key: z.enum([
        'later',
        'snooze',
        'cloud',
        'scroll',
        'focus',
        'books',
        'riff',
        'strong',
      ]),
      quote: z.string().min(1).max(160),
      frequency: z.string().min(1).max(100),
    })
    .nullish(),
  findings: z
    .array(z.object({ label: z.string(), quote: z.string().max(160) }))
    .max(3)
    .optional(),
  steps: z.array(z.string().max(180)).max(6).optional(),
  reply: z.string().trim().min(1).max(700),
  question: z.string().max(240).optional(),
  choices: z.array(z.string().max(48)).max(4).optional(),
  safety_flag: z.boolean().optional(),
  goal: z.string().max(400),
  minutes: z.number().int().min(0).max(240),
});
const id = z.uuid();
const day = z.iso.date();
const timestamp = z.iso.datetime({ offset: true });
const count = z.number().int().nonnegative();
const kind = z.enum(['bad', 'good']);
const responseType = z.enum(['reply_only', 'evidence_added', 'mission_update']);
export const inputSchema = z.object({
  text: z
    .string()
    .trim()
    .min(1)
    .max(5000)
    .refine((value) => !value.includes('\0')),
  mood: z
    .union([z.literal(0), z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)])
    .nullable(),
  timezone: z.string().refine((zone) => {
    try {
      new Intl.DateTimeFormat('en', { timeZone: zone });
      return !/^[+-]/.test(zone);
    } catch {
      return false;
    }
  }),
});
export const reportSchema = z.object({
  counts_as_day: z.boolean().optional(),
  id,
  text: z.string(),
  mood: inputSchema.shape.mood,
  response_type: responseType,
  ai_reply: z.string(),
  evidence_leads: z.array(id).optional(),
  report_date: day,
  safety_flag: z.boolean(),
  created_at: timestamp,
});
export const characterSchema = z
  .object({
    id,
    lead_id: id,
    kind: z.enum(['suspect', 'recruit']),
    name: z.string().min(1),
    title: z.string(),
    description: z.string(),
    triggers: z.array(z.string()),
    status: z.enum(['investigating', 'contained', 'closed', 'jailbreak', 'active']),
    rank: z.enum(['recruit', 'private', 'corporal', 'sergeant']).nullable(),
    streak: count,
    practice_days: count.optional(),
    last_seen: day.nullish(),
    last_practice: z.string().nullish(),
    clean_days: count,
    check_in_label: z.string().max(12).nullish().catch(undefined),
    created_at: timestamp,
    archived: z.boolean().optional(),
    portrait_key: z.string().optional(),
  })
  .refine((c) =>
    c.kind === 'recruit' ? c.rank !== null && c.status === 'active' : c.status !== 'active',
  );
export const leadSchema = z.object({
  id,
  habit_key: z.string(),
  label: z.string(),
  kind,
  evidence_count: count,
  distinct_days: count,
  first_seen: day.nullable(),
  last_seen: day.nullable(),
  status: z.enum(['tracking', 'ready', 'promoted', 'dismissed']),
});
const updateSchema = z.object({
  event: z.enum(['contained', 'closed', 'jailbreak', 'rank_up']),
  character: characterSchema,
});
export const missionSchema = z.object({
  id,
  character_id: id.nullable(),
  plan: z
    .object({
      name: z.string(),
      purpose: z.enum(['Personal', 'Training', 'Countermeasure']),
      effort: z.enum(['Easy', 'Standard', 'Stretch']),
      steps: z.array(z.string()),
      people: z.array(id),
      when: z.string(),
      zone: z.string(),
      resource: z.string(),
    })
    .nullish(),
  paused_at: timestamp.nullish(),
  cancelled: z.boolean().optional(),
  text: z.string(),
  status: z.enum(['open', 'done']),
  result: z.enum(['worked', 'partly', 'didnt']).nullable(),
  minutes: z.number().int().min(0).max(240),
  finished_on: day.nullish(),
  started_at: timestamp.nullable(),
  created_at: timestamp,
});
export const missionDoneSchema = missionSchema.extend({
  next_mission: missionSchema.nullable(),
  character_updates: z.array(updateSchema),
});
export const resultSchema = z.object({
  report_id: id,
  reply: z.string().min(1),
  response_type: responseType,
  safety_flag: z.boolean(),
  habits_found: z.array(
    z.object({
      lead_id: id,
      habit_key: z.string(),
      label: z.string(),
      kind,
      quote: z.string(),
      confidence: z.number().min(0).max(1),
      distinct_days: count.nullish(),
      days_left: count.nullish(),
    }),
  ),
  newly_ready_leads: z.array(
    leadSchema.extend({
      status: z.literal('ready'),
      announcement: z.enum(['Suspect found!', 'Recruit found!']),
    }),
  ),
  character_updates: z.array(updateSchema),
  missions_done: z.array(missionSchema).default([]),
  counted: z.boolean().default(true),
  follow_up: z.string().nullish(),
});
export const answerSchema = z.object({
  reply: z.string().min(1),
  safety_flag: z.boolean(),
  follow_up: z.string().nullish(),
  mission: z
    .object({
      character_id: id,
      character_name: z.string(),
      text: z.string(),
      minutes: z.number().int().positive(),
    })
    .nullish(),
});
export const detailSchema = z.object({
  character: characterSchema,
  triggers: z.array(z.string()),
  evidence: z.array(
    z.object({
      id,
      report_id: id.optional(),
      quote: z.string(),
      report_date: day,
      created_at: timestamp.optional(),
      timezone: z.string().optional(),
    }),
  ),
  missions: z.array(missionSchema),
});
export const eventSchema = z.object({
  gameplay_day: day.nullish(),
  id,
  character_id: id,
  character_name: z.string(),
  character_kind: z.enum(['suspect', 'recruit']),
  event: z.enum(['opened', 'contained', 'closed', 'jailbreak', 'rank_up', 'mission_done']),
  report_id: id.nullable(),
  mission_id: id.nullable(),
  result: z.enum(['worked', 'partly', 'didnt']).nullable(),
  created_at: timestamp,
});
export type ApiCharacter = z.infer<typeof characterSchema>;
export type ApiMission = z.infer<typeof missionSchema>;
export type ApiCaseEvent = z.infer<typeof eventSchema>;
export type ApiReport = z.infer<typeof reportSchema>;
export type ApiLead = z.infer<typeof leadSchema>;

const ranks: Record<NonNullable<ApiCharacter['rank']>, Rank> = {
  recruit: 'Recruit',
  private: 'Private',
  corporal: 'Corporal',
  sergeant: 'Sergeant',
};
const stages: Record<Exclude<ApiCharacter['status'], 'active'>, Suspect['stage']> = {
  investigating: 'Investigating',
  contained: 'Contained',
  closed: 'Closed',
  jailbreak: 'Jailbreak',
};

const faces = {
  suspect: ['later', 'snooze', 'cloud', 'scroll'],
  recruit: ['focus', 'books', 'riff', 'strong'],
} satisfies Record<ApiCharacter['kind'], Portrait[]>;

// An unknown illustration key must never hide a real character or replace its server identity.
function portrait(c: ApiCharacter): Portrait {
  const known = faces[c.kind] as string[];
  if (c.portrait_key && known.includes(c.portrait_key)) return c.portrait_key as Portrait;
  const hint = [c.portrait_key, c.title, c.name].join(' ');
  if (c.kind === 'suspect') {
    if (/scroll|phone|screen/i.test(hint)) return 'scroll';
    if (/sleep|snooze/i.test(hint)) return 'snooze';
    if (/cloud|dream/i.test(hint)) return 'cloud';
    return 'later';
  }
  if (/book|read/i.test(hint)) return 'books';
  if (/strong|walk|run|exercise/i.test(hint)) return 'strong';
  if (/music|riff|guitar/i.test(hint)) return 'riff';
  return 'focus';
}
export function mapMember(c: ApiCharacter): Member {
  const common = {
    id: c.id,
    lastSeen: c.last_seen,
    leadId: c.lead_id,
    name: c.name,
    habit: c.title,
    archived: c.archived,
    portrait: portrait(c),
    quote: c.description,
    tip: '',
  };
  if (c.kind === 'recruit' && c.rank)
    return {
      ...common,
      kind: 'academy',
      source: 'server',
      rank: ranks[c.rank],
      streak: c.streak,
      practiceDays: c.practice_days,
      lastPractice: c.last_practice ?? undefined,
    };
  if (c.kind === 'suspect' && c.status !== 'active')
    return { ...common, kind: 'jail', stage: stages[c.status], cleanDays: c.clean_days,
      ...(c.check_in_label && { checkInLabel: c.check_in_label }) };
  throw new Error('Invalid character state');
}
export function mapMission(m: ApiMission): Mission {
  return {
    id: m.id,
    memberId: m.character_id ?? '',
    ...(m.plan && { plan: m.plan }),
    ...(m.paused_at && { pausedAt: m.paused_at }),
    ...(m.cancelled && { cancelled: true }),
    title: m.text,
    active: m.status === 'open',
    minutes: m.minutes,
    ...(m.finished_on && { finishedOn: m.finished_on }),
    ...(m.started_at && { startedAt: m.started_at }),
    ...(m.result && { result: m.result }),
  };
}
export function mapLead(l: ApiLead): Lead {
  return {
    id: l.id,
    key: l.habit_key,
    tracking: l.status === 'tracking',
    label: l.label,
    kind: l.kind,
    days: l.distinct_days,
    count: l.evidence_count,
    announcement: l.kind === 'bad' ? 'Suspect found!' : 'Recruit found!',
    firstSeen: l.first_seen,
    lastSeen: l.last_seen,
  };
}
export const mapUpdate = (u: z.infer<typeof updateSchema>) => ({
  event: u.event,
  member: mapMember(u.character),
});
export function mapDetail(raw: unknown): Dossier & { member: Member } {
  // The server sends the character's own fields next to its evidence and missions.
  const d = detailSchema.parse({ ...(raw as object), character: raw });
  return {
    member: mapMember(d.character),
    triggers: d.triggers,
    evidence: d.evidence
      .map((e) => ({
        id: e.id,
        reportId: e.report_id,
        quote: e.quote,
        day: e.report_date,
        at: e.created_at,
        zone: e.timezone,
      }))
      .reverse(),
    missions: d.missions.map(mapMission).reverse(),
  };
}
const outcomes = { worked: 'it worked', partly: 'partly worked', didnt: 'didn’t work' };
export function mapEvent(e: ApiCaseEvent): CaseEvent {
  const summaries = {
    opened: e.character_kind === 'suspect' ? 'Investigation opened' : 'Joined the Academy',
    contained: 'Case contained',
    closed: 'Case closed',
    jailbreak: 'Jailbreak!',
    rank_up: 'Promoted',
    mission_done: e.result ? 'Mission done, ' + outcomes[e.result] : 'Mission done · Unrated',
  };
  return {
    id: e.id,
    ...(e.event === 'jailbreak' ? { stage: 'Jailbreak' as const } : {}),
    at: e.created_at,
    ...(e.gameplay_day ? {day:e.gameplay_day}:{}),
    missionId: e.mission_id ?? undefined,
    reportId: e.report_id ?? undefined,
    mission: e.event === 'mission_done',
    memberId: e.character_id,
    summary: summaries[e.event],
  };
}
export function mapReport(r: ApiReport): Report {
  return {
    id: r.id,
    text: r.text,
    evidenceLeads: r.evidence_leads,
    counted: r.counts_as_day,
    createdAt: r.created_at,
    day: r.report_date,
    mood: r.mood,
    reply: r.ai_reply,
    flagged: r.safety_flag,
  };
}
export function mapResult(raw: unknown): OfficerResponse {
  const r = resultSchema.parse(raw);
  return {
    id: r.report_id,
    reply: r.reply,
    type: r.response_type,
    flagged: r.safety_flag,
    habits: r.habits_found.map((h) => ({
      leadId: h.lead_id,
      key: h.habit_key,
      kind: h.kind,
      label: h.label,
      quote: h.quote,
      confidence: h.confidence,
      days: h.distinct_days ?? undefined,
      daysLeft: h.days_left ?? undefined,
    })),
    leads: r.newly_ready_leads.map(mapLead),
    updates: r.character_updates.map(mapUpdate),
    missionsDone: r.missions_done.map(mapMission),
    counted: r.counted,
    followUp: r.follow_up ?? undefined,
  };
}
export function mapAnswer(raw: unknown): Answer {
  const { reply, safety_flag, follow_up, mission } = answerSchema.parse(raw);
  return {
    reply,
    flagged: safety_flag,
    followUp: follow_up ?? undefined,
    mission: mission
      ? {
          memberId: mission.character_id,
          memberName: mission.character_name,
          title: mission.text,
          minutes: mission.minutes,
        }
      : undefined,
  };
}
