import { router } from 'expo-router';
import { useState } from 'react';
import { View } from '@/components/themed';
import { Icon } from '@/components/art/symbols';
import { Button, Label, center, row } from '@/components/ui';
import { colors } from '@/constants/precinct';
import { useSession } from '../session';
import { available, memberRef, planFor } from '@/services/attempt';
import { suggestion } from '@/services/guidance';
import type { Mission, Suspect } from '@/services/precinct';
import { CasePortrait } from '../characters/identity';
import { Action } from './mission-editor';
import { resultLabel, verdict } from './mission-outcome';

export function Recovery({
  dispatchMission,
  suspect,
  reportId,
  notification = false,
  compact = false,
}: {
  suspect: Suspect;
  reportId?: string;
  dispatchMission?: Mission;
  notification?: boolean;
  compact?: boolean;
}) {
  const {
    connected,
    caseLog,
    appearance,
    openMission,
    changeCase,
    missions,
    editPlan,
    setPanel,
    setReferences,
    setIntent,
    setThread,
  } = useSession();
  const [notes, showNotes] = useState(false);
  const [confirm, ask] = useState(false);
  const assignment =
    connected && missions.find((m) => available(m) && !m.local && m.memberId === suspect.id);
  const event = caseLog.find((e) => e.memberId === suspect.id && e.stage === 'Jailbreak');
  const previous = missions.find((m) => !m.active && m.result && m.memberId === suspect.id);
  const helpful = missions.find(
    (m) => !m.active && m.result === 'worked' && m.memberId === suspect.id,
  );
  const ref = memberRef(suspect);
  if (suspect.stage !== 'Jailbreak') {
    if (connected || !['Closed', 'Contained'].includes(suspect.stage)) return null;
    if (!confirm && !reportId) return <Action title="Report a return" onPress={() => ask(true)} />;
    return (
      <View style={{ gap: 8 }}>
        <Label weight="bold">Did {suspect.habit.toLowerCase()} happen again today?</Label>
        <Label size={14}>Confirming reopens this case. Your history stays on file.</Label>
        <Action
          title="Confirm recurrence"
          onPress={() => {
            ask(false);
            changeCase(suspect, reportId);
          }}
        />
        <Action
          title="No, leave it"
          onPress={() => (reportId ? setPanel(undefined) : ask(false))}
        />
      </View>
    );
  }
  const response = missions.find(
    (m) =>
      event &&
      m.local?.plan.recovery === event.id &&
      m.memberId === suspect.id &&
      m.result === 'worked',
  );
  const goal = suggestion('', previous, suspect.tip);
  function practice() {
    editPlan({
      ...planFor(goal, [ref]),
      minutes: 2,
      name: 'Recovery · ' + (appearance.names ? suspect.name : suspect.habit),
      recovery: event?.id ?? suspect.id,
    });
  }
  const review = () => {
    if (notification && assignment) return openMission(assignment.id);
    setPanel(undefined);
    router.push({ pathname: '/character', params: { id: suspect.id, tab: 'missions' } });
  };
  return (
    <View
      style={{
        padding: compact ? 3 : 12,
        gap: 8,
        borderRadius: 17,
        backgroundColor: appearance.minimal ? '#20314a' : dispatchMission ? '#432239' : '#342b3b',
        borderWidth: 1,
        borderColor: appearance.minimal ? colors.line : dispatchMission ? '#ad4867' : '#ff99783d',
      }}
    >
      {!compact && !notification && (
        <View style={row}>
          <View style={{ borderRadius: 13, overflow: 'hidden' }}>
            <CasePortrait member={suspect} size={50} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Label weight="heavy" size={12} color={appearance.minimal ? colors.blue : '#ffab92'} style={{ letterSpacing: 1 }}>
              {suspect.cleanDays
                ? 'RECOVERY · ' +
                  suspect.cleanDays +
                  (suspect.cleanDays === 1 ? ' MISSION CREDIT' : ' MISSION CREDITS')
                : appearance.minimal ? 'CASE REOPENED' : 'JAILBREAK'}
            </Label>
            <Label size={17} weight="heavy">
              {appearance.names ? suspect.name : suspect.habit}
              {!appearance.minimal && !suspect.cleanDays ? ' is back' : ''}
            </Label>
          </View>
        </View>
      )}
      {dispatchMission && (
        <Button
          style={[row, { borderTopWidth: 1, borderColor: '#ffffff20', paddingTop: 8 }]}
          accessibilityLabel={'Open mission: ' + dispatchMission.title}
          onPress={() => openMission(dispatchMission.id)}
        >
          <View style={{ flex: 1, gap: 3 }}>
            <Label weight="heavy" color="#ffa9b7" size={12}>
              RECOVERY
              {dispatchMission.startedAt
                ? ' · ' + (dispatchMission.pausedAt ? 'PAUSED' : 'STARTED')
                : dispatchMission.minutes
                  ? ' · ' + dispatchMission.minutes + ' MIN'
                  : ''}
            </Label>
            <Label weight="bold">{dispatchMission.title}</Label>
          </View>
          <Icon name="right" color="#ffa9b7" size={19} />
        </Button>
      )}
      {notification && assignment && (
        <Label size={15} color="#e0dcea">
          {assignment.title}
        </Label>
      )}
      <View style={[row, { gap: 6, flexWrap: 'wrap', justifyContent: 'space-between' }]}>
        {compact && !!suspect.cleanDays && (
          <Label style={{ paddingLeft: 10 }} color={colors.gold} size={14}>
            {suspect.cleanDays}
            {suspect.cleanDays === 1 ? ' mission credit' : ' mission credits'}
          </Label>
        )}
        {response && !connected ? (
          <Action
            title="Confirm it’s contained again"
            primary
            onPress={() => changeCase(suspect, undefined, response.id)}
          />
        ) : (
          (!connected || notification) && (
            <Button
              onPress={assignment ? review : practice}
              style={[
                row,
                center,
                {
                  flexGrow: 1,
                  backgroundColor: colors.blue,
                  borderRadius: 13,
                  paddingHorizontal: 10,
                  gap: 6,
                },
              ]}
              accessibilityLabel={
                connected && !assignment ? 'Create recovery plan' : 'Review recovery mission'
              }
            >
              <Icon name="missions" color={colors.ink} size={17} />
              <Label weight="heavy" size={14} color={colors.ink}>
                {connected && !assignment ? 'Create plan' : 'Recovery mission'}
              </Label>
            </Button>
          )
        )}
        <Button
          style={[row, center, { paddingHorizontal: 8, gap: 4 }]}
          accessibilityState={{ expanded: notes }}
          onPress={() => showNotes(!notes)}
        >
          {compact && <Icon name="history" size={18} color={colors.muted} />}
          <Label size={14} color={colors.paper} weight="bold">
            Case notes
          </Label>
          <Icon name={notes ? 'up' : 'down'} size={15} />
        </Button>
      </View>
      {notes && (
        <View
          style={{
            gap: 9,
            padding: compact ? 10 : 0,
            paddingTop: 10,
            borderTopColor: '#ffffff22',
            borderTopWidth: 1,
          }}
        >
          <Label size={14} color={colors.muted}>
            {connected
              ? 'Your mission count restarted. Starting the day after the last sighting, you can earn one credit per day for a mission that worked.'
              : 'Your notes are still here. What changed this time?'}
          </Label>
          {previous?.result && (
            <View style={{ gap: 3 }}>
              <Label size={13} color={verdict[previous.result].color} weight="heavy">
                Last strategy · {resultLabel(previous.result)}
              </Label>
              <Label size={15}>{previous.title}</Label>
            </View>
          )}
          {helpful && helpful.id !== previous?.id && !response && (
            <Button
              style={{ gap: 5 }}
              onPress={() =>
                editPlan({
                  ...planFor(helpful.title, [ref]),
                  minutes: helpful.minutes,
                  recovery: event?.id ?? suspect.id,
                })
              }
            >
              <Label color={colors.gold} weight="bold">
                Worked before · Review a replay
              </Label>
              <Label>{helpful.title}</Label>
            </Button>
          )}

          <Action
            title="Investigate with Bean"
            onPress={() => {
              setReferences((old) => [
                ref,
                ...old.filter((r) => r.id !== ref.id || r.kind !== ref.kind),
              ]);
              setThread([]);
              setIntent('Investigate');
              setPanel(undefined);
              router.dismissTo('/');
            }}
          />

          {connected && (!notification || assignment) && (
            <Action title="Customize recovery mission" onPress={practice} />
          )}
        </View>
      )}
    </View>
  );
}
