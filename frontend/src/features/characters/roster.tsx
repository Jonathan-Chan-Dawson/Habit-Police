import { ProfileHeader, Showcase } from './showcase';
import { QuickLog } from './quick-log';
import { linked } from '@/services/attempt';
import { MissionLibrary } from '../missions/mission-card';
import { CasePortrait, EvidenceBoard, Identity } from './identity';
import { Portrait } from '@/components/art/portrait';
import { Icon, Insignia } from '@/components/art/symbols';
import { Button, ConfirmDialog, Label, Screen, Segments, center, row } from '@/components/ui';
import { colors, palette } from '@/constants/precinct';
import type { Member, Recruit } from '@/services/precinct';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { HabitBadge, habitIndex } from './habits';
import { AddHabit } from './add-habit';

import {
  activeStreak,
  currentLevel,
  useDemoRevision,
  useDemoProgress,
} from '../academy/demo-progress';
import { AcademyHall, Streak, RankLine, InsigniaPatch, demoRank } from '../academy/rank';
import { RecruitDetails } from '../academy/recruit-details';
import { LeadCard } from './lead-card';
import { LiveCaseFile, RecruitFile } from './dossier';
import { useSession } from '../session';
import { CaseFile } from '../jail/case-file';
import {
  academyPortraitChoices,
  chooseAcademyPortrait,
  ensureAcademyPortrait,
  useMemberPortrait,
  ensureJailPortrait,
  getJailCaseStage,
  useJailMissionRevision,
} from '../jail/mission-state';

function DemoLevel({
  member: m,
  streakOnly = false,
}: {
  member: Extract<Recruit, { source: 'demo' }>;
  streakOnly?: boolean;
}) {
  const progress = useDemoProgress(m.id, m);
  const { level, xp } = progress;
  if (streakOnly) return <Streak days={activeStreak(progress)} />;
  return (
    <View style={{ gap: 3, width: '100%' }}>
      <View style={[row, { justifyContent: 'space-between', flexWrap: 'wrap', gap: 3 }]}>
        <View style={[row, { gap: 4 }]}>
          <InsigniaPatch rank={demoRank(progress.best)} />
          <Label size={13} color={colors.gold} weight="bold">
            Level {level}
          </Label>
        </View>
        <Streak days={activeStreak(progress)} />
      </View>
      <View style={[row, { gap: 8 }]}>
        <View style={{ backgroundColor: '#102724', flex: 1, height: 7, borderRadius: 6 }}>
          <View
            style={{
              backgroundColor: palette.academy.accent,
              height: 7,
              borderRadius: 6,
              width: `${xp}%`,
            }}
          />
        </View>
        <Label weight="bold" size={12} color="#b7e2d6">
          {xp}/100 XP
        </Label>
      </View>
    </View>
  );
}

function DemoRankLabel({ member }: { member: Extract<Recruit, { source: 'demo' }> }) {
  const { level, best } = useDemoProgress(member.id, member);
  return (
    <Label color={palette.academy.accent} size={12} weight="heavy">
      {demoRank(best).toUpperCase()} · LEVEL{'\u00a0'}{level}
    </Label>
  );
}

function Activity({ habit }: { habit: string }) {
  const index = habitIndex(habit);
  return (
    <View style={[row, { gap: 5 }]}>
      {index >= 0 && <HabitBadge index={index} size={18} />}
      <Label color="#c9e1da" size={14} style={{ flexShrink: 1 }}>
        {habit}
      </Label>
    </View>
  );
}

function Progress({ member: m }: { member: Recruit }) {
  if (m.source === 'server') return <RankLine member={m} />;
  return <DemoLevel member={m} />;
}

export function MemberLink({ member: m }: { member: Member }) {
  const { pins, setPins, cue, appearance, shift, confirmChange } = useSession();
  const { minimal, portraits, names, showXP } = appearance;
  const label = names ? m.name : m.habit;
  const pinned = pins.includes(m.id);
  function togglePin() {
    cue(pinned ? 'tick' : 'watch');
    if (pinned) setPins(old => old.filter(id => id !== m.id));
    else shift.watchDaily(m.id, shift.weekdays[m.id] ?? []);
    confirmChange(m.habit + (pinned ? ' removed from calendar' : ' added to calendar'));
  }
  const pin = (
    <Button
      accessibilityLabel={pinned ? 'Remove ' + label + ' from calendar' : 'Add ' + label + ' to calendar'}
      accessibilityHint={pinned ? 'Keep the habit in the roster' : 'Include in Today’s Shift on scheduled days'}
      accessibilityState={{ selected: pinned }}
      style={[
        center,
        {
          position: 'absolute',
          right: 4,
          top: 6,
          width: 44,
          borderRadius: 22,
          backgroundColor: pinned ? (m.kind === 'jail' ? colors.ink : '#ffcd5d26') : 'transparent',
        },
      ]}
      onPress={togglePin}
    >
      <Icon
        name="calendar"
        size={19}
        color={pinned ? colors.gold : !minimal && m.kind === 'jail' ? colors.ink : colors.muted}
      />
    </Button>
  );
  function openFile() {
    cue('file');
    router.push({ pathname: '/character', params: { id: m.id } });
  }
  if (minimal) {
    const weekly = shift.goal(m.id).weekly;
    const days = shift.weekdays[m.id];
    const schedule = weekly ? (weekly === 1 ? 'Once a week' : weekly + ' days a week') : days?.length && days.length < 7
      ? [...days].sort().map(d => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d]).join(', ')
      : 'Daily';
    const detail = [names && m.name, m.kind === 'jail' && (m.stage === 'Jailbreak' || names) && m.stage, pinned && schedule].filter(Boolean).join(' · ');
    return (
      <QuickLog member={m} roster={{
        open: openFile,
        pin: togglePin,
        detail,
        portrait: <CasePortrait member={m} size={portraits ? 40 : 30} />,
        progress: m.kind === 'academy' && showXP && <Progress member={m} />,
      }} />
    );
  }
  if (m.kind === 'jail')
    return (
      <View
        style={{
          borderRadius: 19,
          overflow: 'hidden',
          borderColor: pinned ? colors.gold : m.stage === 'Jailbreak' ? '#f45e4a' : '#c99857',
          borderWidth: pinned || m.stage === 'Jailbreak' ? 2 : 1,
          backgroundColor: '#302b30',
        }}
      >
        <Button onPress={openFile}>
          <Identity member={m} compact roster embedded />
        </Button>
        {pin}
        <QuickLog member={m} integrated />
      </View>
    );
  const theme = palette[m.kind];

  return (
    <View
      style={{
        borderRadius: 19,
        overflow: 'hidden',
        backgroundColor: theme.panel,
        borderWidth: pinned ? 2 : 1,
        borderColor: pinned ? colors.gold : '#396358',
      }}
    >
      <Button
        onPress={openFile}
        style={[
          row,
          {
            paddingHorizontal: 10,
            paddingVertical: 8,

            gap: 12,
          },
        ]}
      >
        <View
          style={[
            center,
            {
              backgroundColor: theme.bg,
              borderRadius: 15,
              width: 90,
              height: 94,
              overflow: 'hidden',
            },
          ]}
        >
          <CasePortrait member={m} size={96} />
        </View>
        <View style={{ flex: 1, gap: 3 }}>
          <Label weight="heavy" size={18} style={{ paddingRight: 30 }}>
            {m.name}
          </Label>
          <Activity habit={m.habit} />
          <Progress member={m} />
        </View>
      </Button>
      {pin}

      <QuickLog member={m} integrated />
    </View>
  );
}
export function Roster({ kind }: { kind: Member['kind'] }) {
  const { appearance, shift, data, connected, roster, active, pins, archiveMember, busy, caseFailure } = useSession();
  const { minimal, names, showXP } = appearance;
  useJailMissionRevision();
  useDemoRevision();
  const jail = kind === 'jail';
  const narrow = useWindowDimensions().width < 360;
  const [selected, select] = useState('All');
  const [sort, setSort] = useState('Default');
  const [managing, manage] = useState(false);
  const [target, confirm] = useState<Member>();
  const department = roster.filter((m) => m.kind === kind);
  const members = department.filter((m) => !m.archived);
  const archived = department.filter((m) => m.archived);
  const leads = data?.leads.filter((lead) => (lead.kind === 'bad') === jail) ?? [];
  const title = minimal ? (jail ? 'Bad Habits' : 'Good Habits') : jail ? 'Jail' : 'Academy';
  function showAdded() {
    select('All');
    manage(false);
  }
  const dailyFilters = minimal || (!jail && !showXP);
  const filters = dailyFilters ? ['All', 'Due today', 'Logged'] : jail ? ['All', 'At large', 'Contained', 'Closed']
    : connected ? ['All', 'Ready to train', 'On a streak']
    : ['All', 'Level 1–3', 'Level 4+'];
  const filter = filters.includes(selected) ? selected : 'All';
  const tabs = (
    <Segments
      current={filter}
      items={filters}
      area={kind}
      onChange={select}
    />
  );
  if (!members.length && !leads.length && !managing) {
    const accent = palette[kind].accent;
    return (
      <Screen title={title} area={kind}>
        <AddHabit kind={kind} onAdded={showAdded} />
        {!minimal && tabs}
        {!!archived.length && (
          <Button style={[center]} onPress={() => manage(true)}>
            <Label color={accent} weight="bold">
              Manage archived files · {archived.length}
            </Label>
          </Button>
        )}
        <View style={[center, { flexGrow: 1, gap: 12, paddingVertical: 24 }]}>
          <View
            style={[
              center,
              { width: 112, height: 112, borderRadius: 56, backgroundColor: accent + '15' },
            ]}
          >
            <Insignia kind={kind} size={76} />
          </View>
          <Label weight="heavy" size={24} style={{ textAlign: 'center' }}>
            {minimal ? 'Add your first habit' : filter === 'All'
              ? jail
                ? 'All quiet in Jail'
                : archived.length
                  ? 'Academy off duty'
                  : 'Your first recruit awaits'
              : filter.startsWith('Level')
                ? 'No recruits at this level'
                : (jail ? 'No suspects ' : 'No recruits ') + filter.toLowerCase()}
          </Label>
          <Label style={{ textAlign: 'center', maxWidth: 270 }} color={colors.muted}>
            {minimal ? 'Add one habit above or tell Bean what you want to change.' : jail
              ? 'Report a habit you want to break. Bean will look for a pattern.'
              : connected
                ? 'Add a habit or tell Bean what you practiced. Each practice day earns 25 XP.'
                : 'Tell Bean what you practiced, or add a recruit above.'}
          </Label>
          <Button
            style={[
              row,
              center,
              { backgroundColor: accent, paddingHorizontal: 22, marginTop: 8, borderRadius: 16 },
            ]}
            onPress={() => router.navigate('/')}
          >
            <Icon name="right" color={colors.ink} size={18} />
            <Label weight="heavy" color={colors.ink}>
              Report at HQ
            </Label>
          </Button>
        </View>
      </Screen>
    );
  }
  // Chosen portraits and mission-based stages belong to the demo. Real ones come from the server.
  members.forEach((member) => {
    if (!connected && member.kind === 'academy') ensureAcademyPortrait(member.id, member.portrait);
  });
  const stageOf = (member: Member) => {
    if (member.kind !== 'jail') return '';
    if (connected || member.leadId) return member.stage;
    ensureJailPortrait(member.id, member.portrait);
    return getJailCaseStage(member.id, member.stage);
  };
  const visible = members.filter((m) => {
    if (filter === 'All') return true;
    if (dailyFilters) {
      const logged = shift.recorded.some((habit) => habit.id === m.id);
      return filter === 'Logged' ? logged : !logged && shift.watched.some((habit) => habit.id === m.id);
    }
    if (m.kind === 'jail') {
      return filter === 'At large'
        ? ['Investigating', 'Jailbreak'].includes(stageOf(m))
        : stageOf(m) === filter;
    }
    if (m.source === 'server') {
      return filter === 'Ready to train' ? active.some((t) => linked(t, m.id)) : m.streak > 0;
    }
    return filter === (currentLevel(m.id, m.level) >= 4 ? 'Level 4+' : 'Level 1–3');
  });
  if (minimal && sort !== 'Default') {
    visible.sort((a, b) => a.habit.localeCompare(b.habit) * (sort === 'A–Z' ? 1 : -1));
  }
  const lineup = [...visible].sort(
    (a, b) => Number(pins.includes(b.id)) - Number(pins.includes(a.id)),
  );
  const banner = (
    <View
      style={{
        overflow: 'hidden',
        backgroundColor: jail ? '#20273ca3' : '#0d352ec2',
        borderRadius: 20,
        borderWidth: 1,
        borderColor: jail ? '#505771' : '#48786a',
        paddingHorizontal: 15,
        paddingVertical: 11,
        minHeight: 130,
        justifyContent: 'center',
      }}
    >
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          right: 0,
          bottom: 0,
          width: 172,
          height: 128,
          transformOrigin: 'right bottom',
          transform: [{ scale: narrow ? 0.8 : 1 }],
        }}
      >
        {jail ? <EvidenceBoard /> : <AcademyHall />}
      </View>
      <View style={{ width: '56%', gap: 2, alignItems: 'flex-start' }}>
        <Label
          size={11}
          weight="heavy"
          color={jail ? colors.gold : '#a0ebd2'}
          style={{ letterSpacing: 1.5 }}
        >
          {jail
            ? connected
              ? 'CASE FILES'
              : 'DEMO CASES'
            : connected
              ? 'YOUR SQUAD'
              : 'DEMO SQUAD'}
        </Label>
        <Label weight="heavy" size={narrow ? 21 : 24}>
          {members.length}{' '}
          {jail
            ? members.length === 1
              ? 'suspect'
              : 'suspects'
            : members.length === 1
              ? 'recruit'
              : 'recruits'}
        </Label>
        <Label size={13} color={jail ? colors.muted : '#bfdfd4'}>
          {shift.recorded.filter(m => m.kind === kind).length} logged today
        </Label>
        {!!lineup.length && (
          <View
            style={[
              row,
              {
                gap: 3,
                marginTop: 5,
                backgroundColor: '#0b17267d',
                paddingVertical: 4,
                paddingHorizontal: 9,
                borderRadius: 12,
              },
            ]}
          >
            <Label size={13} weight="heavy" color={palette[kind].accent}>
              {jail ? 'Inspect cells' : 'Visit grounds'}
            </Label>
            <Icon name="right" size={14} color={palette[kind].accent} />
          </View>
        )}
      </View>
    </View>
  );
  return (
    <Screen title={title} area={kind} contentContainerStyle={{ gap: 11 }}>
      {minimal ? null : members.length ? (
        <Showcase member={lineup[0] ?? members[0]} lineup={lineup}>
          {banner}
        </Showcase>
      ) : (
        banner
      )}
      <View style={row}>
        <View style={{ flex: 1 }}>
          <AddHabit kind={kind} onAdded={showAdded} />
        </View>
        {!!department.length && (
          <Button
            style={[center, {
              paddingHorizontal: narrow ? 6 : 10,
              borderRadius: 14,
              backgroundColor: palette[kind].panel,
            }]}
            onPress={() => {
              manage(!managing);
              select('All');
            }}
          >
            <Label weight="bold" color={palette[kind].accent}>
              {managing ? 'Done' : 'Manage'}
            </Label>
          </Button>
        )}
      </View>
      {managing ? (
        <>
          {minimal && members.length > 1 && (
            <>
              <Label size={14} color={colors.muted}>Sort habits within each group</Label>
              <Segments area={kind} current={sort} onChange={setSort} items={['Default', 'A–Z', 'Z–A']} />
            </>
          )}
          {caseFailure?.id === 'roster-' + kind && (
            <Label color="#ffaaa6">{caseFailure.text}</Label>
          )}
          {jail && archived.length > 0 && (
            <Label size={14} color={colors.muted}>
              Archived cases still track progress. A confirmed return can trigger a Jailbreak.
            </Label>
          )}
          {[visible, archived].map(
            (list, index) =>
              list.length > 0 && (
                <View key={index} style={{ gap: 6 }}>
                  <Label color={colors.muted} size={12} weight="heavy">
                    {index ? 'ARCHIVED' : 'ON ROSTER'} · {list.length}
                  </Label>
                  {list.map((m) => (
                    <View
                      key={m.id}
                      style={[
                        row,
                        { padding: 9, backgroundColor: palette[kind].panel, borderRadius: 16 },
                      ]}
                    >
                      <CasePortrait member={m} size={48} />
                      <View style={{ flex: 1 }}>
                        <Label weight="heavy">{minimal ? m.habit : m.name}</Label>
                        {names && <Label color={colors.muted} size={13}>
                          {minimal ? m.name : m.habit}
                        </Label>}
                      </View>
                      <Button
                        disabled={!!busy}
                        accessibilityLabel={(m.archived ? 'Restore ' : 'Archive ') + (minimal ? m.habit : m.name)}
                        style={[center, { paddingHorizontal: 5 }]}
                        onPress={() => (m.archived ? archiveMember(m, false) : confirm(m))}
                      >
                        <Label
                          size={14}
                          weight="bold"
                          color={m.archived ? palette[kind].accent : '#ffaaa6'}
                        >
                          {m.archived ? 'Restore' : 'Archive'}
                        </Label>
                      </Button>
                    </View>
                  ))}
                </View>
              ),
          )}
          {target && (
            <ConfirmDialog
              title={'Archive ' + (minimal ? target.habit : target.name) + '?'}
              icon="history"
              action="Archive file"
              cancel="Keep on roster"
              disabled={!!busy}
              detail={
                'Removes this file from ' +
                title +
                ' and your calendar. ' +
                (jail
                  ? 'Case status stays on file. A confirmed recurrence can still trigger a jailbreak.'
                  : 'Training history stays on file. Practice still counts.') +
                ' Missions stay active. Restore anytime in Manage.'
              }
              onCancel={() => confirm(undefined)}
              onConfirm={() => {
                confirm(undefined);
                void archiveMember(target, true);
              }}
            />
          )}
        </>
      ) : (
        <>
          {leads.map((lead) => (
            <LeadCard key={lead.id} lead={lead} />
          ))}
          {tabs}
          {[true, false].map((watched) => {
            const group = visible.filter((m) => pins.includes(m.id) === watched);
            if (!group.length) return null;
            return (
              <View key={String(watched)} style={{ gap: 10 }}>
                {(watched || group.length !== visible.length) && (
                  <View style={[row, { gap: 6, marginTop: 3 }]}>
                    {watched && <Icon name="calendar" size={16} color={colors.gold} />}
                    <Label
                      accessibilityRole="header"
                      size={12}
                      weight="heavy"
                      style={{ letterSpacing: 1.2 }}
                      color={watched ? colors.gold : colors.muted}
                    >
                      {watched ? 'ON CALENDAR' : minimal ? 'OTHER HABITS' : jail ? 'OTHER SUSPECTS' : 'OTHER RECRUITS'} ·{' '}
                      {group.length}
                    </Label>
                    <View style={{ flex: 1, height: 1, backgroundColor: colors.line }} />
                  </View>
                )}
                <View style={minimal ? { borderRadius: 16, overflow: 'hidden' } : { gap: 10 }}>
                  {group.map((m, index) => (
                    <View key={m.id} style={minimal && index ? { borderTopWidth: 1, borderColor: colors.line } : undefined}>
                      <MemberLink member={m.kind === 'jail' ? { ...m, stage: stageOf(m) as typeof m.stage } : m} />
                    </View>
                  ))}
                </View>
              </View>
            );
          })}
          {!!members.length && !visible.length && (
            <Label color={colors.muted} style={{ textAlign: 'center', padding: 14 }}>
              {filter === 'Logged' ? 'No check-ins yet today.' : filter === 'Due today'
                ? pins.some(id => members.some(m => m.id === id)) ? 'Nothing else due today.' : 'Open a habit’s arrow to add it to your calendar.'
                : 'No matches in this group.'}
            </Label>
          )}
        </>
      )}
    </Screen>
  );
}

export function CharacterProfile() {
  const { id, tab } = useLocalSearchParams<{ id: string; tab?: string }>();
  const { connected, roster, cue, appearance, shift } = useSession();
  const { minimal, names, portraits, showXP } = appearance;
  const [section, choose] = useState<'Overview' | 'Service Record' | 'Training'>(
    tab === 'missions' || tab === 'training'
      ? 'Training'
      : tab === 'service record'
        ? 'Service Record'
        : 'Overview',
  );
  const [showPortraitChoices, setShowPortraitChoices] = useState(false);
  const m = roster.find((m) => m.id === id);
  const selectedPortrait = useMemberPortrait(m, connected);
  if (!m)
    return (
      <Screen title="Profile" back>
        <Label>Character unavailable.</Label>
      </Screen>
    );
  if (m.kind === 'jail')
    return connected || m.leadId ? (
      <LiveCaseFile
        key={m.id}
        suspect={m}
        missions={tab === 'missions'}
        evidence={tab === 'evidence'}
      />
    ) : (
      <CaseFile
        key={m.id}
        suspect={m}
        missions={tab === 'missions'}
        evidence={tab === 'evidence'}
      />
    );
  const theme = palette[m.kind];
  if (!connected) ensureAcademyPortrait(m.id, m.portrait);
  const academyPortrait = selectedPortrait ?? m.portrait;
  return (
    <Screen title={minimal ? 'Habit details' : 'Recruit profile'} area="academy" back stickyHeaderIndices={[1]}>
      <ProfileHeader member={m} tab={section}>
        <View style={[row, { padding: 14 }]}>
          {portraits ? <Button
            accessibilityLabel="Choose recruit portrait"
            disabled={connected}
            onPress={() => setShowPortraitChoices((v) => !v)}
          >
            <Portrait face={academyPortrait} size={minimal ? 56 : 90} />
          </Button> : <CasePortrait member={m} size={48} />}
          <View style={{ flex: 1, gap: 4 }}>
            {showXP && (m.source === 'demo' ? (
              <DemoRankLabel member={m} />
            ) : (
              <Label color={theme.accent} size={12} weight="heavy">
                {m.rank.toUpperCase()} · AC-{m.id.slice(-6).toUpperCase()}
              </Label>
            ))}
            <Label weight="heavy" size={21}>
              {minimal ? m.habit : m.name}
            </Label>
            {minimal
              ? names && <Label size={14} color={colors.muted}>{m.name}</Label>
              : <Activity habit={m.habit} />}
            {m.source === 'demo' ? <DemoLevel member={m} streakOnly /> : <Streak days={m.streak} />}
          </View>
        </View>
      </ProfileHeader>
      <View style={{ backgroundColor: theme.bg }}>
        <Segments
          area="academy"
          items={['Overview', 'Service Record', 'Training'] as const}
          current={section}
          onChange={choose}
        />
      </View>
      {portraits && showPortraitChoices ? (
        <View style={{ gap: 8, padding: 12, borderRadius: 14, backgroundColor: theme.panel }}>
          <Label size={12} weight="bold" color={theme.accent}>
            Choose a recruit character
          </Label>
          <View style={[row, { justifyContent: 'space-between' }]}>
            {academyPortraitChoices.map((portrait) => (
              <Button
                key={portrait}
                accessibilityLabel={`Choose ${portrait.replace('academy-', '')} recruit portrait`}
                accessibilityState={{ selected: academyPortrait === portrait }}
                onPress={() => {
                  chooseAcademyPortrait(m.id, portrait);
                  setShowPortraitChoices(false);
                }}
                style={[
                  center,
                  {
                    width: 56,
                    height: 68,
                    borderRadius: 11,
                    overflow: 'hidden',
                    borderWidth: academyPortrait === portrait ? 2 : 1,
                    borderColor: academyPortrait === portrait ? theme.accent : colors.line,
                    backgroundColor: theme.bg,
                  },
                ]}
              >
                <Portrait face={portrait} size={50} />
              </Button>
            ))}
          </View>
        </View>
      ) : null}
      {section === 'Overview' ? (
        <>
          <View
            style={{
              backgroundColor: theme.panel,
              borderRadius: 18,
              overflow: 'hidden',
              borderColor: '#396358',
              borderWidth: 1,
            }}
          >
            <View style={{ padding: 16, gap: 8 }}>
              <View style={row}>
                <Icon name="target" size={21} color={theme.accent} />
                <Label size={21} weight="heavy" style={{ flex: 1 }} color={theme.accent}>
                  {minimal ? 'Practice tip' : m.source === 'demo' ? m.ability : 'Field skill'}
                </Label>
              </View>
              <Label size={17} style={{ lineHeight: 25 }}>
                {m.tip || m.habit}
              </Label>
            </View>
            <QuickLog member={m} integrated />
          </View>
          <Button
            style={[center, { backgroundColor: theme.accent, borderRadius: 15, minHeight: 50 }]}
            onPress={() => {
              cue('tick');
              choose('Training');
            }}
          >
            <Label weight="heavy" color={colors.ink}>
              View training missions
            </Label>
          </Button>
          {!minimal && <Label color={colors.muted}>“{m.quote}”</Label>}
          {connected && showXP && <RecruitDetails member={m} />}
        </>
      ) : connected ? (
        <RecruitFile key={m.id} member={m} training={section === 'Training'} />
      ) : section === 'Training' ? (
        <>
          <MissionLibrary member={m} />
          {showXP ? <RecruitDetails member={m} /> : <QuickLog member={m} />}
        </>
      ) : (
        <>
          <Label weight="heavy" size={18}>
            Practice record{!minimal && ' · AC-' + m.id.slice(-6).toUpperCase()}
          </Label>
          {showXP ? <Progress member={m} /> : (
            <Label color={theme.accent}>
              Practice days this week · {shift.week(m.id)}
            </Label>
          )}
          <Label color={colors.muted}>
            {showXP ? 'Demo · Practice once a day. XP lasts for this session.' : 'Demo · Practice is saved for this session.'}
          </Label>
        </>
      )}
    </Screen>
  );
}
