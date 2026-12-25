import { Switch, View } from 'react-native';
import { Label, row } from '@/components/ui';
import { colors } from '@/constants/precinct';
import { useSession } from '../session';

const options = [
  ['showShift', 'Quick logging at HQ', 'Show up to two habits, Light day and your calendar.'],
  ['sunday', 'Start weeks on Sunday', 'Off uses Monday for weekly goals and the calendar.'],
  ['moodTray', 'Keep mood choices open', 'Show the mood picker above your report.'],
  ['tapGame', 'Bean’s tap game', 'Turn off to open chat with one tap on Bean.'],
] as const;

export function DailyOptions() {
  const { preferences, prefer } = useSession();
  return (
    <>
      <Label weight="heavy" color={colors.blue}>
        Daily routine & HQ
      </Label>
      {options.map(([key, title, hint]) => (
        <View key={key} style={[row, { gap: 12, minHeight: 48 }]}>
          <View style={{ flex: 1, gap: 3 }}>
            <Label weight="bold">{title}</Label>
            <Label size={13} color={colors.muted}>
              {hint}
            </Label>
          </View>
          <Switch
            accessibilityLabel={title}
            value={preferences[key]}
            onValueChange={(value) => prefer({ [key]: value })}
          />
        </View>
      ))}
    </>
  );
}
