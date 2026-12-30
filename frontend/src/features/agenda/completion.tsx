import { useIsFocused } from 'expo-router';
import { useCallback, useEffect, useId, useState, type ReactNode } from 'react';
import { Animated, Easing, useWindowDimensions } from 'react-native';
import { View, usePalette } from '@/components/themed';
import Svg, { Circle, Defs, Path, Pattern, Rect } from 'react-native-svg';
import { colors } from '@/constants/precinct';
import { Icon } from '@/components/art/symbols';
import { Label, row } from '@/components/ui';
import { useSession } from '../session';
import { itemKey, finished, type DayItem } from './groups';
import { completed } from './schedule';
import { accent, muted } from './theme';

// Remember only visible, unfinished rows. A save updates the journal immediately.
// Rest days, incidents, hydration and opening a different day never play a win.
export function useCompletions(list: DayItem[], date: string, active: boolean, anchor?: string) {
  const focused = useIsFocused();
  const { motion } = useSession();
  const scope = active && motion && focused ? date : '';
  const [previous, setPrevious] = useState({ scope: '', keys: new Set<string>() });
  const keys = new Set<string>();
  const settling = new Set<string>();
  if (scope) {
    for (const part of list) {
      if (!('row' in part)) continue;
      const key = itemKey(part);
      if (!finished(part)) keys.add(key);
      else if (previous.scope === scope && previous.keys.has(key) && completed(part.row)) {
        keys.add(key);
        if (anchor !== key) settling.add(key);
      }
    }
  }
  if (scope !== previous.scope || keys.size !== previous.keys.size || [...keys].some(key => !previous.keys.has(key))) {
    setPrevious({ scope, keys });
  }
  const finish = useCallback((key: string) => {
    setPrevious(old => {
      const keys = new Set(old.keys);
      keys.delete(key);
      return { ...old, keys };
    });
  }, []);
  return { settling, finish };
}

export function ChecklistRow({ id, leaving, finish, children }: {
  id: string; leaving: boolean; finish: (key: string) => void; children: ReactNode;
}) {
  const [progress] = useState(() => new Animated.Value(0));
  const [height, measure] = useState(0);
  useEffect(() => {
    if (!leaving) {
      progress.setValue(0);
      return;
    }
    const animation = Animated.timing(progress, {
      toValue: 1, duration: 340, easing: Easing.linear, useNativeDriver: false,
    });
    animation.start(({ finished }) => { if (finished) finish(id); });
    return () => animation.stop();
  }, [leaving, id, finish, progress]);
  return (
    <Animated.View pointerEvents={leaving ? 'none' : 'auto'} style={leaving && {
      overflow: 'hidden', backgroundColor: accent + '15',
      height: height ? progress.interpolate({ inputRange: [0, 0.42, 1], outputRange: [height, height, 0] }) : undefined,
      opacity: progress.interpolate({ inputRange: [0, 0.38, 0.88, 1], outputRange: [1, 1, 0, 0] }),
    }}>
      <View style={{ flexShrink: 0 }} onLayout={event => measure(event.nativeEvent.layout.height)}>
        {children}
      </View>
    </Animated.View>
  );
}

const pendingColor = '#525f70';
const startedTrack = '#354d6c';
const barHeight = 10;

function IncidentBands() {
  const id = 'incident' + useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <Svg width="100%" height={barHeight}>
      <Defs>
        <Pattern id={id} patternUnits="userSpaceOnUse" width={13} height={barHeight}>
          <Path d="M0 10 6 0h6L6 10Z" fill={colors.ink} fillOpacity={0.27} />
        </Pattern>
      </Defs>
      <Rect width="100%" height={barHeight} fill={'url(#' + id + ')'} />
    </Svg>
  );
}

export const checklistLine = (narrow: boolean) => ({
  flexDirection: 'row', alignItems: 'center', paddingLeft: narrow ? 0 : 4, paddingRight: narrow ? 0 : 8,
  gap: 4, minHeight: 64, paddingVertical: 6,
} as const);
export const checklistLead = { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' } as const;

export function ChecklistMark({ done, fraction = 0 }: { done: boolean; fraction?: number }) {
  const theme = usePalette();
  const mint = theme?.light ? '#91dfc3' : theme?.select ?? accent;
  const neutral = theme?.dim ?? muted;
  if (done || fraction <= 0) return (
    <View style={{
      width: 23, height: 23, borderRadius: 12, borderWidth: 1.5,
      alignItems: 'center', justifyContent: 'center',
      borderColor: done ? mint : neutral, backgroundColor: done ? mint : 'transparent',
    }}>
      {done && <Icon name="check" color="#102d28" size={17} />}
    </View>
  );
  const length = 20 * Math.PI;
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24">
      <Circle cx={12} cy={12} r={10} stroke={neutral} strokeWidth={1.5} fill="none" />
      <Circle cx={12} cy={12} r={10} stroke={theme?.blue ?? colors.blue} strokeWidth={2.5} fill="none"
        strokeDasharray={[length, length]} strokeDashoffset={length * (1 - fraction)}
        transform="rotate(-90 12 12)" />
    </Svg>
  );
}

function Segment({ color, fraction, weight, motion }: {
  color: string; fraction: number; weight: number; motion: boolean;
}) {
  const theme = usePalette();
  const fill = !theme ? color : color === accent ? theme.select : color === colors.blue ? theme.blue : color;
  const [progress] = useState(() => new Animated.Value(fraction));
  useEffect(() => {
    if (!motion) {
      progress.setValue(fraction);
      return;
    }
    const animation = Animated.timing(progress, {
      toValue: fraction, duration: 270, easing: Easing.out(Easing.cubic), useNativeDriver: false,
    });
    animation.start();
    return () => animation.stop();
  }, [motion, progress, fraction]);
  return (
    <View style={{
      flex: weight, minWidth: 4, height: barHeight, borderRadius: 8, overflow: 'hidden',
      backgroundColor: color === colors.blue ? startedTrack : pendingColor,
    }}>
      <Animated.View style={{
        height: barHeight, backgroundColor: fill,
        width: progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
      }}>
        {color === colors.incident && <IncidentBands />}
      </Animated.View>
    </View>
  );
}

export function DailyProgress({ logged, done, total, starts, skipped, label, complete }: {
  logged: number; done: number; total: number; starts: (number | null)[]; skipped: number; label: string; complete: boolean;
}) {
  const { motion } = useSession();
  const { width, fontScale } = useWindowDimensions();
  const compact = width / fontScale < 365;
  const theme = usePalette();
  const incidents = logged - done;
  const showKey = incidents > 0 || starts.length > 0;
  const untouched = total - logged - starts.length;
  const counts = [
    { color: accent, count: done, label: done + (done === 1 ? ' win' : ' wins') },
    { color: colors.blue, count: starts.length, label: starts.length + ' started' },
    { color: colors.incident, count: incidents, label: incidents + (incidents === 1 ? ' incident' : ' incidents') },
    { color: pendingColor, count: untouched, label: untouched + ' to start' },
  ].filter(c => c.count > 0);
  // Long days use one proportional band per state instead of tiny individual slots.
  const segments = counts.flatMap(({ color, count }) => total > 12
    ? [{ color, weight: count, fraction: 1 }]
    : Array.from({ length: count }, (_, i) => ({
      color, weight: 1, fraction: color === colors.blue ? starts[i] ?? 1 : color === pendingColor ? 0 : 1,
    })));
  const text = [...(showKey ? counts.map(c => c.label) : [label]), skipped && skipped + ' skipped'].filter(Boolean).join(', ');
  return (
    <View style={{ gap: 7, paddingHorizontal: 3, paddingVertical: 4 }} accessible
      accessibilityRole="progressbar" accessibilityLabel="Daily progress"
      accessibilityValue={{ min: 0, max: total, now: logged, text }}>
      <View style={[row, { gap: 12 }]}>
        {!showKey && (
          <Label size={14} weight="bold" color={complete ? accent : undefined} style={{ flexShrink: 1 }}>
            {label}{skipped ? ' · ' + skipped + ' skipped' : ''}
          </Label>
        )}
        <View style={{ flex: 1, minWidth: 96, flexDirection: 'row', gap: 4 }}>
          {segments.map((segment, index) => <Segment key={index} {...segment} motion={motion} />)}
        </View>
      </View>
      {showKey && (
        <View style={[row, { columnGap: compact ? 6 : 10, rowGap: 4, justifyContent: counts.length === 4 ? 'space-between' : 'flex-start', flexWrap: 'wrap' }]}>
          {counts.map(({ color, label }) => (
            <View key={color} style={[row, { gap: 4 }]}>
              <View style={{ width: 8, height: 8, borderRadius: color === colors.incident ? 2 : 4, backgroundColor: !theme ? color : color === accent ? theme.select : color === colors.blue ? theme.blue : color }} />
              <Label size={compact ? 12 : 13} color={muted} weight="bold">{label}</Label>
            </View>
          ))}
          {!!skipped && <Label size={compact ? 12 : 13} color={muted} weight="bold">{skipped} skipped</Label>}
        </View>
      )}
    </View>
  );
}
