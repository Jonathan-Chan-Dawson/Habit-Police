import { router } from 'expo-router';
import { View } from 'react-native';
import { Icon } from '@/components/art/symbols';
import { Button, Label, center, row } from '@/components/ui';
import { colors, palette } from '@/constants/precinct';
import { useSession } from '../session';
import { activity } from './agenda';
import { achieved, nextStep, suggestedGoal, tier, unitName } from './model';

export function DetectiveList() {
  const { planner, shift, setPanel } = useSession();
  const { personal, focus } = planner;
  const rows = personal.map((item) => ({ item, entry: shift.entry(item.id) }));
  const { total, done, rest } = activity(rows);
  const mint = palette.academy.accent;
  function openPlanner() {
    setPanel(undefined);
    router.push('/planner');
  }

  return (
    <View style={{ backgroundColor: '#192941', borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6 }}>
      <View style={[row, { flexWrap: 'wrap', justifyContent: 'space-between', paddingVertical: 7 }]}>
        <Label weight="heavy" accessibilityRole="header">Personal checklist</Label>
        {!!total && (
          <Label size={14} weight="bold" color={colors.muted}>
            {done} done · {total - done - rest} left{rest ? ' · ' + rest + ' rest' : ''}
          </Label>
        )}
      </View>
      {shift.storageError && <Label color={colors.gold} size={14}>Device save failed. Open the planner to retry.</Label>}
      {rows.map(({ item, entry }) => {
        const { title, goal, id } = item;
        const amount = entry?.amount ?? 0;
        const checked = achieved(entry);
        const resting = entry?.note === 'Rest';
        const check = goal.unit === 'Check' && !resting;
        const add = nextStep(goal, amount, shift.pace);
        const aim = suggestedGoal(goal, shift.pace);
        const detail = [
          item.time,
          resting ? 'Rest' : !check && amount + ' / ' + goal.target + ' ' + unitName(goal),
          !resting && aim !== goal.target && amount < aim && shift.pace + ' goal ' + aim,
          !check && checked && tier(entry),
        ].filter(Boolean).join(' · ');
        return (
          <View key={id} style={[row, { borderTopWidth: 1, borderColor: colors.line }]}>
            <Button
              accessibilityRole={check ? 'checkbox' : 'button'}
              accessibilityState={check ? { checked } : undefined}
              accessibilityLabel={[title, detail].filter(Boolean).join(', ')}
              accessibilityHint={check ? undefined : 'Open the daily planner'}
              onPress={check ? () => planner.log(item, shift.day, checked ? 0 : 1) : openPlanner}
              style={[row, { flex: 1, justifyContent: 'flex-start', paddingVertical: 7 }]}
            >
              {check && (
                <View style={[center, { width: 21, height: 21, borderWidth: 1.5, borderRadius: 6,
                  borderColor: checked ? mint : colors.muted, backgroundColor: checked ? mint : colors.ink }]}>
                  {checked && <Icon name="check" size={16} color={colors.ink} />}
                </View>
              )}
              <View style={{ flex: 1, gap: 2 }}>
                <Label size={15} weight="bold">{title}</Label>
                {!!detail && <Label size={13} color={checked ? mint : colors.muted}>{detail}</Label>}
              </View>
            </Button>
            {!check && !resting && add > 0 && (
              <Button
                accessibilityLabel={'Add ' + add + ' ' + unitName(goal, add) + ' to ' + title}
                onPress={() => planner.log(item, shift.day, amount + add)}
                style={[center, { minWidth: 44, paddingHorizontal: 9, borderRadius: 12, backgroundColor: '#83e5ce16' }]}
              >
                <Label weight="heavy" color={mint}>+{add}</Label>
              </Button>
            )}
          </View>
        );
      })}
      <Button
        accessibilityHint="Edit routines, review focus time or plan a rest day"
        onPress={openPlanner}
        style={[row, { borderTopWidth: 1, borderColor: colors.line }]}
      >
        <Icon name={focus ? 'target' : 'calendar'} size={17} color={colors.blue} />
        <Label weight="bold" color={colors.blue} size={14} style={{ flex: 1 }}>
          {focus ? 'Open focus · ' + focus.title : 'Open daily planner'}
        </Label>
        <Icon name="right" size={16} color={colors.blue} />
      </Button>
    </View>
  );
}
