import type { Mission, Plan, MissionResult } from './precinct';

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
export function scheduleTime(value: string) {
  if (!/^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(value)) return NaN;
  const d = new Date(value.replace(' ', 'T'));
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return Number.isFinite(d.getTime()) &&
    local.toISOString().slice(0, 16) === value.replace(' ', 'T')
    ? d.getTime()
    : NaN;
}
export function available(m: Mission, now = Date.now()) {
  const when = m.plan?.when ?? m.local?.plan.when;
  // A manual early start takes precedence over the planned time, including while paused.
  return m.active && (!!m.startedAt || !when || scheduleTime(when) <= now);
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
