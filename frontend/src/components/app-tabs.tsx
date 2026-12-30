import type { ReactNode } from 'react';
import { Tabs, useIsFocused } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Keyboard, StyleSheet, useWindowDimensions } from 'react-native';
import { View } from '@/components/themed';
import { colors, column, palette } from '@/constants/precinct';
import { openCalendar } from '@/features/agenda/calendar-link';
import { useSession } from '@/features/session';
import { Icon } from './art/symbols';
import { Button, Label, center, row } from './ui';

function SplitBar({ state, navigateToTab, insets }: BottomTabBarProps) {
  const { shift, appearance } = useSession();
  const { width, fontScale } = useWindowDimensions();
  const current = state.routes[state.index];
  const planner = current.name === 'planner';
  const { label: summary, done, logged, total, rest } = shift.progress;
  const accent = planner ? palette.academy.accent : colors.muted;
  const compact = (width - insets.left - insets.right) / fontScale < 340;

  const remaining = total - rest - logged;
  const tally = logged > done
    ? (remaining ? remaining + ' left' : 'All checked')
    : summary.length > 11 && total !== rest ? done + '/' + (total - rest) + ' done' : summary;

  function select(name: string) {
    Keyboard.dismiss();
    if (name === 'planner') {
      openCalendar('today');
      return;
    }
    // Use the existing tab key to retain its department, filters and scroll position.
    const route = state.routes.find(r => r.name === name);
    if (route && route !== current) navigateToTab(route.key);
  }
  function tab(name: string, title: string, icon: 'hq' | 'habits') {
    const active = current.name === name;
    const tint = active ? colors.blue : colors.muted;
    return (
      <Button accessibilityRole="tab" accessibilityLabel={title} accessibilityState={{ selected: active }}
        style={[center, styles.tab]} onPress={() => select(name)}>
        <View style={[row, { gap: 6 }, compact && { flexDirection: 'column', gap: 1 }]}>
          <Icon name={icon} color={tint} size={18} />
          <Label size={compact ? 12 : 14} weight={active ? 'heavy' : 'bold'} color={tint}>{title}</Label>
        </View>
        {active && <View style={[styles.marker, { backgroundColor: tint }]} />}
      </Button>
    );
  }
  return (
    <View style={[styles.bar, {
      paddingBottom: Math.max(4, insets.bottom), paddingLeft: insets.left, paddingRight: insets.right,
      backgroundColor: appearance.minimal ? appearance.background : '#101b2e',
    }]}>
      <View accessibilityRole="tablist" style={[column, row, styles.line]}>
        <Button accessibilityRole="tab" accessibilityState={{ selected: planner }} style={[row, center, styles.jump]}
          accessibilityLabel="Today" accessibilityHint={tally || 'Open your checklist'} onPress={() => select('planner')}>
          <Icon name="today" color={accent} size={19} />
          <View style={{ flexShrink: 1 }}>
            <Label weight="heavy" color={accent} size={14}>Today</Label>
            {!planner && !!summary && <Label weight="bold" size={11} color={colors.muted}>{tally}</Label>}
          </View>
          {planner && <View style={[styles.marker, { backgroundColor: accent }]} />}
        </Button>
        <View style={styles.divider} />
        {tab('index', 'HQ', 'hq')}
        {tab('habits', 'Habits', 'habits')}
      </View>
    </View>
  );
}

// Keep each tab mounted without exposing offscreen controls to assistive technology.
function TabScene({ children }: { children: ReactNode }) {
  const focused = useIsFocused();
  return (
    <View style={{ flex: 1 }} aria-hidden={!focused}
      importantForAccessibility={focused ? 'auto' : 'no-hide-descendants'}>
      {children}
    </View>
  );
}

export default function AppTabs() {
  const { motion } = useSession();
  return (
    <Tabs backBehavior="history" tabBar={props => <SplitBar {...props} />}
      screenLayout={({ children }) => <TabScene>{children}</TabScene>}
      screenOptions={{ lazy: false, animation: motion ? 'shift' : 'none', headerShown: false }}>
      <Tabs.Screen name="planner" options={{ title: 'Today' }} />
      <Tabs.Screen name="index" options={{ title: 'HQ' }} />
      <Tabs.Screen name="habits" options={{ title: 'Habits' }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bar: { borderTopColor: colors.line, borderTopWidth: 1, paddingTop: 3 },
  line: { maxWidth: 420, paddingHorizontal: 8, gap: 0 },
  jump: { width: '31%', minHeight: 50, gap: 5, paddingBottom: 5 },
  divider: { height: 24, width: 1, backgroundColor: '#ffffff26' },
  tab: { minHeight: 50, flex: 1, paddingTop: 5, paddingBottom: 8 },
  marker: { position: 'absolute', bottom: 2, height: 2.5, width: 26, borderRadius: 2 },
});
