import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Portrait } from '@/components/art/portrait';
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
  if (!failure) return <ActivityIndicator accessibilityLabel="Opening the file" color={colors.blue} />;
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
  return dossier.evidence.map((e) => (
    <View key={e.id} style={{ borderLeftWidth: 3, borderColor: colors.gold, paddingLeft: 12, gap: 2 }}>
      <Label size={13} color={colors.muted}>
        {day(e.day)} · You said
      </Label>
      <Label>“{e.quote}”</Label>
    </View>
  ));
}

function Missions({ member, dossier }: { member: Member; dossier: Dossier }) {
  const { active } = useSession();
  const open = active.filter((m) => m.memberId === member.id);
  const past = dossier.missions.filter((m) => !m.active);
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

// Matches CONTAINED_AFTER_CLEAN_DAYS and CLOSED_AFTER_CLEAN_DAYS in the backend settings.
const CONTAINED = 3;
const CLOSED = 7;
function CaseProgress({ suspect }: { suspect: Suspect }) {
  const days = Math.min(CLOSED, suspect.cleanDays ?? 0);
  return (
    <View style={{ gap: 7 }}>
      <View style={{ flexDirection: 'row', gap: 4 }} accessible accessibilityLabel={`${days} of 7 clean days`}>
        {Array.from({ length: CLOSED }, (_, i) => (
          <View
            key={i}
            style={{
              flex: 1,
              height: 8,
              borderRadius: 8,
              backgroundColor: i < days ? (days >= CLOSED ? '#63d7ab' : colors.gold) : '#0004',
            }}
          />
        ))}
      </View>
      <Label size={13} color={colors.muted}>
        {suspect.stage === 'Closed'
          ? 'Case closed. A new sighting would be a jailbreak.'
          : `${days} of ${CLOSED} clean days · contained at ${CONTAINED}, closed at ${CLOSED}`}
      </Label>
    </View>
  );
}

const tabs = ['Overview', 'Evidence', 'Missions'] as const;
/** A real suspect's file, built only from what the server knows. */
export function LiveCaseFile({ suspect }: { suspect: Suspect }) {
  const [tab, setTab] = useState<(typeof tabs)[number]>('Overview');
  const { dossier, failure, reload } = useDossier(suspect.id);
  const theme = palette.jail;
  return (
    <Screen title="Case file" area="jail" back>
      <View style={[center, { gap: 5 }]}>
        <View style={{ backgroundColor: '#434b66', borderRadius: 28, padding: 8 }}>
          <Portrait face={suspect.portrait} size={132} />
        </View>
        <Label weight="heavy" size={26} style={{ textAlign: 'center' }}>
          {suspect.name}
        </Label>
        <Label color={colors.muted}>{suspect.habit}</Label>
        <Label size={13} weight="heavy" color={theme.accent}>
          {suspect.stage.toUpperCase()}
        </Label>
      </View>
      <CaseProgress suspect={suspect} />
      <Segments items={tabs} current={tab} onChange={setTab} area="jail" />
      {!dossier ? (
        <Status failure={failure} reload={reload} />
      ) : tab === 'Overview' ? (
        <View style={{ gap: 12 }}>
          <Label style={{ lineHeight: 24 }}>{suspect.quote}</Label>
          {!!dossier.triggers.length && (
            <Label weight="heavy" color={theme.accent}>
              Possible triggers
            </Label>
          )}
          {dossier.triggers.map((trigger) => (
            <Label key={trigger}>• {trigger}</Label>
          ))}
          <Label size={13} color={colors.muted}>
            A day is clean when you check in without this habit, or a mission works. The day it was last
            seen never counts.
          </Label>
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
      <Missions member={member} dossier={dossier} />
      <Label weight="heavy">Service record</Label>
      <Evidence dossier={dossier} />
    </View>
  );
}
