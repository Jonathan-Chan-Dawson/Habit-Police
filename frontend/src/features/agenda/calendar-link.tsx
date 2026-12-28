import { router } from 'expo-router';
import { View } from 'react-native';
import { Button, Label, center, row } from '@/components/ui';
import { colors } from '@/constants/precinct';
import { useSession } from '../session';

export function CalendarLink({ compact = false }: { compact?: boolean }) {
  const { shift, setPanel } = useSession();
  const date = new Date(shift.day + 'T12:00:00');
  return (
    <Button accessibilityLabel="Open habit calendar"
      onPress={() => {
        setPanel(undefined);
        router.navigate('/planner');
      }}
      style={[row, center, { minWidth: 44, gap: 9, paddingHorizontal: compact ? 2 : 12 }]}>
      <View style={{ width: 38, borderRadius: 10, overflow: 'hidden', backgroundColor: colors.paper }}>
        <View style={[center, { backgroundColor: '#BF3E48', height: 14 }]}>
          <Label weight="heavy" size={10} maxFontSizeMultiplier={1} color="#fff">
            {date.toLocaleDateString('en', { month: 'short' }).toUpperCase()}
          </Label>
        </View>
        <View style={[center, { height: 24 }]}>
          <Label weight="heavy" size={18} maxFontSizeMultiplier={1} color={colors.ink}>{date.getDate()}</Label>
        </View>
      </View>
      {!compact && <Label size={15} weight="bold" color={colors.blue}>Calendar</Label>}
    </Button>
  );
}
