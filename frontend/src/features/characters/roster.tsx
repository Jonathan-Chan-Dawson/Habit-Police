import { linked } from '@/services/attempt';
import { MissionLibrary } from '../missions/mission-card';
import { AskAbout } from '@/features/hq/composer';
import { CasePortrait, Identity } from './identity';
import { Portrait } from '@/components/art/portrait';
import { Icon, Insignia } from '@/components/art/symbols';
import { Button, ConfirmDialog, Label, Screen, Segments, center, row } from '@/components/ui';
import { colors, palette } from '@/constants/precinct';
import type { Member, Recruit } from '@/services/precinct';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { AddHabit } from './add-habit';

import { currentLevel, useDemoRevision, useDemoProgress } from '../academy/demo-progress';
import { RankLine, InsigniaPatch, demoRank } from '../academy/rank';
import { RecruitDetails } from '../academy/recruit-details';
import { LeadCard } from './lead-card';
import { LiveCaseFile, RecruitFile } from './dossier';
import { useSession } from '../session';
import { CaseFile } from '../jail/case-file';
import {
  academyPortraitChoices,
  chooseAcademyPortrait,
  ensureAcademyPortrait,
  getAcademyPortrait,
  ensureJailPortrait,
  getJailCaseStage,
  getJailPortrait,
  useJailMissionRevision,
} from '../jail/mission-state';

function DemoLevel({ member: m }: { member: Extract<Recruit, { source: 'demo' }> }) {
  const { level, xp } = useDemoProgress(m.id, m);
  return (
    <View style={{ gap: 5, width: '100%', maxWidth: 250 }}>
      <View style={[row, { justifyContent: 'space-between', flexWrap: 'wrap', gap: 3 }]}>
        <View style={[row, { gap: 4 }]}>
          <InsigniaPatch rank={demoRank(level)} />
          <Label size={13} color={colors.gold} weight="bold">
            Level {level}
          </Label>
        </View>
        <Label size={12} color={colors.muted}>
          {xp} XP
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
    const color =
      currentStage === 'Jailbreak'
        ? '#ffac91'
        : currentStage === 'Contained'
          ? '#E7B45A'
          : currentStage === 'Closed'
            ? '#63D7AB'
            : colors.gold;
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
export function MemberLink({
  member: m,
  stage,
  portrait,
}: {
  member: Member;
  stage?: string;
  portrait?: Member['portrait'];
}) {
  const { pins, setPins, cue, busy, caseFailure, logPractice, testDays } = useSession();
  const [checking, check] = useState(false);
  const day = new Date();
  day.setDate(day.getDate() + testDays);
  const practiced =
    m.kind === 'academy' &&
    m.source === 'server' &&
    m.lastPractice ===
      [
        day.getFullYear(),
        String(day.getMonth() + 1).padStart(2, '0'),
        String(day.getDate()).padStart(2, '0'),
      ].join('-');
  const pinned = pins.includes(m.id);
  const pin = (
    <Button
      accessibilityLabel={pinned ? 'Remove ' + m.name + ' from Watchlist' : 'Watch ' + m.name}
      accessibilityHint="Keep at the top for this session"
      accessibilityState={{ selected: pinned }}
      style={[
        center,
        {
          position: 'absolute',
          right: 4,
          top: 6,
          width: 44,
          borderRadius: 22,
          backgroundColor: pinned
            ? m.kind === 'jail' && m.leadId
              ? colors.ink
              : '#ffcd5d26'
            : 'transparent',
        },
      ]}
      onPress={() => {
        cue(pinned ? 'tick' : 'watch');
        setPins((old) => (pinned ? old.filter((id) => id !== m.id) : [...old, m.id]));
      }}
    >
      <Icon
        name="watch"
        size={19}
        color={pinned ? colors.gold : m.kind === 'jail' && m.leadId ? colors.ink : colors.muted}
      />
    </Button>
  );
  function openFile() {
    cue('file');
    router.push({ pathname: '/character', params: { id: m.id } });
  }
  if (m.kind === 'jail' && m.leadId)
    return (
      <View style={pinned && { borderRadius: 20, borderColor: colors.gold, borderWidth: 1 }}>
        <Button onPress={openFile}>
          <Identity member={m} compact />
        </Button>
        {pin}
      </View>
    );
  const theme = palette[m.kind];
  return (
    <View>
      <Button
        onPress={openFile}
        style={[
          row,
          {
            paddingHorizontal: 12,
            paddingVertical: 8,
            borderRadius: 20,
            backgroundColor: theme.panel,
            borderWidth: 1,
            borderColor: pinned ? '#ffcd5db0' : colors.line,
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
              width: 82,
              height: 84,
              overflow: 'hidden',
            },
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
          <Portrait face={portrait ?? m.portrait} />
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
        <View style={{ width: 22 }} />
      </Button>
      {pin}
      {m.kind === 'academy' && m.source === 'server' && !m.archived && (
        <>
          <Button
            disabled={practiced || !!busy}
            style={[row, center, { backgroundColor: '#183c39', borderRadius: 14 }]}
            onPress={() => check(true)}
          >
            <Icon name={practiced ? 'check' : 'missions'} color={theme.accent} size={16} />
            <Label weight="heavy" size={14} color={theme.accent}>
              {practiced ? 'Practiced today' : 'Log practice · +25 XP'}
            </Label>
          </Button>
          {caseFailure?.id === m.id && <Label color={colors.gold}>{caseFailure.text}</Label>}
          {checking && (
            <ConfirmDialog
              title={'Practiced ' + m.habit + '?'}
              detail="Files one practice report for today. The same day only counts once."
              action="Log practice"
              icon="check"
              cancel="Not yet"
              onCancel={() => check(false)}
              onConfirm={async () => {
                check(false);
                await logPractice(m.id);
              }}
            />
          )}
        </>
      )}
    </View>
  );
}
export function Roster({ kind }: { kind: Member['kind'] }) {
  const { data, connected, roster, active, pins, archiveMember, busy, caseFailure } = useSession();
  useJailMissionRevision();
  useDemoRevision();
  const jail = kind === 'jail';
  const [filter, select] = useState('All');
  const [managing, manage] = useState(false);
  const [target, confirm] = useState<Member>();
  const department = roster.filter((m) => m.kind === kind);
  const members = department.filter((m) => !m.archived);
  const archived = department.filter((m) => m.archived);
  const leads = data?.leads.filter((lead) => (lead.kind === 'bad') === jail) ?? [];
  const title = jail ? 'Jail' : 'Academy';
  const tabs = (
    <Segments
      current={filter}
      items={
        jail
          ? ['All', 'Investigating', 'Contained', 'Closed']
          : connected
            ? ['All', 'Ready to train', 'On a streak']
            : ['All', 'Level 1–3', 'Level 4+']
      }
      area={kind}
      onChange={select}
    />
  );
  if (!members.length && !leads.length && !managing) {
    const accent = palette[kind].accent;
    return (
      <Screen title={title} area={kind}>
        <AddHabit kind={kind} />
        {tabs}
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
            {filter === 'All'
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
            {jail
              ? 'Report a habit you want to break. Bean will look for a pattern.'
              : 'Tell Bean what you practiced. Repeat reports help recruit a new officer.'}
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
  const visible = members.filter(
    (m) =>
      filter === 'All' ||
      (m.kind === 'jail'
        ? filter === 'Investigating'
          ? ['Investigating', 'Jailbreak'].includes(stageOf(m))
          : stageOf(m) === filter
        : m.source === 'server'
          ? filter === 'Ready to train'
            ? active.some((t) => linked(t, m.id))
            : m.streak > 0
          : filter === (currentLevel(m.id, m.level) >= 4 ? 'Level 4+' : 'Level 1–3')),
  );
  return (
    <Screen title={title} area={kind} contentContainerStyle={{ gap: 11 }}>
      <View style={[row, { paddingVertical: 8 }]}>
        <Insignia kind={kind} size={50} />
        <View style={{ flex: 1 }}>
          <Label
            weight="bold"
            size={12}
            color={palette[kind].accent}
            style={{ letterSpacing: 1.5 }}
          >
            {connected ? 'CURRENT ROSTER' : 'DEMO ROSTER'}
          </Label>
          <Label weight="heavy" size={25}>
            {members.length} {jail ? 'suspect' : 'recruit'}
            {members.length === 1 ? '' : 's'}
          </Label>
        </View>
        {!!department.length && (
          <Button
            style={[center, { paddingHorizontal: 8 }]}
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
      <AddHabit kind={kind} />
      {managing ? (
        <>
          {caseFailure?.id === 'roster-' + kind && (
            <Label color="#ffaaa6">{caseFailure.text}</Label>
          )}
          {[members, archived].map(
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
                        <Label weight="heavy">{m.name}</Label>
                        <Label color={colors.muted} size={13}>
                          {m.habit}
                        </Label>
                      </View>
                      <Button
                        disabled={!!busy}
                        accessibilityLabel={(m.archived ? 'Restore ' : 'Archive ') + m.name}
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
              title={'Archive ' + target.name + '?'}
              icon="history"
              action="Archive file"
              cancel="Keep on roster"
              disabled={!!busy}
              detail={
                'Removes this file from ' +
                title +
                ' and your Watchlist. ' +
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
                    {watched && <Icon name="watch" size={16} color={colors.gold} />}
                    <Label
                      accessibilityRole="header"
                      size={12}
                      weight="heavy"
                      style={{ letterSpacing: 1.2 }}
                      color={watched ? colors.gold : colors.muted}
                    >
                      {watched ? 'WATCHLIST' : jail ? 'OTHER SUSPECTS' : 'OTHER RECRUITS'} ·{' '}
                      {group.length}
                    </Label>
                    <View style={{ flex: 1, height: 1, backgroundColor: colors.line }} />
                  </View>
                )}
                {group.map((m) => (
                  <MemberLink
                    key={m.id}
                    member={m}
                    stage={m.kind === 'jail' ? stageOf(m) : undefined}
                    portrait={
                      connected
                        ? m.portrait
                        : m.kind === 'jail'
                          ? getJailPortrait(m.id, m.portrait)
                          : getAcademyPortrait(m.id, m.portrait)
                    }
                  />
                ))}
              </View>
            );
          })}
          {!!members.length && !visible.length && <Label>No matches in this group.</Label>}
        </>
      )}
    </Screen>
  );
}

export function CharacterProfile() {
  const { id, tab } = useLocalSearchParams<{ id: string; tab?: string }>();
  const { connected, roster, cue } = useSession();
  useJailMissionRevision();
  const [section, choose] = useState<'Overview' | 'Service Record' | 'Training'>(
    tab === 'missions' || tab === 'training'
      ? 'Training'
      : tab === 'service record'
        ? 'Service Record'
        : 'Overview',
  );
  const [showPortraitChoices, setShowPortraitChoices] = useState(false);
  const m = roster.find((m) => m.id === id);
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
  const academyPortrait = connected ? m.portrait : getAcademyPortrait(m.id, m.portrait);
  return (
    <Screen title="Recruit profile" area="academy" back stickyHeaderIndices={[1]}>
      <View style={[row, { padding: 12, backgroundColor: theme.panel, borderRadius: 20 }]}>
        <Button
          accessibilityLabel="Choose recruit portrait"
          disabled={connected}
          onPress={() => setShowPortraitChoices((v) => !v)}
        >
          <Portrait face={academyPortrait} size={90} />
        </Button>
        <View style={{ flex: 1, gap: 4 }}>
          <Label color={theme.accent} size={12} weight="heavy">
            {m.source === 'server'
              ? m.rank.toUpperCase()
              : 'TRAINING · ' +
                demoRank(currentLevel(m.id, m.level)).toUpperCase() +
                ' · LV ' +
                currentLevel(m.id, m.level)}{' '}
            · AC-{m.id.slice(-6).toUpperCase()}
          </Label>
          <Label weight="heavy" size={21}>
            {m.name}
          </Label>
          <Label color={colors.muted}>{m.habit}</Label>
          <AskAbout member={m} tab={section} compact />
        </View>
      </View>
      <View style={{ backgroundColor: theme.bg }}>
        <Segments
          area="academy"
          items={['Overview', 'Service Record', 'Training'] as const}
          current={section}
          onChange={choose}
        />
      </View>
      {showPortraitChoices ? (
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
          <Label size={21} weight="heavy" color={theme.accent}>
            {m.source === 'demo' ? m.ability : 'Field skill'}
          </Label>
          <Label size={17} style={{ lineHeight: 25 }}>
            {m.tip || m.habit}
          </Label>
          <Button
            style={[center, { backgroundColor: theme.accent, borderRadius: 15, minHeight: 50 }]}
            onPress={() => {
              cue('tick');
              choose('Training');
            }}
          >
            <Label weight="heavy" color={colors.ink}>
              Deploy · View training
            </Label>
          </Button>
          <Label color={colors.muted}>“{m.quote}”</Label>
          {connected && <RecruitDetails member={m} />}
        </>
      ) : connected ? (
        <RecruitFile key={m.id} member={m} training={section === 'Training'} />
      ) : section === 'Training' ? (
        <>
          <MissionLibrary member={m} />
          <RecruitDetails member={m} />
        </>
      ) : (
        <>
          <Label weight="heavy" size={18}>
            Practice record
          </Label>
          <Progress member={m} />
          <Label color={colors.muted}>
            Demo · Log practice in Training once a day. XP lasts for this session.
          </Label>
        </>
      )}
    </Screen>
  );
}
