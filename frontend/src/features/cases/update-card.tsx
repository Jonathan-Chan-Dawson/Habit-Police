import { View } from 'react-native';
import { Portrait } from '@/components/art/portrait';
import { Label, row } from '@/components/ui';
import { colors, palette } from '@/constants/precinct';
import { Promotion } from '@/features/academy/rank';
import type { Update } from '@/services/precinct';

const copy = {
  contained: ['CASE CONTAINED', 'is under control. Keep it up to close the case.', '#e7b45a'],
  closed: ['CASE CLOSED', 'is locked up. Great work, Detective.', '#63d7ab'],
  jailbreak: ['JAILBREAK', 'slipped out. It happens. The case is open again.', '#ff8f78'],
} as const;

/** A change to a character, caused by a report or a mission. */
export function UpdateCard({ update: { event, member }, motion }: { update: Update; motion: boolean }) {
  if (event === 'rank_up')
    return member.kind === 'academy' && member.source === 'server' ? (
      <Promotion motion={motion} member={member} />
    ) : null;
  const [title, text, color] = copy[event];
  return (
    <View style={[row, { padding: 14, borderRadius: 16, backgroundColor: palette.jail.panel }]}>
      <Portrait face={member.portrait} size={52} />
      <View style={{ flex: 1 }}>
        <Label size={12} weight="heavy" color={color}>
          {title}
        </Label>
        <Label size={15} color={colors.paper}>
          <Label size={15} weight="heavy">
            {member.name}
          </Label>{' '}
          {text}
        </Label>
      </View>
    </View>
  );
}
