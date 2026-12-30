import { HabitBadge, habitIndex } from './habits';
import { Officer } from '@/components/art/officer';
import { useSession } from '../session';
import { useState } from 'react';
import { Animated, Modal, StyleSheet, useWindowDimensions } from 'react-native';
import { Pressable, ScrollView, View } from '@/components/themed';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { CaseEventArt } from './case-event-art';
import { caseNotice, type CaseNotice } from './case-notice';
import { CasePortrait, CharacterPhoto, CustodySeal } from './identity';
import { Icon, Insignia } from '@/components/art/symbols';
import { Button, Label, center, row } from '@/components/ui';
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
  if (appearance.minimal || !motion) return null;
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
    jailbreak: 'The case is open again. Your notes are still on file.',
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

// Keep all receipt entries available after the one featured event is dismissed.
export function Spotlight({ member, event, motion }: {
  member: Member;
  event: keyof typeof titles;
  motion: boolean;
}) {
  const { appearance } = useSession();
  const quiet = appearance.minimal || !motion;
  const alarm = event === 'jailbreak';
  const status = quiet && alarm ? 'CASE REOPENED'
    : event === 'rank_up' && !appearance.showXP ? 'PRACTICE LOGGED'
    : quiet && (event === 'arrival' || event === 'wanted') ? 'HABIT ADDED' : titles[event];
  const rank = event === 'rank_up' && appearance.showXP && member.kind === 'academy' && member.source === 'server'
    ? member.rank : undefined;
  const ink = quiet ? colors.paper : colors.ink;
  const scale = useRevealScale(!quiet && (!!rank || event === 'arrival' || event === 'wanted' || event === 'contained'));
  return (
    <Animated.View accessibilityLiveRegion="polite" style={[row, {
      width: '100%', padding: 12, gap: 14, borderRadius: 16, transform: [{ scale }],
      backgroundColor: quiet ? palette[member.kind].panel : '#ffedce',
    }]}>
      <View style={quiet ? undefined : { backgroundColor: '#fffaf0', padding: 4, transform: [{ rotate: '-3deg' }] }}>
        <CasePortrait member={member} size={quiet ? 42 : 60} />
        {!quiet && event === 'contained' && <View style={{ position: 'absolute', right: -8, bottom: -5 }}><CustodySeal size={27} broken={false} /></View>}
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Label size={12} color={quiet ? colors.blue : alarm ? '#9d2531' : '#26634d'} weight="heavy">
          {status}{rank ? ' · ' + rank : ''}
        </Label>
        <Label size={18} weight="heavy" color={ink}>{quiet ? member.habit : member.name}</Label>
        {(!quiet || appearance.names) && <Label size={14} color={quiet ? colors.muted : '#634938'}>{quiet ? member.name : member.habit}</Label>}
      </View>
    </Animated.View>
  );
}
export function UpdateCard({ update, motion }: { update: Update; motion: boolean }) {
  return <Spotlight member={update.member} event={update.event} motion={motion} />;
}

function CaseFileEvent({ notice, onClose }: { notice: CaseNotice; onClose: () => void }) {
  const { preferences, setPanel } = useSession();
  const { event, member } = notice;
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const available = height - insets.top - insets.bottom;
  const card = Math.min(344, width - insets.left - insets.right - 38);
  const size = Math.max(96, Math.min(card - 91, 188, Math.round(available * 0.3)));
  const escape = event === 'jailbreak';
  const accent = escape ? '#80d6ff' : '#87f7d0';
  const caption = !escape ? 'What helped you most?'
    : preferences.humor !== 'Off' && member.portrait === 'later'
      ? 'He left at top speed. Yesterday.'
      : 'Your notes are safe. Try again when you’re ready.';
  function openCase() {
    onClose();
    setPanel(undefined);
    router.navigate({ pathname: '/character', params: { id: member.id } });
  }
  return (
    <Modal transparent animationType="none" onRequestClose={onClose}>
      <View style={[center, { flex: 1, backgroundColor: '#06102094', paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <Pressable accessible={false} focusable={false} onPress={onClose} style={StyleSheet.absoluteFill} />
        <View style={{
          width: card, maxHeight: Math.floor(available * 0.88), overflow: 'hidden',
          backgroundColor: escape ? '#121a35' : '#07323d',
          borderRadius: 25, borderWidth: 1, borderColor: escape ? '#8f4052' : accent + '91',
          boxShadow: '0 9px 27px #02071873',
        }}>
          <ScrollView keyboardShouldPersistTaps="handled" style={{ flexGrow: 0 }}
            contentContainerStyle={{ paddingTop: 12, paddingHorizontal: 12, paddingBottom: 15 }}>
            <CaseEventArt member={member} event={event} size={size} />
            <Label size={16} weight="heavy" style={{ marginTop: 9, textAlign: 'center' }}>{caption}</Label>
          </ScrollView>
          <Button accessibilityLabel="Dismiss update" onPress={onClose}
            style={[center, { position: 'absolute', top: 4, right: 4, width: 44 }]}>
            <View style={[center, { width: 30, height: 30, borderRadius: 15, backgroundColor: '#273754' }]}>
              <Icon name="close" color={colors.paper} size={17} />
            </View>
          </Button>
          <Button onPress={openCase} style={[center, {
            marginHorizontal: 18, marginBottom: 17, backgroundColor: accent,
            paddingVertical: 10, borderRadius: 15, borderBottomWidth: 3,
            borderColor: escape ? '#3086bb' : '#2ca48a',
          }]}>
            <Label size={18} weight="heavy" color={colors.ink}>View case</Label>
          </Button>
        </View>
      </View>
    </Modal>
  );
}

// A shared receipt may appear in multiple mounted tabs. Present each change
// from one place and only on arrival, never from a historical case status.
export function CaseEvents() {
  const { connected, motion, roster, reply, outcome, transitions } = useSession();
  const current = { roster, reply, outcome, transitions };
  const [previous, remember] = useState(current);
  const [notice, show] = useState<CaseNotice>();
  // Watch the source receipts, not the roster array rebuilt on every clock tick.
  if (previous.reply !== reply || previous.outcome !== outcome ||
      previous.transitions !== transitions || (!previous.roster.length && roster.length)) {
    const fresh = caseNotice(previous, current, connected);
    remember(current);
    if (fresh && motion) show(fresh);
  }
  if (!motion && notice) show(undefined);
  return notice && motion ? <CaseFileEvent notice={notice} onClose={() => show(undefined)} /> : null;
}
