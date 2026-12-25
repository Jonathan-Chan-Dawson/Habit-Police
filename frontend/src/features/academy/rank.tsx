import { useEffect, useState } from 'react';
import { Animated, Image, Platform, View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { Insignia } from '@/components/art/symbols';
import { Label, center, row } from '@/components/ui';
import { colors, palette } from '@/constants/precinct';
import type { Rank, Recruit } from '@/services/precinct';

const stripes: Record<Rank, number> = { Recruit: 0, Private: 1, Corporal: 2, Sergeant: 3 };

// Display targets from backend/app/rules.py. Only the server awards live ranks.
export const nextRank: Partial<Record<Rank, { rank: Rank; days: number }>> = {
  Recruit: { rank: 'Private', days: 3 },
  Private: { rank: 'Corporal', days: 5 },
  Corporal: { rank: 'Sergeant', days: 7 },
};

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

export function Streak({ days }: { days: number }) {
  return (
    <View
      style={[
        row,
        {
          gap: 4,
          backgroundColor: days ? '#48291f' : '#122e2b',
          paddingHorizontal: 8,
          paddingVertical: 3,
          borderRadius: 14,
          alignSelf: 'flex-start',
        },
      ]}
    >
      <Svg width={16} height={19} viewBox="0 0 24 28">
        <Path
          fill={days ? '#ff7135' : '#678680'}
          d="M10 1C20 5 16 11 19 12Q21 10 21 8C28 22 18 27 12 27S-2 22 3 11Q4 15 7 15C5 10 14 8 10 1Z"
        />
        <Path
          fill={days ? '#ffcf47' : '#9cb8ae'}
          d="M13 9C21 18 18 26 12 26C7 26 4 21 8 16L9 19Q14 15 13 9Z"
        />
        {!!days && <Path fill="#fff4be" d="M13 18Q18 26 12 26Q7 25 13 18Z" />}
      </Svg>
      <Label weight="heavy" size={12} color={days ? '#ffca83' : '#bed3cc'}>
        {days ? days + '-day streak' : 'No streak'}
      </Label>
    </View>
  );
}

// A small precinct skyline sits behind the roster heading, clear of the controls.
export function AcademyHall() {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', right: -8, bottom: 0 }}>
      <Svg width={172} height={128} viewBox="0 0 172 128">
        <Circle cx="109" cy="73" r="54" fill="#396e60" />
        <Circle cx="109" cy="73" r="45" fill="#f6b962" />
        <Path d="M66 61H152M74 46H143M64 71H155" stroke="#ffd890" strokeWidth={4} />
        <Path fill="#356660" d="M9 128V89H23V71H39V85H46V55H59V87H132V62H145V75H159V50H172V128Z" />
        <Path d="M93 46V9" stroke="#ffdf94" strokeWidth={2} />
        <Path d="M94 10Q107 5 120 13L113 19L119 25Q105 18 94 24Z" fill="#ee7451" />
        <G stroke="#102e34" strokeWidth={3} strokeLinejoin="round">
          <Path d="M32 128V79H151V128" fill="#bd7948" />
          <Path d="M29 80L39 68H142L155 80Z" fill="#244454" />
          <Path d="M55 128V69H131V128" fill="#ffdb92" />
          <Path d="M48 72L93 39L138 72Z" fill="#28505c" strokeWidth={5} />
          <Path d="M48 67L93 35L138 67" fill="none" stroke="#ffcd73" />
          <Path d="M81 122V99A12 12 0 0 1 105 99V122" fill="#163743" />
          <Path d="M54 76H132M53 116H133M46 122H140" stroke="#754635" />
        </G>
        {[39, 62, 112, 136].map((x) => (
          <G key={x}>
            <Rect x={x} y={86} width={11} height={23} rx={2} fill="#193c47" />
            <Path d={`M${x + 3} 90h5v8h-5Z`} fill="#ffbc5b" />
          </G>
        ))}
        <Path
          d="M93 47L105 52V60Q104 68 93 72Q82 68 81 60V52Z"
          fill="#ffbf47"
          stroke="#172e36"
          strokeWidth={2}
        />
        <Path d="M93 51L96 56L101 57L97 61L98 66L93 63L88 66L89 61L85 57L90 56Z" fill="#663d2c" />
        {[16, 33, 150, 165].map((x, i) => (
          <Path
            key={x}
            fill={i % 2 ? '#123c37' : '#206052'}
            d={`M${x - 17} 128l10 -19h-6l13 -${i % 2 ? 21 : 32} 13 ${i % 2 ? 21 : 32}h-6l10 19Z`}
          />
        ))}
      </Svg>
    </View>
  );
}

// Adapted from academy-page's RecruitCard. Rank survives a broken streak.
export function RankLine({ member }: { member: Extract<Recruit, { source: 'server' }> }) {
  const { rank, streak } = member;
  const next = nextRank[rank];
  return (
    <View style={{ gap: 5 }}>
      <View style={[row, { gap: 5, flexWrap: 'wrap', justifyContent: 'space-between' }]}>
        <View style={[row, { gap: 4 }]}>
          <InsigniaPatch rank={rank} />
          <Label weight="bold" size={13} color={colors.gold}>
            {rank}
          </Label>
        </View>
        <Streak days={streak} />
      </View>
      {next && (
        <View style={[row, { gap: 4, flexWrap: 'wrap' }]}>
          <View style={[row, { gap: 3, flex: 1, minWidth: 60 }]}>
            {Array.from({ length: next.days }, (_, index) => (
              <View
                key={index}
                style={{
                  flex: 1,
                  height: 6,
                  borderRadius: 3,
                  backgroundColor: index < streak ? palette.academy.accent : '#102724',
                }}
              />
            ))}
          </View>
          <Label size={12} color="#b7e2d6">
            {next.rank} · {next.days} days
          </Label>
        </View>
      )}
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
