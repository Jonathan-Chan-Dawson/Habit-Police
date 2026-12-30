import { useRef, useState, type ReactNode } from 'react';
import { ScrollView, useWindowDimensions } from 'react-native';
import { View } from '@/components/themed';
import { Portrait } from '@/components/art/portrait';
import { Icon } from '@/components/art/symbols';
import { Button, Label, Screen, center, row } from '@/components/ui';
import { colors, palette } from '@/constants/precinct';
import type { Member } from '@/services/precinct';
import { AskAbout } from '../hq/composer';
import {
  academyPortraitChoices, chooseAcademyPortrait, chooseJailPortrait, jailPortraitChoices, useMemberPortrait,
} from '../jail/mission-state';
import { Recovery } from '../missions/recovery';
import { useSession } from '../session';
import { HabitSettings } from './habit-menu';
import { Identity } from './identity';
import { QuickLog } from './quick-log';
import { Showcase } from './showcase';

const tabs = ['Overview', 'History', 'Missions'] as const;
export type ProfileTab = typeof tabs[number];

function PortraitPicker({ member, close }: { member: Member; close: () => void }) {
  const jail = member.kind === 'jail';
  const selected = useMemberPortrait(member, false);
  const accent = palette[member.kind].accent;
  const portraits = jail ? jailPortraitChoices : academyPortraitChoices;
  return (
    <View style={[row, { justifyContent: 'space-around', flexWrap: 'wrap', gap: 5 }]}>
      {portraits.map(face => (
        <Button
          key={face}
          accessibilityLabel={'Choose ' + face.split('-')[1] + (jail ? ' portrait' : ' recruit portrait')}
          accessibilityState={{ selected: selected === face }}
          onPress={() => {
            if (jail) chooseJailPortrait(member.id, face);
            else chooseAcademyPortrait(member.id, face);
            close();
          }}
          style={[center, {
            borderRadius: 10, overflow: 'hidden', borderWidth: 2,
            borderColor: selected === face ? accent : colors.line,
          }]}
        >
          <Portrait face={face} size={51} />
        </Button>
      ))}
    </View>
  );
}

export function ProfileScreen({ member, tab, choose, children }: {
  member: Member;
  tab: ProfileTab;
  choose: (next: ProfileTab) => void;
  children: ReactNode;
}) {
  const { appearance, connected, setPanel } = useSession();
  const { width, fontScale } = useWindowDimensions();
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [options, show] = useState(false);
  const jail = member.kind === 'jail';
  const theme = palette[member.kind];
  const canChoose = appearance.portraits && !connected && !member.leadId;
  function toggle() {
    scroll.current?.scrollTo({ y: 0, animated: false });
    show(!options);
  }
  return (
    <Screen
      title={appearance.minimal ? 'Habit details' : jail ? 'Case file' : 'Recruit profile'}
      area={member.kind} back scrollRef={scroll} stickyHeaderIndices={[1]}
      headerAction={
        <Button accessibilityLabel="Habit options" accessibilityState={{ expanded: options }}
          onPress={toggle} style={[center, { width: 44 }]}>
          <Icon name={options ? 'close' : 'more'} size={24} />
        </Button>
      }
    >
      <View style={{ gap: 10 }}>
        <Identity member={member} edit={canChoose ? toggle : undefined} />
        {options && (
          <View style={{ backgroundColor: theme.panel, borderRadius: 16, gap: 10, padding: 12 }}>
            {!member.archived && <HabitSettings member={member} />}
            {canChoose && <PortraitPicker member={member} close={() => show(false)} />}
            <View style={[row, { flexWrap: 'wrap' }]}>
              {appearance.portraits && <Showcase member={member} />}
              <Button style={[center, row, { flex: 1 }]} onPress={() => setPanel('Missions')}>
                <Icon name="missions" color={colors.blue} size={17} />
                <Label color={colors.blue} style={{ flexShrink: 1 }} weight="bold" size={14}>Dispatch</Label>
              </Button>
            </View>
          </View>
        )}
      </View>
      <View accessibilityRole="tablist" style={[row, {
        gap: 3, backgroundColor: '#0c1626', borderRadius: 16, borderWidth: 1, borderColor: colors.line, padding: 4,
      }]}>
        {tabs.map(item => (
          <Button key={item} accessibilityRole="tab" accessibilityState={{ selected: tab === item }}
            style={[center, { flex: 1, backgroundColor: item === tab ? theme.accent : 'transparent', borderRadius: 11 }]}
            onPress={() => { show(false); choose(item); }}>
            <Label weight="heavy" size={width / fontScale < 365 ? 13 : 15} color={item === tab ? colors.ink : colors.muted}>
              {item}
            </Label>
          </Button>
        ))}
      </View>
      {tab === 'Overview' && !member.archived && <QuickLog member={member} profile />}
      {children}
      <AskAbout member={member} tab={tab} compact />
      {tab === 'Overview' && member.kind === 'jail' && <Recovery suspect={member} compact />}
    </Screen>
  );
}
