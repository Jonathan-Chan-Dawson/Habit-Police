import { useState } from 'react';
import { useWindowDimensions } from 'react-native';
import { View, usePalette } from '@/components/themed';
import { router, useLocalSearchParams } from 'expo-router';
import { Icon, Insignia } from '@/components/art/symbols';
import { Button, ConfirmDialog, Label, Screen, Segments, center, row } from '@/components/ui';
import { colors, habitColors, palette } from '@/constants/precinct';
import type { Member } from '@/services/precinct';
import { linked } from '@/services/attempt';
import { achieved } from '../agenda/model';
import { currentLevel, useDemoRevision } from '../academy/demo-progress';
import {
  ensureAcademyPortrait, ensureJailPortrait, getJailCaseStage, useJailMissionRevision,
} from '../jail/mission-state';
import { useSession } from '../session';
import { AddHabit } from './add-habit';
import { AcademyHall } from '../academy/rank';
import { CasePortrait, HabitProfileButton, departmentName, EvidenceBoard, usePhase } from './identity';
import { LeadCard } from './lead-card';
import { HabitListScreen } from './habit-list';
import { HabitStreak, QuickLog } from './quick-log';
import { Showcase } from './showcase';

function MemberLink({ member: m, expanded, onExpand }: {
  member: Member;
  expanded: boolean;
  onExpand: (next: boolean) => void;
}) {
  const { cue, appearance, shift, planner, preferences } = useSession();
  const unopened = preferences.unopenedProfiles.includes(m.id);
  const { minimal, portraits, names, layout } = appearance;
  const phase = usePhase(m);
  const showCase = !minimal && m.kind === 'jail';
  const cards = layout === 'Cards';
  const paper = showCase && cards;
  const secured = phase === 'Closed' || phase === 'Contained';
  const stageColor = paper ? phase === 'Jailbreak' ? '#9d2b26' : secured ? '#215539' : '#814719'
    : phase === 'Jailbreak' ? colors.incident : secured ? habitColors.academy : habitColors.jail;
  const goal = shift.goal(m.id);
  const entry = shift.entry(m.id);
  const { width, fontScale } = useWindowDimensions();
  const tight = width / fontScale < 360;
  const portraitSize = cards ? tight ? 48 : 66 : tight ? 34 : 40;
  const detail = planner.focus?.id === m.id && planner.focus.status === 'paused' ? 'Focus timer paused'
    : minimal && m.kind === 'jail' && m.stage === 'Jailbreak' ? 'Case reopened'
    : entry?.note === 'Rest' ? 'Skipped today'
    : entry?.note === 'Small step' ? 'Started today'
    : m.kind === 'academy' && goal.unit !== 'Check' && entry && achieved(entry)
      ? entry.amount < goal.target ? 'Minimum met' : 'Goal met'
      : names && (cards || minimal) && m.name !== m.habit ? m.name
        : m.kind === 'jail' ? '' : goal.weekly ? goal.weekly + ' days a week' : '';
  return (
    <QuickLog member={m} expanded={expanded} onExpand={onExpand}>
      <HabitProfileButton member={m} size={portraits ? portraitSize : cards ? 42 : 32}
        caseFile={showCase && portraits} card={cards && !minimal}
        label={['Open ' + m.habit + ' profile', detail, showCase && phase].filter(Boolean).join(', ')}
        onPress={() => {
          cue('file');
          router.push({ pathname: '/character', params: { id: m.id } });
        }}>
        <View style={{ flex: 1, minWidth: 0, gap: cards ? 4 : 2 }}>
          {showCase && (
            <View style={[row, { alignSelf: 'flex-start', gap: 4 }, paper && secured && {
              backgroundColor: '#cce4c3', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6,
            }]}>
              {paper && !secured && <Icon name={phase === 'Testing' ? 'target' : 'search'} size={13} color={stageColor} />}
              <Label size={12} weight="heavy" color={stageColor} style={{ flexShrink: 1 }}>{phase}</Label>
            </View>
          )}
          <Label weight="heavy" color={paper ? colors.ink : colors.paper} size={tight ? 14 : cards ? 17 : 16}
            numberOfLines={2}>{m.habit}</Label>
          {unopened ? <Label size={13} weight="bold" color={paper ? '#255478' : colors.blue}>View habit</Label>
            : !!detail && <Label size={tight ? 12 : 13} color={paper ? '#68513c' : !minimal && cards ? '#c4dbd6' : colors.muted}
                numberOfLines={cards ? 2 : 1}>{detail}</Label>}
          <HabitStreak member={m} badge />
        </View>
      </HabitProfileButton>
    </QuickLog>
  );
}

export function Habits() {
  const { group } = useLocalSearchParams<{ group?: string }>();
  const { onDuty } = useSession();
  const onlyJail = onDuty.length > 0 && onDuty.every(m => m.kind === 'jail');
  const kind = group === 'jail' || group === 'academy' ? group : onlyJail ? 'jail' : 'academy';
  return <Roster key={kind} kind={kind} />;
}

function Roster({ kind }: { kind: Member['kind'] }) {
  const theme = usePalette();
  const [expanded, expand] = useState<string>();
  const { appearance, preferences, prefer, preferencesReady, shift, data, connected, roster, active, pins, archiveMember, busy, caseFailure } = useSession();
  const { minimal, names, showXP } = appearance;
  const cards = appearance.layout === 'Cards';
  useJailMissionRevision();
  useDemoRevision();
  const jail = kind === 'jail';
  const area = kind;
  const [filtering, setFiltering] = useState(false);
  const departments = (
    <View style={[row, { gap: 3, backgroundColor: '#081526', borderRadius: 15, padding: 4 }]}>
      {(['jail', 'academy'] as const).map(group => {
        const active = group === kind;
        const color = habitColors[group];
        return (
          <Button key={group} accessibilityState={{ selected: active }}
            onPress={() => router.setParams({ group })}
            style={[row, center, { flex: 1, gap: 5, borderRadius: 11, backgroundColor: active ? theme?.sheet ?? color : 'transparent' }]}>
            <Icon name={group === 'jail' ? 'lock' : 'academy'} size={16} color={active && !theme ? colors.ink : color} />
            <Label weight="heavy" size={14} color={active ? theme?.text ?? colors.ink : colors.muted}>
              {departmentName(group, minimal)}
            </Label>
          </Button>
        );
      })}
    </View>
  );
  const narrow = useWindowDimensions().width < 360;
  const [selected, select] = useState('Any');
  const [sort, setSort] = useState('Default');
  const [managing, manage] = useState(false);
  const [target, confirm] = useState<Member>();
  const department = roster.filter((m) => m.kind === kind);
  const members = department.filter((m) => !m.archived);
  const checkedIn = shift.recorded.filter(m => m.kind === kind);
  const inProgress = jail ? 0 : members.filter(m => {
    const entry = shift.entry(m.id);
    return entry && (entry.amount > 0 || entry.note === 'Small step') && !checkedIn.some(c => c.id === m.id);
  }).length;
  const archived = department.filter((m) => m.archived);
  const leads = data?.leads.filter((lead) => (lead.kind === 'bad') === jail) ?? [];
  const title = departmentName(kind, minimal);
  function showAdded() {
    select('Any');
    setFiltering(false);
    manage(false);
  }
  const dailyFilters = minimal || (!jail && !showXP);
  const filters = dailyFilters ? ['Any', 'Due today', 'Checked in'] : jail ? ['Any', 'At large', 'Contained', 'Closed']
    : connected ? ['Any', 'Ready to train', 'On a streak']
    : ['Any', 'Level 1–3', 'Level 4+'];
  const filter = filters.includes(selected) ? selected : 'Any';
  const tabs = (
    <Segments
      current={filter}
      items={filters}
      area={area}
      onChange={select}
    />
  );
  if (!members.length && !leads.length && !managing) {
    const accent = palette[area].accent;
    return (
      <Screen title="Habits" area={area}>
        {departments}
        <AddHabit kind={kind} onAdded={showAdded} />
        {!!archived.length && (
          <Button style={[center]} onPress={() => manage(true)}>
            <Label color={accent} weight="bold">
              View archive · {archived.length}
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
            <Insignia kind={jail ? 'jail' : 'academy'} size={76} />
          </View>
          <Label weight="heavy" size={24} style={{ textAlign: 'center' }}>
            {minimal ? 'Add your first habit' : filter === 'Any'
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
    if (filter === 'Any') return true;
    if (dailyFilters) {
      const logged = shift.recorded.some((habit) => habit.id === m.id);
      return filter === 'Checked in' ? logged : !logged && shift.watched.some((habit) => habit.id === m.id);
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
  if (sort !== 'Default') {
    visible.sort((a, b) => a.habit.localeCompare(b.habit) * (sort === 'A–Z' ? 1 : -1));
  }
  const lineup = [...visible].sort(
    (a, b) => Number(pins.includes(b.id)) - Number(pins.includes(a.id)),
  );
  const scenery = appearance.backgrounds && (jail ? preferences.jailBackground : preferences.academyBackground);
  const banner = (
    <View
      style={{
        overflow: 'hidden',
        backgroundColor: jail ? '#20273c' : '#103630',
        borderRadius: 20,
        borderWidth: 1,
        borderColor: jail ? '#716050' : '#497d71',
        paddingHorizontal: 15,
        paddingVertical: 8,
        minHeight: 88,
        justifyContent: 'center',
      }}
    >
      <View pointerEvents="none" accessible={false} style={{
        position: 'absolute', right: jail ? 9 : 0, bottom: jail ? 7 : 0, width: 172, height: 128,
        transformOrigin: 'right bottom', transform: [{ scale: narrow ? 0.65 : 0.82 }],
      }}>
        {jail ? <EvidenceBoard /> : <AcademyHall />}
      </View>
      <View style={{ width: '56%', gap: 2, alignItems: 'flex-start' }}>
        <Label weight="heavy" size={narrow ? 19 : 21}>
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
          {inProgress ? [checkedIn.length ? checkedIn.length + ' checked in' : '', inProgress + ' in progress'].filter(Boolean).join(' · ')
            : checkedIn.length + ' checked in today'}
        </Label>
        {!!lineup.length && (
          <View
            style={[
              row,
              {
                gap: 3,
                marginTop: 2,
                backgroundColor: jail ? '#413442' : '#174740',
                borderWidth: 1,
                borderColor: habitColors[area] + '50',
                maxWidth: '100%',
                paddingVertical: 3,
                paddingHorizontal: 8,
                borderRadius: 12,
              },
            ]}
          >
            <Label size={13} weight="heavy" color={habitColors[area]} style={{ flexShrink: 1 }}>
              {jail ? 'Inspect cells' : 'Visit grounds'}
            </Label>
            <Icon name="right" size={14} color={habitColors[area]} />
          </View>
        )}
      </View>
    </View>
  );
  return (
    <HabitListScreen title="Habits" area={area} contentContainerStyle={{ gap: 11 }}>
      {departments}
      {minimal || managing ? null : members.length ? (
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
            accessibilityLabel={managing || filtering ? 'Done' : 'Manage habits, filter, sort and archive'}
            accessibilityState={managing ? undefined : { expanded: filtering }}
            onPress={() => {
              expand(undefined);
              setFiltering(!managing && !filtering);
              manage(false);
            }}
            style={[row, center, { paddingHorizontal: 12, gap: 6, backgroundColor: theme?.sheet ?? '#19283e', borderRadius: 14 }]}>
            <Icon name={managing || filtering ? 'check' : 'settings'} color={managing || filtering ? habitColors[area] : colors.muted} size={17} />
            <Label weight="bold" size={14} color={managing || filtering ? habitColors[area] : colors.muted}>
              {managing || filtering ? 'Done' : 'Manage'}
            </Label>
          </Button>
        )}
      </View>
      {managing ? (
        <>
          {caseFailure && caseFailure.id === 'roster-' + kind && (
            <Label color="#ffaaa6">{caseFailure.text}</Label>
          )}
          {archived.some(m => m.kind === 'jail') && (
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
                        { padding: 9, backgroundColor: palette[area].panel, borderRadius: 16 },
                      ]}
                    >
                      <CasePortrait member={m} size={48} />
                      <View style={{ flex: 1 }}>
                        <Label weight="heavy">{m.habit}</Label>
                        {names && m.name !== m.habit && <Label color={colors.muted} size={13}>{m.name}</Label>}
                      </View>
                      <Button
                        disabled={!!busy}
                        accessibilityLabel={(m.archived ? 'Restore ' : 'Archive ') + m.habit}
                        style={[center, { paddingHorizontal: 5 }]}
                        onPress={() => (m.archived ? archiveMember(m, false) : confirm(m))}
                      >
                        <Label
                          size={14}
                          weight="bold"
                          color={m.archived ? palette[area].accent : '#ffaaa6'}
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
              title={'Archive ' + target.habit + '?'}
              icon="history"
              action="Archive file"
              cancel="Keep on roster"
              disabled={!!busy}
              detail={
                'Removes this file from ' +
                title +
                ' and your calendar. ' +
                (target.kind === 'jail'
                  ? 'Case status stays on file. A confirmed recurrence can still trigger a jailbreak.'
                  : 'Training history stays on file. Practice still counts.') +
                ' Missions stay active. Restore anytime in Archive.'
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
          {filtering && (
            <View style={{ backgroundColor: palette[area].panel, padding: 10, gap: 8, borderRadius: 16 }}>
              <Label size={14} weight="bold" color={colors.muted}>{minimal ? 'Minimal' : 'Detective'} layout</Label>
              <Segments area={area} current={appearance.layout} items={['Cards', 'Compact'] as const}
                onChange={layout => prefer(minimal ? { minimalLayout: layout } : { detectiveLayout: layout })} />
              {(members.length > 1 || filter !== 'Any') && <>
                <Label size={14} weight="bold" color={colors.muted}>Show</Label>
                {tabs}
                <Label size={14} weight="bold" color={colors.muted}>Sort by</Label>
                <Segments area={area} current={sort} onChange={setSort} items={['Default', 'A–Z', 'Z–A']} />
              </>}
              <Button accessibilityLabel="Archive or restore habits" onPress={() => {
                setFiltering(false);
                select('Any');
                manage(true);
              }} style={[row, { paddingHorizontal: 6, gap: 8 }]}>
                <Icon name="archive" color={habitColors[area]} size={18} />
                <Label weight="bold" size={15} style={{ flex: 1 }}>Archive</Label>
                {!!archived.length && <Label size={14} color={colors.muted}>{archived.length}</Label>}
                <Icon name="right" color={colors.muted} size={16} />
              </Button>
            </View>
          )}
          {!filtering && filter !== 'Any' && (
            <Button accessibilityLabel={'Clear filter, ' + filter} onPress={() => select('Any')}
              style={[row, { paddingHorizontal: 12, gap: 8, borderRadius: 13, alignSelf: 'flex-start',
                backgroundColor: theme?.sheet ?? '#18263d' }]}>
              <Label size={14} weight="bold" color={habitColors[area]}>{filter} · {visible.length}</Label>
              <Icon name="close" color={colors.muted} size={15} />
            </Button>
          )}
          {preferencesReady && !preferences.profileHintSeen && visible.length > 0 && !filtering && filter === 'Any' &&
            !visible.some(m => preferences.unopenedProfiles.includes(m.id)) && (
              <View style={{ alignSelf: 'center', backgroundColor: theme?.sheet ?? '#18263d',
                borderRadius: 10, paddingHorizontal: 12, paddingVertical: 6 }}>
                <Label size={13} color={colors.blue} style={{ textAlign: 'center' }}>Tap a habit name to open its profile</Label>
              </View>
            )}
          {[true, false].map((watched) => {
            const group = visible.filter((m) => pins.includes(m.id) === watched);
            if (!group.length) return null;
            return (
              <View key={String(watched)} style={cards ? { gap: 10 } : {
                backgroundColor: minimal ? palette[area].panel : '#242c3d',
                borderWidth: 1, borderColor: '#ffffff20', borderRadius: 16, overflow: 'hidden',
              }}>
                {group.length !== visible.length && (
                  <View style={[row, { gap: 6, paddingHorizontal: 12, paddingVertical: 8,
                    backgroundColor: theme?.well ?? (scenery || cards ? '#142138' : '#07142652'),
                    borderRadius: cards ? 10 : 0,
                    borderBottomColor: '#ffffff15', borderBottomWidth: 1 }]}>
                    {watched && <Icon name="calendar" size={16} color={theme?.dim ?? colors.muted} />}
                    <Label
                      accessibilityRole="header"
                      size={12}
                      weight="heavy"
                      style={{ letterSpacing: 1.2, flexShrink: 1 }}
                      color={theme?.dim ?? colors.muted}
                    >
                      {watched ? 'ON CALENDAR' : minimal ? 'OTHER HABITS' : jail ? 'OTHER SUSPECTS' : 'OTHER RECRUITS'} ·{' '}
                      {group.length}
                    </Label>
                  </View>
                )}
                {group.map((m, i) => (
                  <View key={m.id} style={cards && jail && !minimal && { paddingTop: 6 }}>
                    {cards && jail && !minimal && <View pointerEvents="none" style={{
                      position: 'absolute', top: 0, left: 1, height: 24, width: '36%', borderTopLeftRadius: 12,
                      borderTopRightRadius: 18, backgroundColor: '#e6bd83',
                    }} />}
                    {!cards && i > 0 && <View style={{ height: 1, marginHorizontal: 12, backgroundColor: '#ffffff28' }} />}
                    <MemberLink member={m.kind === 'jail' ? { ...m, stage: stageOf(m) as typeof m.stage } : m}
                      expanded={expanded === m.id} onExpand={next => expand(next ? m.id : undefined)} />
                  </View>
                ))}
              </View>
            );
          })}
          {!!members.length && !visible.length && (
            <Label color={colors.muted} style={{ textAlign: 'center', padding: 14 }}>
              {filter === 'Checked in' ? 'No check-ins yet today.' : filter === 'Due today'
                ? pins.some(id => members.some(m => m.id === id)) ? 'Nothing else due today.' : 'Add a habit to Today from its quick actions.'
                : 'No matches in this group.'}
            </Label>
          )}
        </>
      )}
    </HabitListScreen>
  );
}
