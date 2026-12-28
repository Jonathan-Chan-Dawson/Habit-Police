import { router } from 'expo-router';
import { View } from 'react-native';
import { Button, Label, center, row } from '@/components/ui';
import { Icon } from '@/components/art/symbols';
import { colors } from '@/constants/precinct';
import { useSession } from '../session';

export function CalendarLink({ compact = false, badgeSize }: { compact?: boolean; badgeSize?: number }) {
  const { shift, setPanel } = useSession();
  const size = badgeSize ?? 38;
  const date = new Date(shift.day + 'T12:00:00');
  return (
    <Button accessibilityLabel="Open habit calendar" accessibilityHint="Opens your monthly calendar and daily checklist"
      onPress={() => {
        setPanel(undefined);
        router.navigate({ pathname: '/planner', params: { view: 'month' } });
      }}
      style={[row, center, { minWidth: 44, gap: 9, paddingHorizontal: compact ? 5 : 12 }]}>
      <View style={{
        width: size, borderRadius: size * 0.24, overflow: 'hidden', backgroundColor: colors.paper,
        transform: [{ rotate: badgeSize ? '7deg' : '0deg' }], boxShadow: '0 2px 6px #08132944',
      }}>
        <View style={[center, { backgroundColor: '#BF3E48', height: size * 0.38 }]}>
          <Label weight="heavy" size={Math.round(size * 0.27)} maxFontSizeMultiplier={1} color="#fff">
            {date.toLocaleDateString('en', { month: 'short' }).toUpperCase()}
          </Label>
        </View>
        <View style={[center, { height: size * 0.62 }]}>
          <Label weight="heavy" size={Math.round(size * 0.48)} maxFontSizeMultiplier={1} color={colors.ink}>{date.getDate()}</Label>
        </View>
      </View>
      {compact ? (
        <View style={[center, {
          position: 'absolute', right: -3, bottom: 0, width: 18, height: 18, borderRadius: 9,
          backgroundColor: '#2462AD', borderColor: '#DCEBFF', borderWidth: 1.5,
        }]}>
          <Icon name="right" size={13} color="#fff" />
        </View>
      ) : <Label size={15} weight="bold" color={colors.blue}>Calendar</Label>}
    </Button>
  );
}
