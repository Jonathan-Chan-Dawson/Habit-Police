import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from '@/components/themed';
import { Icon } from '@/components/art/symbols';
import { Label, Screen, row } from '@/components/ui';
import { colors, palette } from '@/constants/precinct';
import type { Recruit } from '@/services/precinct';
import { activeStreak, useDemoProgress } from '../academy/demo-progress';
import { achieved, unitName } from '../agenda/model';
import { RankLine } from '../academy/rank';
import { RecruitDetails } from '../academy/recruit-details';
import { CaseFile } from '../jail/case-file';
import { ensureAcademyPortrait } from '../jail/mission-state';
import { MissionLibrary } from '../missions/mission-library';
import { useSession } from '../session';
import { LiveCaseFile, RecruitFile } from './dossier';
import { ProfileScreen, type ProfileTab } from './profile-screen';

// Preserve links from older reports, Dispatch and the return shortcut in HQ.
function profileTab(tab?: string): ProfileTab {
  if (tab === 'missions' || tab === 'training') return 'Missions';
  if (tab === 'history' || tab === 'evidence' || tab === 'service record') return 'History';
  return 'Overview';
}

export function CharacterProfile() {
  const { id, tab } = useLocalSearchParams<{ id: string; tab?: string }>();
  const { connected, roster, preferencesReady, prefer, preferences } = useSession();
  const member = roster.find(m => m.id === id);
  const initial = profileTab(tab);
  const { profileHintSeen, unopenedProfiles } = preferences;
  useEffect(() => {
    if (!member || !preferencesReady || (profileHintSeen && !unopenedProfiles.includes(member.id))) return;
    prefer({ profileHintSeen: true, unopenedProfiles: unopenedProfiles.filter(key => key !== member.id) });
  }, [member, preferencesReady, profileHintSeen, unopenedProfiles, prefer]);
  if (!member) return (
    <Screen title="Profile" back>
      <Label>Character unavailable.</Label>
    </Screen>
  );
  if (member.kind === 'jail') {
    const File = connected || member.leadId ? LiveCaseFile : CaseFile;
    return <File key={member.id} suspect={member} initial={initial} />;
  }
  if (!connected) ensureAcademyPortrait(member.id, member.portrait);
  return <RecruitProfile key={member.id} member={member} initial={initial} />;
}

function Tip({ member, streak }: { member: Recruit; streak: number }) {
  const { appearance } = useSession();
  const heading = !appearance.minimal && appearance.showXP && streak > 0
    ? streak + '-day streak' : 'Practice tip';
  return (
    <View style={{ padding: 4, gap: 7 }}>
      <View style={row}>
        <Icon name="idea" color={colors.gold} size={21} />
        <Label color={colors.gold} size={19} weight="heavy">{heading}</Label>
      </View>
      <Label size={17}>{member.tip || 'Try a smaller version to get started.'}</Label>
    </View>
  );
}

function DemoTip({ member }: { member: Extract<Recruit, { source: 'demo' }> }) {
  const progress = useDemoProgress(member.id, member);
  return <Tip member={member} streak={activeStreak(progress)} />;
}

function RecruitProfile({ member, initial }: { member: Recruit; initial: ProfileTab }) {
  const [tab, choose] = useState(initial);
  const { connected, appearance: { minimal, showXP }, shift } = useSession();
  const today = shift.entry(member.id);
  const started = today && !achieved(today) && today.note !== 'Rest' && (today.amount > 0 || today.note === 'Small step');
  return (
    <ProfileScreen member={member} tab={tab} choose={choose}>
      {tab === 'Overview' ? (
        member.source === 'demo' ? <DemoTip member={member} /> : <Tip member={member} streak={member.streak} />
      ) : tab === 'History' ? (
        <>
          <Label weight="heavy" size={18}>
            Practice record{!minimal && ' · AC-' + member.id.slice(-6).toUpperCase()}
          </Label>
          {started && <Label color={colors.blue}>Today · {today.amount > 0 && today.goal.unit !== 'Check'
            ? today.amount + ' of ' + today.goal.target + ' ' + unitName(today.goal, today.goal.target)
            : 'Small step'}</Label>}
          <Label color={palette.academy.accent}>Days you met your goal this week · {shift.week(member.id)}</Label>
          {showXP && member.source === 'server' && <RankLine member={member} />}
          {showXP && <RecruitDetails member={member} />}
          {!minimal && member.source === 'demo' && <Label weight="bold">{member.ability}</Label>}
          {!minimal && !!member.quote && <Label color={colors.muted}>“{member.quote}”</Label>}
          {connected && <RecruitFile member={member} training={false} />}
        </>
      ) : connected ? <RecruitFile member={member} training /> : <MissionLibrary member={member} />}
    </ProfileScreen>
  );
}
