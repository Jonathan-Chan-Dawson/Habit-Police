import { View } from 'react-native';
import { useSession } from '../session';
import { Icon, Insignia } from '@/components/art/symbols';
import { Button, Label, row } from '@/components/ui';
import { colors } from '@/constants/precinct';
import type { Portrait } from '@/services/precinct';
import { CharacterPhoto } from './identity';

export function HabitChoice({
  kind,
  face,
  onPress,
}: {
  kind: 'jail' | 'academy';
  face: Portrait;
  onPress: () => void;
}) {
  const { preferences } = useSession();
  const suspect = kind === 'jail';
  const title = suspect ? 'Cut back on a habit' : 'Build a habit';
  const hint = suspect
    ? 'Open a case in Jail for a habit like scrolling.'
    : 'Enlist an Academy recruit for a habit like reading.';
  const color = suspect ? '#ffcb88' : '#8cebd1';
  return (
    <Button
      accessibilityLabel={title}
      accessibilityHint={hint}
      onPress={onPress}
      style={[
        row,
        {
          flexGrow: 1,
          flexBasis: 260,
          gap: 12,
          padding: 12,
          borderRadius: 16,
          backgroundColor: suspect ? '#392e32' : '#153b3b',
          borderColor: suspect ? '#855d42' : '#37786f',
          borderWidth: 1,
        },
      ]}
    >
      {preferences.viewMode !== 'Detective' ? <Insignia kind={kind} size={28} /> : <View
        accessible={false}
        style={{
          width: 60,
          height: 60,
          borderRadius: 15,
          overflow: 'hidden',
          backgroundColor: suspect ? '#503939' : '#245350',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <CharacterPhoto
          portrait={face}
          phase={suspect ? 'Investigating' : undefined}
          name={suspect ? 'Suspect' : 'Recruit'}
          size={60}
        />
      </View>}
      <View style={{ flex: 1, gap: 4 }}>
        <Label size={17} weight="heavy" color={color}>
          {title}
        </Label>
        <Label size={14} color={colors.paper}>
          {hint}
        </Label>
      </View>
      <Icon name="right" size={17} color={color} />
    </Button>
  );
}
