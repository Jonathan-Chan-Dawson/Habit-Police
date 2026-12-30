import type { CaseEvent, Member, MissionResult, OfficerResponse, Update } from '../../services/precinct';

export type CaseNotice = {
  event: 'jailbreak' | 'closed';
  member: Member;
};

type Snapshot = {
  roster: Member[];
  reply?: OfficerResponse;
  outcome?: { id: string; memberId: string; result: MissionResult; updates: Update[] };
  transitions: CaseEvent[];
};

// Stay on the habit for a single practice promotion. Mixed reports still need their receipt.
export function practiceRank(reply: OfficerResponse, id: string) {
  if (reply.flagged || reply.counted === false || reply.updates.length !== 1) return;
  const { event, member } = reply.updates[0];
  if (event === 'rank_up' && member.id === id && member.kind === 'academy' && member.source === 'server') {
    return member.rank;
  }
}

// One feature per receipt. Other updates stay readable in the original receipt.
export function caseNotice(previous: Snapshot, current: Snapshot, connected: boolean): CaseNotice | undefined {
  const { reply, outcome, roster, transitions } = current;
  if (connected) {
    const updates = reply && reply.id !== previous.reply?.id && !reply.flagged && reply.counted !== false
      ? reply.updates : outcome && previous.outcome?.id !== outcome.id ? outcome.updates : [];
    const update = updates.find(u => u.event === 'jailbreak') ?? updates.find(u => u.event === 'closed');
    if (!update) return;
    const { event, member } = update;
    if (member.kind === 'jail' && (event === 'jailbreak' || event === 'closed')) return { event, member };
    return;
  }
  const latest = transitions[0];
  if (latest?.stage === 'Jailbreak' && transitions.length > previous.transitions.length) {
    const member = roster.find(m => m.id === latest.memberId);
    if (member?.kind === 'jail' && member.stage === 'Jailbreak') return { event: 'jailbreak', member };
  }
  if (outcome && outcome.id !== previous.outcome?.id) {
    const member = roster.find(m => m.id === outcome.memberId);
    const before = previous.roster.find(m => m.id === outcome.memberId);
    if (outcome.result === 'worked' && member?.kind === 'jail' && member.stage === 'Closed' &&
      before?.kind === 'jail' && before.stage !== 'Closed') return { event: 'closed', member };
  }
}
