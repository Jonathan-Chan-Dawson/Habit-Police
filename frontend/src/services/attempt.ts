import type { DraftReference, Member, Mission, Plan, MissionResult } from './precinct';

export function memberRef(member: Member): DraftReference {
  return {
    kind: member.kind === 'jail' ? 'suspect' : 'recruit',
    id: member.id,
    title: member.name,
    preview: member.habit,
  };
}

export function planFor(objective = '', people: Plan['people'] = [], steps: string[] = []): Plan {
  return {
    objective,
    name: '',
    steps,
    people,
    minutes: 0,
    effort: 'Standard',
    revision: 0,
    resource: '',
    when: '',
    purpose:
      people[0]?.kind === 'suspect' ? 'Countermeasure' : people.length ? 'Training' : 'Personal',
    zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  };
}
// A plan stores a wall time and an IANA zone. Keep that pair stable when travelling.
let formatter: Intl.DateTimeFormat | undefined;
// Use the same draft for Dispatch replays and mission duplicates. Never copy attempt state.
export function replayPlan(m: Mission, roster: Member[], steps: string[] = []): Plan {
  const people = roster
    .filter((person) => linked(m, person.id))
    .sort((a, b) => Number(b.id === m.memberId) - Number(a.id === m.memberId))
    .map(memberRef);
  return {
    ...planFor(m.title, people, steps),
    minutes: m.minutes,
    ...m.plan,
    ...m.local?.plan,
    people,
    id: undefined,
    daily: false,
    revision: 0,
    when: '',
    zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  };
}

// Plans store a wall-clock value with a separate zone. Keep the displayed hour as entered.
export function plannedTime(when: string) {
  const d = new Date(when.replace(' ', 'T') + 'Z');
  if (!Number.isFinite(d.getTime())) return when;
  return d.toLocaleString(undefined, {
    timeZone: 'UTC',
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: d.getUTCFullYear() === new Date().getFullYear() ? undefined : 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function wallTime(at: number, zone?: string) {
  if (!formatter || formatter.resolvedOptions().timeZone !== zone) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    });
  }
  const parts = Object.fromEntries(formatter.formatToParts(at).map((p) => [p.type, p.value]));
  return parts.year + '-' + parts.month + '-' + parts.day + ' ' + parts.hour + ':' + parts.minute;
}

export function scheduleTime(value: string, zone?: string) {
  if (!/^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(value)) return NaN;
  const wall = Date.parse(value.replace(' ', 'T') + 'Z');
  if (!Number.isFinite(wall)) return NaN;
  try {
    // Try both sides of a DST change. Pick the first repeated minute and reject gaps.
    for (const probe of [wall - 86400000, wall + 86400000]) {
      const local = Date.parse(wallTime(probe, zone).replace(' ', 'T') + 'Z');
      const instant = wall + (probe - local);
      if (wallTime(instant, zone) === value) return instant;
    }
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
  }
  return NaN;
}

// Avoid parsing a saved schedule again on every timer tick or keystroke.
const dueTimes = new WeakMap<Mission, number>();
export function missionDue(m: Mission) {
  const plan = m.plan ?? m.local?.plan;
  if (!plan?.when || m.startedAt) return 0;
  const cached = dueTimes.get(m);
  if (cached !== undefined) return cached;
  const due = scheduleTime(plan.when, plan.zone);
  dueTimes.set(m, due);
  return due;
}

export function available(m: Mission, now = Date.now()) {
  return m.active && missionDue(m) <= now;
}
export function linked(m: Mission, id: string) {
  if (m.plan) return m.plan.people.includes(id);
  return m.local ? m.local.plan.people.some((p) => p.id === id) : m.memberId === id;
}
export function savePlan(plan: Plan, id: string, start: boolean, at: string): Mission {
  const snapshot = {
    ...plan,
    id,
    revision: plan.revision + 1,
    steps: plan.steps.map((s) => s.trim()).filter(Boolean),
  };
  return {
    id,
    memberId: plan.people[0]?.id ?? '',
    title: plan.objective.trim(),
    active: true,
    minutes: plan.minutes,
    startedAt: start ? at : undefined,
    local: { plan: snapshot },
  };
}
export type Change =
  | { action: 'start'; early?: boolean }
  | { action: 'pause' | 'resume' | 'cancel' }
  | { action: 'finish'; result?: MissionResult; note?: string; difficulty?: number };
// Never mutate a completed snapshot. Paused time shifts the running clock,
// so backgrounding the app never relies on a count of interval callbacks.
export function changeAttempt(m: Mission, change: Change, at: string): Mission {
  const local = m.local;
  if (!local || !m.active) return m;
  if (change.action === 'cancel')
    return { ...m, active: false, local: { ...local, cancelled: true, endedAt: at } };
  if (!m.startedAt)
    return change.action === 'start' && (change.early || available(m, Date.parse(at)))
      ? { ...m, startedAt: at }
      : m;
  if (change.action === 'pause' && !local.pausedAt)
    return { ...m, local: { ...local, pausedAt: at } };
  if (change.action === 'resume' && local.pausedAt)
    return {
      ...m,
      startedAt: new Date(
        Date.parse(m.startedAt) + Math.max(0, Date.parse(at) - Date.parse(local.pausedAt)),
      ).toISOString(),
      local: { ...local, pausedAt: undefined },
    };
  if (change.action === 'finish')
    return {
      ...m,
      active: false,
      result: change.result,
      local: { ...local, endedAt: at, note: change.note, difficulty: change.difficulty },
    };
  return m;
}

export function tally(missions: Mission[]) {
  const done = [...new Map(missions.map((m) => [m.id, m])).values()].filter(
    (m) => !m.active && !m.cancelled && !m.local?.cancelled,
  );
  const worked = done.filter((m) => m.result === 'worked').length;
  const partly = done.filter((m) => m.result === 'partly').length;
  const missed = done.filter((m) => m.result === 'didnt').length;
  const rated = worked + partly + missed;
  return { done, rated, worked, partly, missed, unrated: done.length - rated };
}

export function operationName(goal: string) {
  if (/phone|scroll|screen|notification/i.test(goal)) return 'Operation Radio Silence';
  if (/read|book|page/i.test(goal)) return 'Operation Page Turner';
  if (/study|exam|essay|math/i.test(goal)) return 'Operation Deep Focus';
  if (/sleep|bed|alarm/i.test(goal)) return 'Operation Night Watch';
  if (/walk|run|exercise/i.test(goal)) return 'Operation Foot Patrol';
  if (/desk|clean|organize/i.test(goal)) return 'Operation Clean Sweep';
  if (/breath|relax|calm|joy/i.test(goal)) return 'Operation Reset';
  if (/lesson|class|notes/i.test(goal)) return 'Operation Field Notes';
  if (/continue|resume/i.test(goal)) return 'Operation Second Wind';
  if (/sentence|draft|writ/i.test(goal)) return 'Operation First Draft';
  if (/step|assignment/i.test(goal)) return 'Operation Small Wins';
  const subject = goal.match(/[\p{L}]{4,}/gu)?.at(-1);
  return subject
    ? 'Operation ' + subject.charAt(0).toUpperCase() + subject.slice(1, 17)
    : 'Operation First Step';
}

// Only propose a schedule for an explicit request. The user reviews the local time before saving.
export function tomorrowMorning(text: string, now = new Date()) {
  if (!/\btomorrow morning\b/i.test(text) || /\b(not|don't|instead of|avoid)\b/i.test(text))
    return '';
  const d = new Date(now);
  d.setDate(d.getDate() + 1);
  d.setHours(9, 0, 0, 0);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16)
    .replace('T', ' ');
}

export function localDay(date: Date) {
  return [date.getFullYear(), String(date.getMonth()+1).padStart(2,'0'), String(date.getDate()).padStart(2,'0')].join('-');
}

// Group by the viewer's day after resolving the plan's saved wall time and zone.
export function shiftGroup(m: Mission, date: Date) {
  if (!m.active) {
    if (m.cancelled || m.local?.cancelled) return 'history';
    const day = m.finishedOn ?? (m.local?.endedAt && localDay(new Date(m.local.endedAt)));
    return day === localDay(date) ? 'done' : 'history';
  }
  const tomorrow = new Date(date);
  tomorrow.setHours(24,0,0,0);
  return missionDue(m) < tomorrow.getTime() ? 'today' : 'upcoming';
}
