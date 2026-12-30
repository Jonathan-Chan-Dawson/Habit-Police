import { View } from '@/components/themed';
import { Icon } from '@/components/art/symbols';
import { Button, Label, center, row } from '@/components/ui';
import { colors } from '@/constants/precinct';

export function ChecklistStep({ step, done, disabled, onPress }: {
  step: string;
  done: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Button
      disabled={disabled}
      accessibilityRole="checkbox"
      aria-checked={done}
      accessibilityLabel={step}
      style={[row, { borderTopWidth: 1, borderColor: colors.line, paddingVertical: 6 }]}
      onPress={onPress}
    >
      <View
        style={[
          center,
          {
            width: 23,
            height: 23,
            borderRadius: 7,
            borderWidth: 2,
            borderColor: done ? '#73e1c3' : colors.muted,
            backgroundColor: done ? '#73e1c3' : 'transparent',
          },
        ]}
      >
        {done && <Icon name="check" color={colors.ink} size={16} />}
      </View>
      <Label
        size={15}
        style={{ flex: 1, color: done ? colors.muted : colors.paper, textDecorationLine: done ? 'line-through' : 'none' }}
      >
        {step}
      </Label>
    </Button>
  );
}
