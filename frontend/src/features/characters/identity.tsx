import { linked } from '@/services/attempt';
import { getJailPortrait, getAcademyPortrait, useJailMissionRevision } from '../jail/mission-state';
import { Image, View } from 'react-native';
import { Portrait } from '@/components/art/portrait';
import { Label, row } from '@/components/ui';
import { colors } from '@/constants/precinct';
import type { Member, Portrait as Face } from '@/services/precinct';
import { useSession } from '../session';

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
export function CasePortrait({ member, size }: { member: Member; size: number }) {
  const phase = usePhase(member);
  useJailMissionRevision();
  const { connected } = useSession();
  const portrait =
    connected || member.leadId
      ? member.portrait
      : member.kind === 'jail'
        ? getJailPortrait(member.id, member.portrait)
        : getAcademyPortrait(member.id, member.portrait);
  return <CharacterPhoto portrait={portrait} phase={phase} name={member.name} size={size} />;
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
export function Identity({ member, compact = false }: { member: Member; compact?: boolean }) {
  const phase = usePhase(member);
  const red = phase === 'Jailbreak';
  const color = red
    ? '#ac3127'
    : phase === 'Closed' || phase === 'Contained' || !phase
      ? '#236449'
      : '#8b4609';
  const size = compact ? 74 : 108;
  const number = member.id === 'scroll' ? '014' : member.id.slice(0, 6).toUpperCase();
  return (
    <View
      style={[
        row,
        {
          gap: 16,
          padding: 16,
          paddingTop: 19,
          backgroundColor: red ? '#ffe1cb' : '#ffedce',
          borderRadius: 17,
          borderWidth: red ? 2 : 1,
          borderBottomWidth: 4,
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
        <Label size={11} color={color} weight="heavy" style={{ letterSpacing: 1 }}>
          {phase ? (red ? 'JAILBREAK!' : phase.toUpperCase()) : 'NEW RECRUIT'}
        </Label>
        <Label weight="heavy" size={compact ? 19 : 23} color={colors.ink}>
          {member.name}
        </Label>
        <Label color="#614936" size={14}>
          {member.habit}
          {member.kind === 'jail' &&
            !!member.cleanDays &&
            ' · ' + member.cleanDays + (member.cleanDays === 1 ? ' clean day' : ' clean days')}
        </Label>
      </View>
    </View>
  );
}
