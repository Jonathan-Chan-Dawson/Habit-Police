import { useEffect, useState } from 'react';
import { Animated, Image, Platform, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Insignia } from '@/components/art/symbols';
import { Label, center, row } from '@/components/ui';
import { colors, palette } from '@/constants/precinct';
import type { Rank, Recruit } from '@/services/precinct';

const stripes: Record<Rank, number> = { Recruit: 0, Private: 1, Corporal: 2, Sergeant: 3 };

// Cosmetic demo bands only. Connected profiles always display their API rank.
export function demoRank(level: number): Rank {
  return level >= 7 ? 'Sergeant' : level >= 5 ? 'Corporal' : level >= 3 ? 'Private' : 'Recruit';
}
export function InsigniaPatch({ rank }: { rank: Rank }) {
  return (
    <Svg width={18} height={20} viewBox="0 0 18 20">
      <Path d="M1 3L9 0L17 3V13L9 20L1 13Z" fill="#553f25" />
      {Array.from({ length: stripes[rank] }, (_, i) => (
        <Path
          key={i}
          transform={`translate(0 ${i * 4})`}
          d="M3 6L9 3L15 6V9L9 6L3 9Z"
          fill={colors.gold}
        />
      ))}
      {rank === 'Recruit' && (
        <Path d="M9 4L11 8L15 8L12 11L13 15L9 13L5 15L6 11L3 8L7 8Z" fill={colors.gold} />
      )}
    </Svg>
  );
}

// Adapted from academy-page's RecruitCard. Rank survives a broken streak.
export function RankLine({ member }: { member: Extract<Recruit, { source: 'server' }> }) {
  const { rank, streak } = member;
  const streakText = streak === 0 ? 'No streak' : streak === 1 ? 'Day 1' : streak + '-day streak';
  return (
    <View style={[row, { gap: 7, flexWrap: 'wrap' }]}>
      <View style={[row, { gap: 4 }]}>
        <InsigniaPatch rank={rank} />
        <Label weight="bold" size={13} color={colors.gold}>
          {rank}
        </Label>
      </View>
      <Label weight="bold" size={13} color={palette.academy.accent}>
        {streakText}
      </Label>
    </View>
  );
}

// Reuse the teammate's spring inside the reply instead of presenting a second modal.
export function useRevealScale(motion: boolean) {
  const [scale] = useState(() => new Animated.Value(motion ? 0.8 : 1));
  useEffect(() => {
    if (!motion) {
      scale.setValue(1);
      return;
    }
    const animation = Animated.spring(scale, {
      toValue: 1,
      friction: 5,
      useNativeDriver: Platform.OS !== 'web',
    });
    animation.start();
    return () => animation.stop();
  }, [scale, motion]);
  return scale;
}
export function Promotion({
  member,
  motion,
}: {
  member: Extract<Recruit, { source: 'server' }>;
  motion: boolean;
}) {
  const scale = useRevealScale(motion);
  return (
    <Animated.View
      style={[
        row,
        {
          transform: [{ scale }],
          padding: 14,
          borderRadius: 16,
          backgroundColor: palette.academy.panel,
        },
      ]}
    >
      <Insignia kind="academy" />
      <View style={{ flex: 1 }}>
        <Label size={12} weight="heavy" color={colors.gold}>
          RANK UP
        </Label>
        <Label weight="heavy">
          {member.name} · {member.rank}
        </Label>
      </View>
    </Animated.View>
  );
}
export function EmptyAcademy() {
  return (
    <View style={[center, { paddingVertical: 34, gap: 12 }]}>
      <Image
        accessibilityLabel="Academy officer"
        source={require('@/assets/images/officer.png')}
        resizeMode="contain"
        style={{ width: 106, height: 144 }}
      />
      <Label weight="heavy" size={22}>
        Ready for the first recruit
      </Label>
      <Label style={{ textAlign: 'center', maxWidth: 290 }} color={colors.muted}>
        Report the habits you’re practicing at HQ. Recruits will appear here as they join.
      </Label>
    </View>
  );
}
