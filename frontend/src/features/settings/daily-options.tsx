import { Switch, View } from 'react-native';
import { Button, Label, center, row } from '@/components/ui';
import { colors } from '@/constants/precinct';
import { useSession } from '../session';

const options = [
  ['showShift', 'Quick logging at HQ', 'Show up to two pinned habits below Bean.'],
  ['sunday', 'Start weeks on Sunday', 'Off uses Monday for weekly goals and the calendar.'],
  ['moodExpanded', 'Open mood choices', 'Expand the optional mood row in reports and replies.'],
  ['coaching', 'Proactive coaching', 'Show one suggestion from Bean in Calendar.'],
  ['tapGame', 'Bean’s tap game', 'Turn off to open chat with one tap on Bean.'],
] as const;

export function MinimalOptions() {
  const { preferences, prefer, appearance } = useSession();
  if (!appearance.minimal) return null;
  return (
    <>
      <Label weight="heavy" color={colors.blue}>Minimal appearance</Label>
      <View style={[row, { gap: 5 }]}>
        {(['Midnight', 'Forest', 'Charcoal'] as const).map((name) => {
          const selected = (preferences.minimalColor ?? 'Midnight') === name;
          return (
            <Button key={name} onPress={() => prefer({ minimalColor: name })}
              accessibilityState={{ selected }}
              style={[center, { flex: 1, borderRadius: 12, borderWidth: 1,
                borderColor: selected ? colors.gold : colors.line,
                backgroundColor: name === 'Forest' ? '#102c29' : name === 'Charcoal' ? '#202126' : '#151f31' }]}>
              <Label size={13} weight="bold" color={selected ? colors.gold : colors.paper}>{name}</Label>
            </Button>
          );
        })}
      </View>
      {([
        ['minimalBean', 'Show Officer Bean at HQ'],
        ['minimalPortraits', 'Show habit characters'],
        ['minimalNames', 'Show character names'],
        ['minimalXP', 'Show XP and levels'],
        ['minimalBackgrounds', 'Allow illustrated backgrounds'],
      ] as const).map(([key, title]) => (
        <View key={key} style={[row, { minHeight: 44 }]}>
          <Label style={{ flex: 1 }}>{title}</Label>
          <Switch accessibilityLabel={title} value={preferences[key] ?? (key === 'minimalBean')} onValueChange={value => prefer({ [key]: value })} />
        </View>
      ))}
    </>
  );
}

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
            value={preferences[key] ?? (key === 'coaching' && preferences.viewMode === 'Coach')}
            onValueChange={(value) => prefer({ [key]: value })}
          />
        </View>
      ))}
    </>
  );
}
