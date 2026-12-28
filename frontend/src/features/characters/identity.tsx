import { HabitIcon } from './habits';
import { Icon } from '@/components/art/symbols';
import { linked } from '@/services/attempt';
import { useMemberPortrait } from '../jail/mission-state';
import { Image, View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { Portrait } from '@/components/art/portrait';
import { Label, row } from '@/components/ui';
import { colors, palette } from '@/constants/precinct';
import type { Member, Portrait as Face } from '@/services/precinct';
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

export function Identity({
  member,
  compact = false,
  roster = false,
  embedded = false,
}: {
  member: Member;
  compact?: boolean;
  roster?: boolean;
  embedded?: boolean;
}) {
  const phase = usePhase(member);
  const { appearance } = useSession();
  const red = phase === 'Jailbreak';
  if (appearance.minimal) {
    return (
      <View style={[row, { padding: 14, backgroundColor: palette[member.kind].panel, borderRadius: embedded ? 0 : 16 }]}>
        <CasePortrait member={member} size={56} />
        <View style={{ flex: 1, gap: 4 }}>
          <Label weight="heavy" size={21}>{member.habit}</Label>
          {appearance.names && <Label size={14} color={colors.muted}>{member.name}</Label>}
          {!!phase && <Label size={14} weight="bold" color={red ? '#ff9aaa' : colors.gold}>
            {phase === 'Testing' ? 'Testing a strategy' : phase}
            {member.kind === 'jail' && !!member.cleanDays &&
              ' · ' + member.cleanDays + (member.cleanDays === 1 ? ' mission credit' : ' mission credits')}
          </Label>}
        </View>
      </View>
    );
  }
  const secure = phase === 'Closed' || phase === 'Contained' || !phase;
  const color = red ? '#ac3127' : secure ? '#236449' : '#8b4609';
  const size = compact ? 74 : 108;
  const number = member.id === 'scroll' ? '014' : member.id.slice(0, 6).toUpperCase();
  return (
    <View
      style={[
        row,
        {
          gap: 16,
          padding: roster ? 12 : 16,
          paddingTop: roster ? 15 : 19,
          backgroundColor: red ? '#ffe1cb' : '#ffedce',
          borderRadius: embedded ? 0 : 17,
          borderWidth: embedded ? 0 : red ? 2 : 1,
          borderBottomWidth: embedded ? 0 : 4,
          borderColor: red ? '#f45e4a' : '#d9a960',
        },
      ]}
    >
      <View
        style={{
          backgroundColor: '#fff9e9',
          borderWidth: 1,
          borderColor: '#c39b70',
          padding: 5,
          transform: [{ rotate: '-4deg' }],
          boxShadow: '1px 3px 5px #41210c42',
        }}
      >
        <CasePortrait member={member} size={size} />
        {!!phase && (red || secure) && (
          <View style={{ position: 'absolute', right: -9, bottom: 14 }}>
            <CustodySeal broken={red} />
          </View>
        )}
        <Label
          size={11}
          weight="heavy"
          color="#a43828"
          style={{ textAlign: 'center', letterSpacing: 1 }}
        >
          HP-{number}
        </Label>
        <View
          style={{
            position: 'absolute',
            left: 10,
            top: -12,
            width: 11,
            height: 29,
            borderWidth: 3,
            borderRadius: 8,
            borderColor: '#ad6b25',
            transform: [{ rotate: '19deg' }],
          }}
        />
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        {red || secure ? (
          <Label
            size={11}
            color={red ? '#fff7e9' : color}
            weight="heavy"
            style={{
              letterSpacing: 0.6,
              marginRight: roster ? 30 : 0,
              alignSelf: 'flex-start',
              backgroundColor: red ? '#b22c30' : '#c9e6bd',
              borderRadius: 7,
              paddingHorizontal: 7,
              paddingVertical: 3,
            }}
          >
            {phase ? (red ? 'JAILBREAK!' : phase.toUpperCase()) : 'NEW RECRUIT'}
          </Label>
        ) : (
          <View style={[row, { gap: 4, marginRight: roster ? 28 : 0 }]}>
            <Icon name={phase === 'Testing' ? 'target' : 'search'} size={14} color={color} />
            <Label size={12} color={color} weight="bold" style={{ flexShrink: 1 }}>
              {phase === 'Testing' ? 'Testing a strategy' : phase}
            </Label>
          </View>
        )}
        <Label weight="heavy" size={compact ? 19 : 23} color={colors.ink}>
          {member.name}
        </Label>
        <Label color="#614936" size={14}>
          {member.habit}
          {member.kind === 'jail' &&
            !!member.cleanDays &&
            ' · ' + member.cleanDays + (member.cleanDays === 1 ? ' mission credit' : ' mission credits')}
        </Label>
      </View>
    </View>
  );
}
