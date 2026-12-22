import { Portrait } from '@/components/art/portrait';
import { Icon, Insignia } from '@/components/art/symbols';
import { Button, Label, Screen, Segments, center, row } from '@/components/ui';
import { colors, palette } from '@/constants/precinct';
import type { Member, Recruit } from '@/services/precinct';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { AddHabit } from './academy/add-habit';
import { useCustomRecruits } from './academy/custom-recruits';
import { useDemoProgress } from './academy/demo-progress';
import { EmptyAcademy, RankLine } from './academy/rank';
import { RecruitDetails } from './academy/recruit-details';
import { useSession } from './session';
import { CaseFile } from './jail/case-file';
import { getJailCaseStage, useActiveJailMissions, useJailMissionRevision } from './jail/mission-state';

function DemoLevel({ member: m }: { member: Extract<Recruit, { source: 'demo' }> }) {
  const { level, xp } = useDemoProgress(m.id, m);
  return (
    <View style={{ gap: 5, width: '100%', maxWidth: 250 }}>
      <View style={[row, { justifyContent: 'space-between', flexWrap: 'wrap' }]}>
        <Label size={13} color={colors.gold} weight="bold">
          Level {level}
        </Label>
        <Label size={12} color={colors.muted}>
          {xp}/100 XP
        </Label>
      </View>
      <View style={{ backgroundColor: '#102724', height: 6, borderRadius: 6 }}>
        <View
          style={{
            backgroundColor: palette.academy.accent,
            height: 6,
            borderRadius: 6,
            width: `${xp}%`,
          }}
        />
      </View>
    </View>
  );
}

function Progress({ member: m, stage }: { member: Member; stage?: string }) {
  if (m.kind === 'jail') {
    const currentStage = stage ?? m.stage;
    const color = currentStage === 'Contained' ? '#E7B45A' : currentStage === 'Closed' ? '#63D7AB' : '#E86E55';
    return (
      <View
        style={{
          alignSelf: 'flex-start',
          borderRadius: 12,
          paddingHorizontal: 9,
          paddingVertical: 3,
          backgroundColor: color + '19',
        }}
      >
        <Label size={12} weight="bold" color={color}>
          {currentStage}
        </Label>
      </View>
    );
  }
  if (m.source === 'server') return <RankLine member={m} />;
    return <DemoLevel member={m} />;
}
export function MemberLink({ member: m, stage }: { member: Member; stage?: string }) {
  const theme = palette[m.kind];
  return (
    <Button
      onPress={() => router.push({ pathname: '/character', params: { id: m.id } })}
      style={[
        row,
        {
          paddingHorizontal: 12,
          paddingVertical: 8,
          borderRadius: 20,
          backgroundColor: theme.panel,
          borderWidth: 1,
          borderColor: colors.line,
          gap: 12,
        },
      ]}
    >
      <View
        style={[
          center,
          { backgroundColor: theme.bg, borderRadius: 15, width: 82, height: 84, overflow: 'hidden' },
        ]}
      >
        {m.kind === 'jail' &&
          [14, 30, 46, 62].map((top) => (
            <View
              key={top}
              style={{
                height: 1,
                backgroundColor: '#ffffff29',
                position: 'absolute',
                top,
                width: '100%',
              }}
            />
          ))}
        <Portrait face={m.portrait} />
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <Label weight="heavy" size={17}>
          {m.name}
        </Label>
        <Label color={colors.muted} size={14} style={{ marginBottom: 3 }}>
          {m.habit}
        </Label>
        <Progress member={m} stage={stage} />
      </View>
      <Icon name="right" size={16} color={colors.muted} />
    </Button>
  );
}
export function Roster({ kind }: { kind: Member['kind'] }) {
  const { data, connected } = useSession();
  const jailMissions = useActiveJailMissions();
  useJailMissionRevision();
  const jail = kind === 'jail';
  const [filter, select] = useState('All');
  const [, refreshOnFocus] = useState(0);
  useFocusEffect(useCallback(() => {
    refreshOnFocus((value) => value + 1);
  }, []));
    const custom = useCustomRecruits();
  const members = [
    ...(data?.members.filter((m) => m.kind === kind) ?? []),
    ...(kind === 'academy' && !connected ? custom : []),
  ];
  const stageOf = (member: Member) => member.kind === 'jail' ? getJailCaseStage(member.id, member.stage) : '';
  const visible = members.filter(
    (m) =>
      filter === 'All' ||
      (m.kind === 'jail'
        ? stageOf(m) === filter
        : m.source === 'server'
          ? filter === (m.streak ? 'On a streak' : 'No streak')
          : filter === (m.level >= 4 ? 'Level 4+' : 'Level 1–3')),
  );
  return (
    <Screen title={jail ? 'Jail' : 'Academy'} area={kind} contentContainerStyle={{ gap: 11 }}>
      <View style={[row, { paddingVertical: 8 }]}>
        <Insignia kind={kind} size={50} />
        <View style={{ flex: 1 }}>
          <Label weight="bold" size={12} color={palette[kind].accent} style={{ letterSpacing: 1.5 }}>
            {connected ? 'CURRENT ROSTER' : 'DEMO ROSTER'}
          </Label>
          <Label weight="heavy" size={25}>
            {members.length} {jail ? 'suspect' : 'recruit'}
            {members.length === 1 ? '' : 's'}
          </Label>
        </View>
      </View>
            {kind === 'academy' && !connected && <AddHabit />}
      {!!members.length && (
        <Segments
          current={filter}
          items={
            jail
              ? ['All', 'Investigating', 'Contained', 'Closed']
              : connected
                ? ['All', 'On a streak', 'No streak']
                : ['All', 'Level 1–3', 'Level 4+']
          }
          area={kind}
          onChange={select}
        />
      )}
      {visible.map((m) => (
        <MemberLink key={m.id} member={m} stage={m.kind === 'jail' ? stageOf(m) : undefined} />
      ))}
      {!members.length ? (
        jail ? (
          <Label>No suspects yet. You can keep reporting at HQ.</Label>
        ) : (
          <EmptyAcademy />
        )
      ) : (
        !visible.length && <Label>No matches in this group.</Label>
      )}
    </Screen>
  );
}

export function CharacterProfile() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, connected } = useSession();
    const custom = useCustomRecruits();
  const m = data?.members.find((m) => m.id === id) ?? custom.find((m) => m.id === id);
  if (!m)
    return (
      <Screen title="Profile" back>
        <Label>Character unavailable.</Label>
      </Screen>
    );
  if (m.kind === 'jail') return <CaseFile suspect={m} />;
  const theme = palette[m.kind];
  return (
    <Screen title="Recruit profile" area="academy" back>
      <View style={[center, { gap: 7, paddingVertical: 12 }]}>
        <Label size={12} color={theme.accent} weight="bold">
          {connected ? 'ROSTER' : 'DEMO'} · ACADEMY
        </Label>
        <Portrait face={m.portrait} size={174} />
        <Label weight="heavy" size={28} style={{ textAlign: 'center' }}>
          {m.name}
        </Label>
        <Label color={colors.muted}>{m.habit}</Label>
        <View style={{ marginVertical: 8, width: 240 }}>
          <Progress member={m} />
        </View>
        <Label style={{ textAlign: 'center' }}>{connected ? m.quote : '“' + m.quote + '”'}</Label>
      </View>
      {!connected && (
        <View style={{ padding: 20, borderRadius: 18, backgroundColor: theme.panel, gap: 6 }}>
          <Label size={18} weight="heavy" color={theme.accent}>
            {m.source === 'demo' ? m.ability : ''}
          </Label>
          <Label>{m.tip}</Label>
        </View>
      )}
      <RecruitDetails member={m} />
    </Screen>
  );
}
