import { HabitBadge, habitIndex } from './habits';
import { Officer } from '@/components/art/officer';
import { useSession } from '../session';
import { useState, useEffect } from 'react';
import { Animated, Platform, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { CasePortrait, CharacterPhoto, CustodySeal } from './identity';
import { Insignia } from '@/components/art/symbols';
import { Label, center, row } from '@/components/ui';
import { colors, palette } from '@/constants/precinct';
import { useRevealScale } from '../academy/rank';
import type { Member, Update, Portrait as Face } from '@/services/precinct';

// The same ID strip previews Bean's suggestion and the detective's own character.
export function IdentityStrip({
  kind,
  face,
  title,
  name,
  habit,
  motion,
}: {
  kind: Member['kind'];
  face: Face;
  title: string;
  name: string;
  habit?: string;
  motion: boolean;
}) {
  const scale = useRevealScale(motion);
  const jail = kind === 'jail';
  const accent = palette[kind].accent;
  return (
    <View
      style={[
        row,
        {
          padding: 12,
          gap: 16,
          borderRadius: 16,
          backgroundColor: jail ? '#3b3040' : '#103d3b',
          overflow: 'hidden',
        },
      ]}
    >
      <View style={{ position: 'absolute', inset: 0 }}>
        <Svg width="100%" height="100%" viewBox="0 0 340 112" preserveAspectRatio="xMinYMid slice">
          {jail ? (
            <Path
              d="M0 14h114M0 34h114M0 54h114M0 74h114M0 94h114"
              stroke={accent}
              opacity={0.24}
              strokeWidth={2}
            />
          ) : (
            Array.from({ length: 16 }, (_, i) => (
              <Path
                key={i}
                d="M54 56L42 -38h20Z"
                transform={`rotate(${i * 22.5} 54 56)`}
                fill={accent}
                opacity={0.13}
              />
            ))
          )}
          <Path
            d="M292 0l22 23 22-23M292 -14l22 23 22-23"
            stroke={accent}
            strokeWidth={6}
            opacity={0.18}
            fill="none"
          />
        </Svg>
      </View>
      <Animated.View
        style={{
          transform: [
            { scale },
            {
              rotate: scale.interpolate({
                inputRange: [0.8, 1],
                outputRange: ['-17deg', jail ? '-6deg' : '4deg'],
              }),
            },
          ],
          padding: 3,
          borderRadius: 6,
          backgroundColor: jail ? '#ffedca' : '#aff5df',
        }}
      >
        <CharacterPhoto
          portrait={face}
          name={name}
          phase={jail ? 'Investigating' : undefined}
          size={72}
        />
        <View style={{ position: 'absolute', bottom: -6, right: -10 }}>
          {habit && habitIndex(habit) >= 0 ? (
            <View style={{ backgroundColor: '#122039', borderRadius: 18, padding: 3 }}>
              <HabitBadge index={habitIndex(habit)} />
            </View>
          ) : (
            <Insignia kind={kind} size={30} />
          )}
        </View>
      </Animated.View>
      <View style={{ flex: 1, gap: 2 }}>
        <Label color={accent} size={11} weight="heavy" style={{ letterSpacing: 1 }}>
          {title.toUpperCase()}
        </Label>
        <Label size={19} weight="heavy" numberOfLines={2}>
          {name}
        </Label>
        {!!habit && (
          <Label size={14} color={jail ? '#ffdfaf' : '#acf3db'}>
            {habit}
          </Label>
        )}
      </View>
    </View>
  );
}

const titles = {
  contained: 'CONTAINED',
  closed: 'CASE CLOSED',
  jailbreak: 'JAILBREAK!',
  rank_up: 'PROMOTED',
  arrival: 'ON THE FORCE',
  wanted: 'NEW SUSPECT',
};

// Report receipts already feature Bean. Standalone reveals and debriefs need their own reaction.
export function EventBean({ event }: { event: keyof typeof titles }) {
  const { motion, preferences, appearance } = useSession();
  const scale = useRevealScale(motion);
  if (appearance.minimal) return null;
  const alarm = event === 'jailbreak';
  const reaction = alarm
    ? 'startled'
    : event === 'wanted'
      ? 'shades'
      : event === 'arrival'
        ? 'stars'
        : event === 'rank_up'
          ? 'gold'
          : 'wink';
  const high = preferences.humor === 'High';
  const playful = preferences.humor !== 'Off';
  const lines = {
    wanted: high
      ? 'New suspect! I’ll draw the sketch. You watch for triggers.'
      : playful ? 'Case opened. What usually sets this habit off?' : 'New habit to reduce. Watch for triggers.',
    arrival: high
      ? 'New recruit! I found a tiny uniform. Ready for practice?'
      : playful ? 'Your recruit is here. Let’s log a first practice.' : 'Habit added. Log practice in the Academy.',
    rank_up: high
      ? 'Promotion earned! I’ve told the entire break room.'
      : playful ? 'Your recruit moved up a rank. Nice work, Detective!' : 'Practice paid off. Your recruit earned a promotion.',
    jailbreak: 'This habit came back. The case is open again. Your earlier wins still count.',
    contained: 'You’ve got this habit under control. Keep using what worked.',
    closed: playful ? 'Case closed, Detective. Remember what helped.' : 'Case closed. Your progress is saved in this session.',
  };
  return (
    <View style={[row, { width: '100%', marginBottom: 4 }]}>
      <Animated.View style={{ transform: [{ scale }] }}>
        <Officer size={72} happy={!alarm} reaction={reaction} motion={motion} />
      </Animated.View>
      <View
        style={{
          flex: 1,
          padding: 12,
          borderRadius: 18,
          borderBottomLeftRadius: 4,
          backgroundColor: alarm ? '#572036' : '#293c59',
        }}
      >
        <Label weight="heavy" color={alarm ? '#ff9aaa' : colors.blue} size={12}>
          Officer Bean
        </Label>
        <Label size={15} weight="bold">
          {lines[event]}
        </Label>
      </View>
    </View>
  );
}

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
  const { appearance } = useSession();
  const scale = useRevealScale(motion);
  const alarm = event === 'jailbreak';
  const seal = alarm || event === 'contained' || event === 'closed';
  const accent = alarm
    ? '#ff8399'
    : event === 'wanted' || event === 'rank_up'
      ? colors.gold
      : palette.academy.accent;
  // A single sweep, then leave the card still. No flashing or blocking the next action.
  const [pass] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!motion) return;
    pass.setValue(0);
    const animation = Animated.timing(pass, {
      toValue: 1,
      duration: 850,
      useNativeDriver: Platform.OS !== 'web',
    });
    animation.start();
    return () => animation.stop();
  }, [motion, pass, event, member.id]);
  if (appearance.minimal) {
    const status = event === 'rank_up' && !appearance.showXP ? 'PRACTICE LOGGED'
      : event === 'arrival' || event === 'wanted' ? 'HABIT ADDED' : titles[event];
    return (
      <View accessibilityLiveRegion="polite" style={[row, { padding: 14, borderRadius: 16, backgroundColor: palette[member.kind].panel }]}>
        {appearance.portraits && <CasePortrait member={member} size={44} />}
        <View style={{ flex: 1, gap: 4 }}>
          <Label size={12} color={accent} weight="heavy">{status}</Label>
          <Label size={19} weight="heavy">{member.habit}</Label>
          {appearance.names && <Label size={14} color={colors.muted}>{member.name}</Label>}
        </View>
      </View>
    );
  }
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
            height: event === 'wanted' || event === 'arrival' ? 218 : 164,
            width: '100%',
            overflow: 'hidden',
            borderRadius: 22,
            backgroundColor: alarm ? '#820f37' : member.kind === 'academy' ? '#103532' : '#1f314c',
          },
        ]}
      >
        <View style={{ position: 'absolute', inset: 0 }}>
          <Svg
            width="100%"
            height="100%"
            viewBox="0 0 340 164"
            preserveAspectRatio={alarm ? 'none' : 'xMidYMid slice'}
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
          <Animated.View
            style={{
              transform: [
                {
                  rotate: scale.interpolate({
                    inputRange: [0.8, 1],
                    outputRange: [alarm ? '-18deg' : '17deg', alarm ? '6deg' : '-4deg'],
                  }),
                },
              ],
            }}
          >
            <CasePortrait
              member={member}
              size={event === 'wanted' || event === 'arrival' ? 158 : 116}
            />
            {motion && (
              <Animated.View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  right: 0,
                  height: alarm ? 32 : 4,
                  backgroundColor: alarm ? '#ff4a64' : accent,
                  opacity: pass.interpolate({
                    inputRange: [0, 0.2, 0.8, 1],
                    outputRange: [0, alarm ? 0.5 : 0.85, 0.5, 0],
                  }),
                  transform: [
                    {
                      translateY: pass.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0, event === 'wanted' || event === 'arrival' ? 158 : 116],
                      }),
                    },
                  ],
                }}
              />
            )}
            {seal && (
              <Animated.View
                style={{
                  position: 'absolute',
                  right: -24,
                  bottom: 18,
                  transform: [
                    {
                      scale: motion
                        ? pass.interpolate({
                            inputRange: [0, 0.45, 0.75, 1],
                            outputRange: [0, 0, 1.22, 1],
                          })
                        : 1,
                    },
                    { rotate: alarm ? '14deg' : '-8deg' },
                  ],
                }}
              >
                <CustodySeal broken={alarm} size={52} />
              </Animated.View>
            )}
          </Animated.View>
          <View
            style={{
              marginTop: -14,
              backgroundColor: alarm ? '#ffefde' : accent,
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
