import { useState, type ReactNode } from 'react';
import { HabitIcon } from './habits';
import { demoRank, useDemoProgress } from '../academy/demo-progress';
import { linked } from '@/services/attempt';
import { useMemberPortrait } from '../jail/mission-state';
import { Image, useWindowDimensions } from 'react-native';
import { View } from '@/components/themed';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { Portrait } from '@/components/art/portrait';
import { Button, Label, row } from '@/components/ui';
import { colors, palette } from '@/constants/precinct';
import type { Member, Portrait as Face, Recruit } from '@/services/precinct';
import { useSession } from '../session';

// The same seal stays on the case file after the event animation finishes.
export function CustodySeal({ broken, size = 32 }: { broken: boolean; size?: number }) {
  const ink = broken ? '#761531' : '#104139';
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Circle cx={24} cy={24} r={23} fill={ink} stroke="#fff0d2" strokeWidth={2} />
      <Path
        d={broken ? 'M15 23V17Q15 7 24 7M30 9l5 -4M34 14l6 1' : 'M15 23V17a9 9 0 0 1 18 0v6'}
        fill="none"
        stroke="#fff0d2"
        strokeWidth={4}
        strokeLinecap="round"
      />
      <Rect x={10} y={19} width={28} height={19} rx={4} fill={broken ? '#ff8c86' : '#83ebbd'} />
      {broken ? (
        <Path d="M27 18l-7 11h6l-4 10" stroke={ink} strokeWidth={3.5} fill="none" />
      ) : (
        <Path d="M18 28l4 4 8-8" fill="none" stroke={ink} strokeWidth={3} strokeLinecap="round" />
      )}
    </Svg>
  );
}

const sheets = {
  Investigating: require('@/assets/images/lineup.jpg'),
  Testing: require('@/assets/images/testing.jpg'),
  Jailbreak: require('@/assets/images/escape.jpg'),
  Contained: require('@/assets/images/contained.jpg'),
  Closed: require('@/assets/images/closed.jpg'),
};
// Testing is presentation only. A mission must never override a server status.
export function usePhase(member: Member) {
  const { active } = useSession();
  if (member.kind === 'academy') return undefined;
  return member.stage === 'Investigating' &&
    active.some((m) => linked(m, member.id) && !!m.startedAt)
    ? 'Testing'
    : member.stage;
}
// Portrait corners are reserved for custody seals. Habit art belongs beside the activity.
export function CasePortrait({ member, size }: { member: Member; size: number }) {
  const phase = usePhase(member);
  const { connected, appearance } = useSession();
  const portrait = useMemberPortrait(member, connected) ?? member.portrait;
  if (!appearance.portraits) return <HabitIcon habit={member.habit} size={Math.min(size, 48)} />;
  return <CharacterPhoto portrait={portrait} phase={phase} name={appearance.names ? member.name : member.habit} size={size} />;
}

// The portrait and title are one target. Only the separate check-in button expands.
export function HabitProfileButton({ member, size, label, onPress, children, caseFile = false, card = false }: {
  member: Member; size: number; label: string; onPress: () => void; children: ReactNode; caseFile?: boolean; card?: boolean;
}) {
  const [hovered, hover] = useState(false);
  const [focused, focus] = useState(false);
  const highlighted = hovered || focused;
  return (
    <Button accessibilityLabel={label} accessibilityHint="Opens the habit profile and history"
      onPress={onPress} onHoverIn={() => hover(true)} onHoverOut={() => hover(false)}
      onFocus={() => focus(true)} onBlur={() => focus(false)}
      style={[row, { flex: 1, gap: size < 36 ? 8 : 10, justifyContent: 'flex-start',
        borderRadius: 10, backgroundColor: highlighted ? colors.muted + '1c' : 'transparent' }]}>
      <View pointerEvents="none" aria-hidden style={caseFile ? { marginRight: 3 } : card ? {
        borderRadius: 13, padding: 3, backgroundColor: '#112c32', borderColor: '#c9ae75', borderWidth: 1,
      } : { borderRadius: 10, overflow: 'hidden' }}>
        {caseFile ? <FilePhoto member={member} size={size} paper compact={!card} /> : <CasePortrait member={member} size={size} />}
      </View>
      {children}
    </Button>
  );
}

export function departmentName(kind: Member['kind'], minimal = false) {
  if (minimal) return kind === 'jail' ? 'Bad habits' : 'Good habits';
  return kind === 'jail' ? 'Jail' : 'Academy';
}

export function CharacterPhoto({
  portrait,
  phase,
  name,
  size,
}: {
  portrait: Face;
  phase?: keyof typeof sheets;
  name: string;
  size: number;
}) {
  // Each sprite sheet uses the same quadrants. User-selected portraits take precedence.
  if (portrait.startsWith('mugshot-')) {
    // Keep the photo, cropping the stock frame and printed number behind our own case ID.
    return (
      <View style={{ width: size, height: size, overflow: 'hidden', alignItems: 'center' }}>
        <View style={{ marginTop: -size * 0.12 }}>
          <Portrait face={portrait} size={size * 1.17} />
        </View>
      </View>
    );
  }
  const cell = ['later', 'snooze', 'cloud', 'scroll'].indexOf(portrait);
  if (!phase || cell < 0) return <Portrait face={portrait} size={size} />;
  return (
    <View style={{ width: size, height: size, overflow: 'hidden' }}>
      <Image
        accessibilityLabel={name + ' · ' + phase}
        source={sheets[phase]}
        resizeMode="stretch"
        style={{
          position: 'absolute',
          width: size * 2 + 4,
          height: size * 2 + 4,
          left: -(cell % 2) * (size + 2) - 1,
          top: -Math.floor(cell / 2) * (size + 2) - 1,
        }}
      />
    </View>
  );
}
export function EvidenceBoard() {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', right: 1, bottom: -4 }}>
      <Svg width={156} height={114} viewBox="0 0 156 114">
        <G transform="rotate(-6 80 62)">
          <Rect
            x={14}
            y={12}
            width={134}
            height={105}
            rx={6}
            fill="#724434"
            stroke="#171c2a"
            strokeWidth={4}
          />
          <Rect
            x={20}
            y={18}
            width={122}
            height={94}
            rx={2}
            fill="#bc8251"
            stroke="#edb56f"
            strokeWidth={2}
          />
          <Path d="M21 99L120 18H143V39L62 113H20Z" fill="#d0955e" />
          {[
            [29, 27, -6],
            [96, 32, 12],
            [61, 67, 7],
          ].map(([x, y, angle]) => (
            <G key={x} transform={`translate(${x} ${y}) rotate(${angle} 17 20)`}>
              <Rect x={2} y={3} width={35} height={40} fill="#6d422d" />
              <Rect width={35} height={40} fill="#ffedcc" />
              <Rect x={3} y={3} width={29} height={30} fill="#ceab7c" />
              <Path
                d="M5 33Q5 25 13 24C6 19 8 13 10 9L14 12Q18 10 21 12L25 9Q30 20 22 24Q30 25 30 33Z"
                fill="#303141"
              />
            </G>
          ))}
          <Path d="M46 30L115 35L82 70L46 30" fill="none" stroke="#a22c28" strokeWidth={2.5} />
          {[
            [46, 30],
            [115, 35],
            [82, 70],
          ].map(([x, y]) => (
            <G key={x}>
              <Circle cx={x} cy={y} r={4.5} fill="#e44736" stroke="#801b1d" strokeWidth={1.5} />
              <Circle cx={x - 1} cy={y - 1} r={1.5} fill="#ffbf83" />
            </G>
          ))}
        </G>
      </Svg>
    </View>
  );
}

function DemoRank({ member }: { member: Extract<Recruit, { source: 'demo' }> }) {
  const { best, level } = useDemoProgress(member.id, member);
  return <>{demoRank(best)} · Level {level}</>;
}

function FilePhoto({ member, size, paper, compact = false }: {
  member: Member; size: number; paper: boolean; compact?: boolean;
}) {
  const phase = usePhase(member);
  const jail = member.kind === 'jail';
  const number = member.id === 'scroll' ? '014' : member.id === 'midnight' ? 'NIGHT' : member.id.slice(0, 6).toUpperCase();
  return (
    <View style={paper && {
      backgroundColor: '#fff9e9', padding: compact ? 3 : jail ? 4 : 2, borderRadius: jail ? 2 : 9,
      transform: [{ rotate: jail ? '-4deg' : '-2deg' }], boxShadow: '1px 3px 6px #41210c52',
    }}>
      <View style={{ borderRadius: jail ? 1 : 7, overflow: 'hidden' }}>
        <CasePortrait member={member} size={size} />
      </View>
      {paper && jail && (
        <>
          {!compact && <Label size={size < 60 ? 9 : 11} maxFontSizeMultiplier={1} weight="heavy" color="#a43828" style={{ textAlign: 'center' }}>
            HP-{number}
          </Label>}
          <View style={{
            position: 'absolute', left: 7, top: compact ? -6 : -10, width: compact ? 8 : 10, height: compact ? 17 : 24,
            borderWidth: compact ? 2 : 2.5, borderRadius: 7, borderColor: compact ? '#cd944e' : '#ad6b25', transform: [{ rotate: '19deg' }],
          }} />
          {(phase === 'Jailbreak' || phase === 'Closed' || phase === 'Contained') && (
            <View style={{ position: 'absolute', right: -7, bottom: compact ? -3 : 13 }}>
              <CustodySeal size={compact ? 20 : 25} broken={phase === 'Jailbreak'} />
            </View>
          )}
        </>
      )}
    </View>
  );
}

export function Identity({ member, edit }: { member: Member; edit?: () => void }) {
  const phase = usePhase(member);
  const { appearance: { minimal, portraits, names, showXP } } = useSession();
  const { width, fontScale } = useWindowDimensions();
  const narrow = width / fontScale < 365;
  const size = !portraits ? 46 : minimal ? 56 : narrow ? 66 : 84;
  const jail = member.kind === 'jail';
  const paper = !minimal && portraits;
  const characterFirst = !minimal && names && !!member.name;
  const status = phase === 'Jailbreak' && minimal ? 'Case reopened'
    : phase === 'Testing' ? 'Testing a strategy' : phase;
  const photo = <FilePhoto member={member} size={size} paper={paper} />;
  return (
    <View style={[row, {
      backgroundColor: minimal ? palette[member.kind].panel : '#ffedce',
      borderRadius: 19, gap: narrow ? 12 : 16, padding: narrow ? 12 : 16, paddingVertical: paper ? 19 : 14,
    }]}>
      {edit ? (
        <Button accessibilityLabel={jail ? 'Choose case character' : 'Choose recruit portrait'} onPress={edit}>
          {photo}
        </Button>
      ) : photo}
      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
        <Label weight="heavy" size={narrow ? 20 : 24} color={minimal ? colors.paper : colors.ink}>{characterFirst ? member.name : member.habit}</Label>
        {names && !!member.name && member.name !== member.habit && (
          <Label size={narrow ? 16 : 18} weight="bold" color={minimal ? colors.muted : '#56493f'}>{characterFirst ? member.habit : member.name}</Label>
        )}
        {(jail || showXP) && (
          <Label size={14} weight="bold" color={minimal ? palette[member.kind].accent : phase === 'Jailbreak' ? '#a43828' : '#635449'}>
            {jail ? status : member.source === 'demo' ? <DemoRank member={member} /> :
              member.rank + (member.practiceDays == null ? '' : ' · Level ' + (1 + Math.floor(member.practiceDays / 4)))}
          </Label>
        )}
      </View>
    </View>
  );
}
