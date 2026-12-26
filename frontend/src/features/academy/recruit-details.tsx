import { useEffect, useState, type ReactNode } from 'react';
import { Animated, View } from 'react-native';

import { Label, row } from '@/components/ui';
import { colors, palette } from '@/constants/precinct';
import { QuickLog } from '../characters/quick-log';
import { useDemoProgress } from './demo-progress';
import { useSession } from '@/features/session';
import type { Recruit } from '@/services/precinct';
import { nextRank } from './rank';

type ServerRecruit = Extract<Recruit, { source: 'server' }>;
type DemoRecruit = Extract<Recruit, { source: 'demo' }>;

function Panel({ title, children }: { title: string; children: ReactNode }) {
  const theme = palette.academy;
  return (
    <View style={{ padding: 20, borderRadius: 18, backgroundColor: theme.panel, gap: 8 }}>
      <Label size={18} weight="heavy" color={theme.accent}>
        {title}
      </Label>
      {children}
    </View>
  );
}

export function RecruitDetails({ member }: { member: Recruit }) {
  return member.source === 'server' ? (
    <RankProgress member={member} />
  ) : (
    <DemoPractice member={member} />
  );
}

function RankProgress({ member }: { member: ServerRecruit }) {
  const next = nextRank[member.rank];
  return (
    <Panel title="Next rank">
      <Label>
        {next
          ? `Report a ${next.days}-day streak to become ${next.rank}.`
          : 'Top rank reached. Great work, Officer!'}
      </Label>
      <Label size={13} color={colors.muted}>
        Rank stays even if a streak breaks. Reports at HQ count toward the streak.
      </Label>
    </Panel>
  );
}

function DemoPractice({ member }: { member: DemoRecruit }) {
  const { motion } = useSession();
  const theme = palette.academy;
  const { level, xp } = useDemoProgress(member.id, member);
  const [fill] = useState(() => new Animated.Value(xp));

  useEffect(() => {
    // The bar glides to its new value unless the user prefers reduced motion.
    Animated.timing(fill, {
      toValue: xp,
      duration: motion ? 450 : 0,
      useNativeDriver: false,
    }).start();
  }, [xp, motion, fill]);

  return (
    <Panel title="Practice session">
      <View style={[row, { justifyContent: 'space-between' }]}>
        <Label weight="bold" color={colors.gold}>
          Level {level}
        </Label>
        <Label size={13} color={colors.muted}>
          {xp}/100 XP
        </Label>
      </View>
      <View style={{ backgroundColor: '#102724', height: 8, borderRadius: 8, overflow: 'hidden' }}>
        <Animated.View
          style={{
            backgroundColor: theme.accent,
            height: 8,
            borderRadius: 8,
            width: fill.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] }),
          }}
        />
      </View>
      <QuickLog member={member} />
      <Label size={12} color={colors.muted}>
        Demo only. Progress resets when the app reloads.
      </Label>
    </Panel>
  );
}
