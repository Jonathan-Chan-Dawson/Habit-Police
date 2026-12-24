import type { Member, OfficerResponse } from './precinct';

export type Trace = { id: string; kind: 'bad' | 'good'; steps: { label: string; text: string }[] };

const days = (n: number) => n + (n === 1 ? ' day' : ' days');

/** How a report led to each habit, built only from saved facts. */
export function trace(reply: OfficerResponse, members: Member[]): Trace[] {
  return reply.habits.map((habit) => {
    const member = members.find((m) => m.leadId === habit.leadId);
    const ready = reply.leads.some((l) => l.id === habit.leadId) || habit.daysLeft === 0;
    const who = habit.kind === 'bad' ? 'suspect' : 'recruit';
    const next = member
      ? 'Added to ' + member.name + '’s file'
      : ready
        ? 'Enough evidence to meet the ' + who
        : habit.daysLeft === undefined
          ? 'Keep reporting to build the case'
          : days(habit.daysLeft) + ' more to find the ' + who;
    return {
      id: habit.leadId,
      kind: habit.kind,
      steps: [
        { label: 'You said', text: '“' + habit.quote + '”' },
        { label: 'Bean spotted', text: habit.label },
        ...(habit.days === undefined
          ? []
          : [{ label: 'On file', text: 'Seen on ' + days(habit.days) }]),
        { label: 'Next', text: next },
      ],
    };
  });
}
