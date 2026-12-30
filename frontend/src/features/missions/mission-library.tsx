import { useState } from 'react';
import { View } from '@/components/themed';
import { Icon } from '@/components/art/symbols';
import { Button, Label, center, row } from '@/components/ui';
import { colors, palette } from '@/constants/precinct';
import { available, linked, memberRef, missionDue, planFor, shiftGroup } from '@/services/attempt';
import type { Member, Plan, Suspect } from '@/services/precinct';
import { useSession } from '../session';
import { MissionCard } from './mission-card';
import { MissionOutcome } from './mission-outcome';
import { Recovery } from './recovery';
import { Action } from './mission-editor';
import { TimerLink } from './mission-timer';

export function MissionLibrary({
  member,
  suggestion,
  sampleHistory,
}: {
  sampleHistory?: React.ReactNode;
  member?: Member;
  suggestion?: Plan;
}) {
  const { shift, missions, editPlan, roster, featured, connected } =
    useSession();
  const escaped = roster.find(
    (m): m is Suspect =>
      m.kind === 'jail' && m.stage === 'Jailbreak' && (!member || m.id === member.id),
  );
  const [history, toggle] = useState(false);
  const past = !!member && history;
  const timer = !member && featured?.startedAt ? featured : undefined;
  const list = missions.filter((m) => !m.id.startsWith('focus:') && (!member || linked(m, member.id)));
  const upcoming = member ? [] : list.filter(m => m.active && shiftGroup(m, shift.today) === 'upcoming')
    .sort((a, b) => missionDue(a) - missionDue(b));
  const open = list
    .filter((m) => m.active && !upcoming.includes(m))
    .sort(
      (a, b) =>
        Number(b === featured) - Number(a === featured) ||
        Number(!!b.startedAt && !b.pausedAt && !b.local?.pausedAt) -
          Number(!!a.startedAt && !a.pausedAt && !a.local?.pausedAt) ||
        Number(!!b.startedAt) - Number(!!a.startedAt) ||
        Number(available(b)) - Number(available(a)) ||
        Number(b.memberId === escaped?.id && !b.local) -
          Number(a.memberId === escaped?.id && !a.local),
    );
  const [duplicates, showDuplicates] = useState(false);
  const seen = new Set<string>();
  const unique = open.filter((m) => {
    const key = JSON.stringify([
      m.title.trim().toLowerCase(),
      m.memberId,
      m.minutes,
      m.plan?.when ?? m.local?.plan.when,
    ]);
    if (!m.startedAt && seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const shown = past ? list.filter((m) => !m.active) : duplicates ? open : unique;
  // The recovery link lands on the case tab. Keep the real assignment above
  // practice options so it is immediately actionable even on small screens.
  const priority =
    member && escaped && !past
      ? open.find((m) => !m.local && m.memberId === escaped.id)
      : undefined;
  const people = member ? [memberRef(member)] : [];
  const showRecovery =
    escaped &&
    !past &&
    !timer &&
    !list.some((m) => m.active && m.local?.plan.recovery && m.memberId === escaped.id);
  const recoveryMission =
    showRecovery && !member && connected
      ? unique.find((m) => available(m) && !m.local && m.memberId === escaped.id)
      : undefined;
  const remaining = shown.filter((m) => m !== priority && m !== recoveryMission && m !== timer);
  return (
    <View style={{ gap: 10 }}>
      {member && <MissionOutcome memberId={member.id} />}
      {priority && <MissionCard key={priority.id} mission={priority} showMember={false} />}
      {timer && <TimerLink mission={timer} />}
      {member && (
        <View style={[row, { gap: 6 }]}>
          {['Open', 'History'].map((label, i) => (
            <Button
              key={label}
              accessibilityState={{ selected: past === !!i }}
              onPress={() => toggle(!!i)}
              style={[center, { flex: 1, borderBottomWidth: 2, borderColor: past === !!i ? colors.blue : colors.line }]}
            >
              <Label size={14} weight="heavy" color={past === !!i ? colors.blue : colors.muted}>
                {label}{!i ? ' · ' + unique.length : ''}
              </Label>
            </Button>
          ))}
          <Button accessibilityLabel="+ Create a mission" onPress={() => editPlan(planFor('', people))}
            style={[row, center, { backgroundColor: colors.blue, borderRadius: 13, gap: 4, paddingHorizontal: 12 }]}>
            <Icon name="plus" color={colors.ink} size={17} />
            <Label weight="heavy" color={colors.ink} size={14}>New</Label>
          </Button>
        </View>
      )}
      {!member && !timer && !open.length && !showRecovery && !upcoming.length && (
        <Label color={colors.muted} size={15}>
          Missions are optional challenges, like writing one sentence in five minutes. Your daily checklist is in Today.
        </Label>
      )}
      {showRecovery && escaped && (
        <Recovery suspect={escaped} compact={!!member} dispatchMission={recoveryMission} />
      )}

      {member &&
        !escaped &&
        !(member?.kind === 'jail' && member.stage === 'Closed') &&
        !past &&
        !open.length && (
          <View
            style={{ gap: 8, padding: 14, borderRadius: 16, backgroundColor: palette.hq.panel }}
          >
            <Label color={colors.gold} weight="heavy" size={13}>
              RECOMMENDED
            </Label>
            <Label weight="bold" size={18}>
              {suggestion?.objective ?? 'Pick one small step for ' + member.habit}
            </Label>
            <Action
              title="Review plan"
              onPress={() =>
                editPlan(
                  suggestion ?? {
                    ...planFor('Try one small step toward ' + member.habit, people),
                    minutes: 2,
                  },
                )
              }
            />
          </View>
        )}
      {past && !sampleHistory && !shown.length && (
        <Label color={colors.muted}>No attempts filed yet.</Label>
      )}
      {remaining.map((m) => (
        <MissionCard key={m.id} mission={m} showMember={!member} />
      ))}

      {past && sampleHistory}
      {!past && unique.length < open.length && (
        <Action
          title={
            duplicates
              ? 'Hide similar missions'
              : 'Show similar missions · ' + (open.length - unique.length)
          }
          onPress={() => showDuplicates(!duplicates)}
        />
      )}
      {!!upcoming.length && (
        <>
          <Label color={colors.muted} weight="bold" size={14}>Scheduled</Label>
          {upcoming.map(m => <MissionCard key={m.id} mission={m} />)}
        </>
      )}
      {!member && <Action title="Create mission" icon="plus" primary onPress={() => editPlan(planFor('', []))} />}
    </View>
  );
}
