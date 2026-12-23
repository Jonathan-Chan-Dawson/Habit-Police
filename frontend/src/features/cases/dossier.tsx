import { AskAbout } from '@/features/composer';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Identity, usePhase } from './identity';
import { Button, Label, Screen, Segments, center, row } from '@/components/ui';
import { colors, palette } from '@/constants/precinct';
import { useSession } from '@/features/session';
import { explain } from '@/services/connected';
import type { Dossier, Member, Suspect } from '@/services/precinct';
import { MissionCard, MissionOutcome, resultLabel } from './mission-card';

function useDossier(id: string) {
  const { cases, data } = useSession();
  const [dossier, setDossier] = useState<Dossier>();
  const [failure, setFailure] = useState('');
  const [attempt, retry] = useState(0);
  // A new report or mission result replaces these lists, which means the file may have changed.
  const { reports, missions } = data ?? {};
  useEffect(() => {
    let current = true;
    cases?.dossier(id).then(
      (value) => {
        if (!current) return;
        setDossier(value);
        setFailure('');
      },
      (error) => current && setFailure(explain(error, 'case')),
    );
    return () => {
      current = false;
    };
  }, [cases, id, reports, missions, attempt]);
  return { dossier, failure, reload: () => retry((n) => n + 1) };
}

const day = (value: string) =>
  new Date(value + 'T12:00:00').toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

function Status({ failure, reload }: { failure: string; reload: () => void }) {
  if (!failure)
    return <ActivityIndicator accessibilityLabel="Opening the file" color={colors.blue} />;
  return (
    <View style={{ gap: 8 }}>
      <Label accessibilityRole="alert" color={colors.gold}>
        {failure}
      </Label>
      <Button onPress={reload}>
        <Label weight="bold" color={colors.blue}>
          Try again
        </Label>
      </Button>
    </View>
  );
}

function Evidence({ dossier }: { dossier: Dossier }) {
  if (!dossier.evidence.length) return <Label color={colors.muted}>No excerpts filed yet.</Label>;
  return dossier.evidence.map((e) => (
    <View
      key={e.id}
      style={{ borderLeftWidth: 3, borderColor: colors.gold, paddingLeft: 12, gap: 2 }}
    >
      <Label size={13} color={colors.muted}>
        {day(e.day)} · You said
      </Label>
      <Label>“{e.quote}”</Label>
    </View>
  ));
}

function Missions({ member, dossier }: { member: Member; dossier: Dossier }) {
  const { active, data, outcome } = useSession();
  const open = active.filter((m) => m.memberId === member.id);
  const past = (data?.missions ?? dossier.missions).filter(
    (m) => m.memberId === member.id && !m.active && m.id !== outcome?.id,
  );
  return (
    <View style={{ gap: 12 }}>
      <MissionOutcome memberId={member.id} />
      {open.map((m) => (
        <MissionCard key={m.id} mission={m} showMember={false} />
      ))}
      {!open.length && <Label color={colors.muted}>No open mission for this character.</Label>}
      {!!past.length && <Label weight="heavy">Past missions</Label>}
      {past.map((m) => (
        <View key={m.id} style={row}>
          <Label style={{ flex: 1 }}>{m.title}</Label>
          <Label size={13} weight="bold" color={m.result === 'worked' ? '#63d7ab' : colors.muted}>
            {resultLabel(m.result)}
          </Label>
        </View>
      ))}
    </View>
  );
}

const steps = [
  ['Detected', 'You chose to open a file for this habit.'],
  ['Investigating', 'Review the evidence and look for possible triggers.'],
  ['Testing', 'Try a strategy and record how it went.'],
  ['Contained', 'The case has met the containment criteria.'],
  ['Closed', 'Earlier evidence and strategies remain on file.'],
] as const;
function CaseTrail({ suspect }: { suspect: Suspect }) {
  const phase = usePhase(suspect);
  const current = phase === 'Jailbreak' ? 1 : steps.findIndex(([name]) => name === phase);
  const [focus, inspect] = useState<number>();
  return (
    <View style={{ gap: 5 }}>
      <View style={{ flexDirection: 'row' }}>
        {steps.map(([name], i) => (
          <Button
            key={name}
            accessibilityLabel={
              name + ', ' + (i < current ? 'completed' : i === current ? 'current' : 'upcoming')
            }
            onPress={() => inspect(focus === i ? undefined : i)}
            style={{ flex: 1, alignItems: 'center', gap: 5 }}
          >
            <View
              style={{
                height: 3,
                backgroundColor: i < current ? colors.gold : '#495065',
                position: 'absolute',
                left: i === 0 ? '50%' : 0,
                right: i === 4 ? '50%' : 0,
                top: 11,
              }}
            />
            <View
              style={[
                center,
                {
                  borderRadius: 12,
                  width: 24,
                  height: 24,
                  backgroundColor: i <= current ? colors.gold : '#42495c',
                  borderWidth: focus === i ? 2 : 0,
                  borderColor: colors.paper,
                },
              ]}
            >
              <Label size={12} weight="heavy" color={i <= current ? colors.ink : colors.paper}>
                {i < current ? '✓' : i + 1}
              </Label>
            </View>
            <Label size={11} color={i === current ? colors.gold : colors.muted} weight="bold">
              {['Found', 'Investigate', 'Test', 'Contain', 'Close'][i]}
            </Label>
          </Button>
        ))}
      </View>
      {focus !== undefined && (
        <Label size={14} color={colors.muted}>
          {steps[focus][0]} · {steps[focus][1]}
        </Label>
      )}
    </View>
  );
}
const tabs = ['Overview', 'Evidence', 'Missions'] as const;
/** A real suspect's file, built only from what the server knows. */
export function LiveCaseFile({ suspect, missions, evidence }: { suspect: Suspect; missions?: boolean; evidence?:boolean }) {
  const [tab, setTab] = useState<(typeof tabs)[number]>(missions?'Missions':evidence?'Evidence':'Overview');
  const { dossier, failure, reload } = useDossier(suspect.id);
  const theme = palette.jail;
  const { active } = useSession();
  const mission = active.find((m) => m.memberId === suspect.id);
  return (
    <Screen title="Case file" area="jail" back>
      <Identity member={suspect} />
      <AskAbout member={suspect} tab={tab} />
      {!!dossier && !!failure && <Status failure={failure} reload={reload} />}
      <Segments items={tabs} current={tab} onChange={setTab} area="jail" />
      {!dossier ? (
        <Status failure={failure} reload={reload} />
      ) : tab === 'Overview' ? (
        <View style={{ gap: 12 }}>
          {suspect.stage === 'Jailbreak' && (
            <Label weight="heavy" color="#ffad94">
              Your earlier strategies are still on file.
            </Label>
          )}
          <CaseTrail suspect={suspect} />
          <Label style={{ lineHeight: 24 }}>{suspect.quote}</Label>
          {!!dossier.triggers.length && (
            <Label weight="heavy" color={theme.accent}>
              Possible triggers
            </Label>
          )}
          {dossier.triggers.map((trigger) => (
            <Label key={trigger}>• {trigger}</Label>
          ))}
          {mission && <Label weight="bold">{mission.title}</Label>}
          <Button
            style={[center, { backgroundColor: theme.accent, borderRadius: 14 }]}
            onPress={() => setTab('Missions')}
          >
            <Label color={colors.ink} weight="heavy">
              {mission
                ? mission.startedAt
                  ? 'Resume mission'
                  : 'View mission'
                : 'Review strategies'}
            </Label>
          </Button>
          {suspect.cleanDays !== undefined && (
            <Label size={13} color={colors.muted}>
              After the last sighting, days with a check-in or a successful mission qualify. A
              missing mention doesn’t verify improvement.
            </Label>
          )}
        </View>
      ) : tab === 'Evidence' ? (
        <View style={{ gap: 14 }}>
          <Evidence dossier={dossier} />
        </View>
      ) : (
        <Missions member={suspect} dossier={dossier} />
      )}
    </Screen>
  );
}

export function RecruitFile({ member }: { member: Member }) {
  const { dossier, failure, reload } = useDossier(member.id);
  if (!dossier) return <Status failure={failure} reload={reload} />;
  return (
    <View style={{ gap: 16 }}>
      {!!failure && <Status failure={failure} reload={reload} />}
      <Missions member={member} dossier={dossier} />
      <Label weight="heavy">Service record</Label>
      <Evidence dossier={dossier} />
    </View>
  );
}
