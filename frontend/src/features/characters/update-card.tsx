import { View } from 'react-native';
import { CasePortrait } from './identity';
import { Label, row } from '@/components/ui';
import { colors, palette } from '@/constants/precinct';
import { Promotion } from '@/features/academy/rank';
import type { Update } from '@/services/precinct';

const copy = {
  contained: ['CASE CONTAINED', 'is back in custody.', '#e7b45a'],
  closed: ['CASE CLOSED', 'is off the board.', '#63d7ab'],
  jailbreak: ['JAILBREAK', 'is back. We know more this time.', '#ff8f78'],
} as const;

/** A change to a character, caused by a report or a mission. */
export function UpdateCard({
  update: { event, member },
  motion,
}: {
  update: Update;
  motion: boolean;
}) {
  if (event === 'rank_up')
    return member.kind === 'academy' && member.source === 'server' ? (
      <Promotion motion={motion} member={member} />
    ) : null;
  const [title, text, color] = copy[event];
  return (
    <View style={[row, { padding: 10, borderRadius: 16, backgroundColor: palette.jail.panel }]}>
      <CasePortrait member={member} size={42} />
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
