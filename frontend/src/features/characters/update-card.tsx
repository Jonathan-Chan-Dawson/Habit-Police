import { Animated, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { CasePortrait } from './identity';
import { Label, center } from '@/components/ui';
import { colors, palette } from '@/constants/precinct';
import { useRevealScale } from '../academy/rank';
import type { Member, Update } from '@/services/precinct';

const titles = {
  contained: 'CONTAINED',
  closed: 'CASE CLOSED',
  jailbreak: 'JAILBREAK!',
  rank_up: 'PROMOTED',
  arrival: 'ON THE FORCE',
  wanted: 'NEW SUSPECT',
};

// Keep the result readable after the entrance, including with motion disabled.
export function Spotlight({
  member,
  event,
  motion,
}: {
  member: Member;
  event: keyof typeof titles;
  motion: boolean;
}) {
  const scale = useRevealScale(motion);
  const alarm = event === 'jailbreak';
  const accent = alarm ? '#ff906e' : event === 'wanted' ? colors.gold : palette.academy.accent;
  const detail =
    event === 'rank_up' && member.kind === 'academy' && member.source === 'server'
      ? member.rank
      : member.habit;
  return (
    <View style={[center, { gap: 3, width: '100%' }]} accessibilityLiveRegion="polite">
      <View
        style={[
          center,
          {
            height: 164,
            width: '100%',
            overflow: 'hidden',
            borderRadius: 22,
            backgroundColor: alarm ? '#381f32' : member.kind === 'academy' ? '#103532' : '#1f314c',
          },
        ]}
      >
        <View style={{ position: 'absolute', inset: 0 }}>
          <Svg
            width="100%"
            height="100%"
            viewBox="0 0 340 164"
            preserveAspectRatio="xMidYMid slice"
          >
            {Array.from({ length: 18 }, (_, i) => (
              <Path
                key={i}
                transform={`rotate(${i * 20} 170 77)`}
                d="M170 77 L150 -180 H194 Z"
                fill={accent}
                opacity={0.1}
              />
            ))}
            {[66, 82].map((r) => (
              <Circle
                key={r}
                cx={170}
                cy={77}
                r={r}
                stroke={accent}
                strokeWidth={2}
                opacity={0.36}
                fill="none"
              />
            ))}
            {alarm ? (
              Array.from({ length: 24 }, (_, i) => (
                <Path
                  key={i}
                  d="M0 0h10l-7 9h-10zM0 155h10l-7 9h-10z"
                  transform={`translate(${i * 16} 0)`}
                  fill={accent}
                />
              ))
            ) : (
              <Path
                fill={colors.gold}
                d="M63 34l4 12 9 4-9 4-4 12-4-12-9-4 9-4z M276 62l5 15 10 4-10 4-5 15-5-15-10-4 10-4z M89 92l3 7 6 3-6 3-3 7-3-7-6-3 6-3z"
              />
            )}
          </Svg>
        </View>
        <Animated.View style={[center, { transform: [{ scale }] }]}>
          <View style={{ transform: [{ rotate: alarm ? '6deg' : '-4deg' }] }}>
            <CasePortrait member={member} size={116} />
          </View>
          <View
            style={{
              marginTop: -14,
              backgroundColor: accent,
              paddingHorizontal: 20,
              paddingVertical: 3,
              borderRadius: 5,
              transform: [{ rotate: '-3deg' }],
            }}
          >
            <Label weight="heavy" size={20} color={colors.ink} style={{ letterSpacing: 2 }}>
              {titles[event]}
            </Label>
          </View>
        </Animated.View>
      </View>
      <Label weight="heavy" size={20} style={{ textAlign: 'center' }}>
        {member.name}
      </Label>
      <Label weight="bold" color={accent} size={14}>
        {detail}
      </Label>
    </View>
  );
}
export function UpdateCard({ update, motion }: { update: Update; motion: boolean }) {
  return <Spotlight member={update.member} event={update.event} motion={motion} />;
}
