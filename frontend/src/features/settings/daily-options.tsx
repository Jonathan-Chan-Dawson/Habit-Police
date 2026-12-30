import { Icon } from '@/components/art/symbols';
import { minimalThemes } from '@/constants/minimal';
import { isAvailableAsync } from 'expo-keep-awake';
import { useEffect, useState } from 'react';
import { Switch, Text as SwatchLabel, View as Swatch, useWindowDimensions } from 'react-native';
import { View } from '@/components/themed';
import { Button, Label, Segments, center, row } from '@/components/ui';
import { colors, typeface } from '@/constants/precinct';
import { useSession } from '../session';

export function ModePicker() {
  const { appearance, changeView } = useSession();
  return (
    <>
      <Label size={14} color={colors.muted} weight="bold">Mode</Label>
      <View style={[row, { gap: 4, backgroundColor: colors.ink, borderRadius: 15, padding: 4 }]}>
        {(['Detective', 'Minimal'] as const).map((mode) => {
          const selected = (mode === 'Minimal') === appearance.minimal;
          return (
            <Button key={mode} accessibilityState={{ selected }}
              onPress={() => changeView(mode)}
              style={[row, center, { flex: 1, gap: 5, borderRadius: 12, backgroundColor: selected ? appearance.minimal ? colors.blue : colors.gold : 'transparent' }]}>
              <View style={{ opacity: selected ? 1 : 0 }}>
                <Icon name="check" color={colors.ink} size={16} />
              </View>
              <Label size={14} weight="heavy" style={{ flexShrink: 1 }} color={selected ? colors.ink : colors.paper}>{mode}</Label>
              <View style={{ width: 16 }} />
            </Button>
          );
        })}
      </View>
    </>
  );
}

export function ThemePicker() {
  const { preferences, prefer, appearance } = useSession();
  const { width, fontScale } = useWindowDimensions();
  if (!appearance.minimal) return null;
  const current = minimalThemes[appearance.themeName];
  const automatic = preferences.minimalColor == null;
  return (
    <View style={{ marginBottom: 8 }}>
      <View style={[row, { minHeight: 44, gap: 7 }]}>
        <Label style={{ flex: 1 }} size={14} weight="heavy">Theme</Label>
        <Label size={13} color={colors.muted} weight="bold" style={{ flexShrink: 1 }}>Match device</Label>
        <Switch accessibilityLabel="Match device" value={automatic}
          accessibilityHint="Use Paper in light mode and Charcoal in dark mode"
          trackColor={{ true: current.tone, false: current.dim }}
          onValueChange={follow => prefer({ minimalColor: follow ? undefined : appearance.themeName })} />
      </View>
      <View style={[row, { gap: 5, flexWrap: 'wrap', alignItems: 'flex-start' }]}>
        {(Object.keys(minimalThemes) as (keyof typeof minimalThemes)[]).map(name => {
          const theme = minimalThemes[name];
          const selected = appearance.themeName === name;
          return (
            <Button key={name} onPress={() => prefer({ minimalColor: name })}
              accessibilityLabel={name} accessibilityState={{ selected }} accessibilityHint="Use this theme and turn off Match device"
              style={{ flexBasis: width / fontScale < 318 ? '46%' : '22%', flexGrow: 1, gap: 4 }}>
              <Swatch style={{ padding: 2, borderRadius: 12, borderWidth: 2, borderColor: selected ? current.tone : 'transparent' }}>
                <Swatch style={{ backgroundColor: theme.bg, borderColor: theme.rule, borderWidth: 1, borderRadius: 8, padding: 6, gap: 4 }}>
                  {[true, false].map(done => (
                    <Swatch key={String(done)} style={[row, { backgroundColor: theme.sheet, borderRadius: 4, height: 12, gap: 4, paddingHorizontal: 4 }]}>
                      <Swatch style={{ width: 7, height: 7, borderWidth: 1, borderColor: theme.tone, borderRadius: 4, backgroundColor: done ? theme.tone : 'transparent' }} />
                      <Swatch style={{ width: done ? '50%' : '32%', height: 3, borderRadius: 2, backgroundColor: theme.dim }} />
                    </Swatch>
                  ))}
                </Swatch>
                {selected && <Swatch style={[center, { position: 'absolute', bottom: -1, right: -1, borderRadius: 10, height: 18, width: 18, backgroundColor: current.tone }]}>
                  <SwatchLabel maxFontSizeMultiplier={1} style={{ fontSize: 13, color: current.on, fontFamily: typeface.heavy }}>✓</SwatchLabel>
                </Swatch>}
              </Swatch>
              <Label size={width < 355 ? 11 : 12} weight={selected ? 'heavy' : 'bold'} style={{ textAlign: 'center' }} color={selected ? colors.blue : colors.muted}>{name}</Label>
            </Button>
          );
        })}
      </View>
    </View>
  );
}

export function MinimalOptions() {
  const { preferences, prefer, appearance } = useSession();
  if (!appearance.minimal) return null;
  return (
    <>
      <ThemePicker />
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

function Option({ setting, title, hint }: {
  setting: 'showShift' | 'sunday' | 'moodExpanded' | 'coaching' | 'tapGame' | 'visitors';
  title: string; hint?: string;
}) {
  const { preferences, prefer } = useSession();
  return (
    <View style={[row, { minHeight: 46 }]}>
      <View style={{ flex: 1, gap: 3 }}>
        <Label weight="bold">{title}</Label>
        {!!hint && <Label size={13} color={colors.muted}>{hint}</Label>}
      </View>
      <Switch accessibilityLabel={title} value={preferences[setting] ?? (setting === 'coaching' && preferences.viewMode === 'Coach')}
        onValueChange={value => prefer({ [setting]: value })} />
    </View>
  );
}

export function BeanOptions() {
  const { appearance, preferences, prefer, suggestions, setSuggestions } = useSession();
  return (
    <View style={{ gap: 10 }}>
      <Label weight="heavy" color={colors.blue}>Conversation</Label>
      <Label weight="bold">Guidance</Label>
      <Segments items={['Quick', 'Balanced', 'Guided'] as const} current={preferences.guidance}
        onChange={guidance => prefer({ guidance })} />
      <Label size={14} color={colors.muted}>
        {preferences.guidance === 'Quick' ? 'One direct answer.'
          : preferences.guidance === 'Balanced' ? 'A short answer, with a question when it helps.'
          : 'Explore clues together with up to two follow-ups.'}
      </Label>
      <Label weight="bold">Humor</Label>
      <Segments items={['Off', 'Balanced', 'High'] as const}
        current={preferences.humor === 'Moderate' ? 'Balanced' : preferences.humor}
        onChange={humor => prefer({ humor: humor === 'Balanced' ? 'Moderate' : humor })} />
      <View style={[row, { minHeight: 44 }]}>
        <Label weight="bold" style={{ flex: 1 }}>Chat starters and related records</Label>
        <Switch accessibilityLabel="Chat starters and related records" value={suggestions} onValueChange={setSuggestions} />
      </View>
      <Option setting="moodExpanded" title="Show mood choices by default" />
      <Label weight="heavy" color={colors.blue}>HQ</Label>
      <Option setting="showShift" title="Quick check-ins" hint="Show up to two pinned habits below Bean." />
      <Option setting="visitors" title="HQ visitors" />
      {!appearance.minimal && <Option setting="tapGame" title="Bean’s tap game" hint="Turn off to open chat with one tap on Bean." />}
    </View>
  );
}

export function DailyOptions() {
  const { preferences, prefer, appearance } = useSession();
  const beanKey = appearance.minimal ? 'minimalTimerBean' : 'timerBean';
  const [canStayAwake, setCanStayAwake] = useState(false);
  useEffect(() => {
    let active = true;
    void isAvailableAsync().then(available => {
      if (active) setCanStayAwake(available);
    }).catch(() => {});
    return () => { active = false; };
  }, []);
  return (
    <View style={{ gap: 12 }}>
      <Label weight="heavy" color={colors.blue}>Today</Label>
      <Option setting="sunday" title="Start weeks on Sunday" hint="Applies to the calendar and weekly goals." />
      <Option setting="coaching" title="Suggest what’s next" hint="Show Bean’s suggestion automatically on Today." />
      <Label weight="heavy" color={colors.blue}>Focus timer</Label>
      <View style={[row, { minHeight: 48 }]}>
        <View style={{ flex: 1, gap: 3 }}>
          <Label weight="bold">Show Officer Bean on timer</Label>
          <Label size={13} color={colors.muted}>
            Applies to {appearance.minimal ? 'Minimal' : 'Detective'} mode.
          </Label>
        </View>
        <Switch accessibilityLabel="Show Officer Bean on timer" value={preferences[beanKey]}
          onValueChange={value => prefer({ [beanKey]: value })} />
      </View>
      {canStayAwake && (
        <View style={[row, { minHeight: 48 }]}>
          <View style={{ flex: 1, gap: 3 }}>
            <Label weight="bold">Keep screen awake</Label>
            <Label size={13} color={colors.muted}>Only while a running timer is open.</Label>
          </View>
          <Switch accessibilityLabel="Keep screen awake during timers" value={preferences.timerAwake}
            onValueChange={timerAwake => prefer({ timerAwake })} />
        </View>
      )}
    </View>
  );
}
