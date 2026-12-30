import { typeface } from '@/constants/precinct';
import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Pressable, Text, View, usePalette } from '@/components/themed';
import { localDay } from '@/services/attempt';
import { accent, ink, line, muted, soft, surface } from './theme';
import { dateKey } from './model';

type Counts = { total: number; done: number; started: number; rest: number; incidents: number };
type Props = {
  month?: boolean;
  today: string;
  selected: string;
  sunday: boolean;
  onSelect: (date: string) => void;
  onPick?: (date: string) => void;
  stats?: (date: string) => Counts;
  minDate?: string;
};

const fullDate = new Intl.DateTimeFormat('en', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
  year: 'numeric',
});
const monthYear = new Intl.DateTimeFormat('en', { month: 'short', year: 'numeric' });
const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const keys = ['Done', 'Partial', 'Skipped', 'Planned'] as const;
type Mark = (typeof keys)[number];

function progress({ total, done, started, rest, incidents }: Counts): Mark | undefined {
  if (!total) return;
  if (rest === total) return 'Skipped';
  if (done + rest === total) return 'Done';
  if (started || done || incidents) return 'Partial';
  return 'Planned';
}

function summary({ total, done, started, rest, incidents }: Counts) {
  if (!total) return 'Nothing planned';
  return [total + ' planned', done + ' done', started + ' started',
    incidents && incidents + (incidents === 1 ? ' incident' : ' incidents'), rest + ' skipped'].filter(Boolean).join(', ');
}

function Marker({ mark, active }: { mark: Mark; active?: boolean }) {
  const theme = usePalette();
  const color = active ? theme?.on ?? surface : mark === 'Done' || mark === 'Partial' ? accent : muted;
  if (mark === 'Skipped') return <View style={[styles.dash, { backgroundColor: color }]} />;
  if (mark === 'Done') return <View style={[styles.check, { borderColor: color }]} />;
  return (
    <View style={[styles.dot, { borderColor: color }]}>
      {mark === 'Partial' && <View style={[styles.half, { backgroundColor: color }]} />}
    </View>
  );
}

export function RoutineCalendar({ today, selected, sunday, onSelect, onPick, stats, minDate, month }: Props) {
  const theme = usePalette();
  const [open, setExpanded] = useState(false);
  const expanded = month ?? open;
  const day = new Date(selected + 'T12:00:00');
  const first = new Date(day.getFullYear(), day.getMonth(), 1, 12);
  const size = new Date(day.getFullYear(), day.getMonth() + 1, 0, 12).getDate();
  const start = sunday ? 0 : 1;
  const offset = ((expanded ? first : day).getDay() - start + 7) % 7;
  const rows = expanded ? Math.ceil((offset + size) / 7) : 1;
  const base = expanded ? localDay(first) : selected;
  const title = monthYear.format(day);
  const previousDisabled = !!minDate && (expanded ? base : dateKey(base, -offset)) <= minDate;

  function move(delta: number) {
    let date = dateKey(selected, delta * 7);
    if (expanded) {
      // Clamp to the last day so moving from Jan 31 never skips February.
      const next = new Date(day.getFullYear(), day.getMonth() + delta + 1, 0, 12);
      next.setDate(Math.min(day.getDate(), next.getDate()));
      date = localDay(next);
    }
    onSelect(minDate && date < minDate ? minDate : date);
  }

  function cell(index: number) {
    const distance = index - offset;
    if (expanded && (distance < 0 || distance >= size)) {
      return <View key={index} style={styles.cell} />;
    }
    const date = dateKey(base, distance);
    const current = date === today;
    const active = date === selected;
    const disabled = !!minDate && date < minDate;
    const counts = disabled ? undefined : stats?.(date);
    const mark = counts && progress(counts);
    const label = fullDate.format(new Date(date + 'T12:00:00'));
    return (
      <Pressable
        key={date}
        accessibilityRole="button"
        disabled={disabled}
        accessibilityState={{ selected: active, disabled }}
        accessibilityLabel={(current ? 'Today, ' : '') + label + (counts ? ', ' + summary(counts) : '')}
        onPress={() => (onPick ?? onSelect)(date)}
        style={({ pressed }) => [
          styles.cell,
          styles.day,
          month && styles.monthDay,
          current && styles.today,
          active && styles.active,
          active && theme && { backgroundColor: theme.select, borderColor: theme.select },
          disabled && styles.disabled,
          pressed && styles.pressed,
        ]}
      >
        <Text style={[styles.number, { color: active ? theme?.on ?? surface : current ? accent : ink }]}>
          {Number(date.slice(-2))}
        </Text>
        {stats && (
          <View style={styles.indicators}>
            {mark && <Marker mark={mark} active={active} />}
            {counts && counts.rest > 0 && counts.rest < counts.total && (
              <Marker mark="Skipped" active={active} />
            )}
          </View>
        )}
      </Pressable>
    );
  }

  return (
    <View style={[styles.calendar, month && { gap: 1 }]}>
      {month !== false && <View style={styles.row}>
        {month ? (
          <View style={styles.title}>
            <Text accessibilityRole="header" style={styles.month}>{title}</Text>
          </View>
        ) : <Pressable
          accessibilityRole="button"
          accessibilityLabel={title + (expanded ? ', show week' : ', show month')}
          accessibilityState={{ expanded }}
          onPress={() => setExpanded(!expanded)}
          style={({ pressed }) => [styles.title, pressed && styles.pressed]}
        >
          <Text style={styles.month}>{title}</Text>
          <View
            style={[styles.chevron, { transform: [{ rotate: expanded ? '-45deg' : '135deg' }] }]}
          />
        </Pressable>}
        {(!month || today !== selected) && (!minDate || minDate <= today) && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go to today"
            onPress={() => onSelect(today)}
            style={({ pressed }) => [styles.control, pressed && styles.pressed]}
          >
            <Text style={styles.jump}>Today</Text>
          </Pressable>
        )}
        {[-1, 1].map((delta) => (
          <Pressable
            key={delta}
            accessibilityRole="button"
            accessibilityLabel={(delta < 0 ? 'Previous ' : 'Next ') + (expanded ? 'month' : 'week')}
            disabled={delta < 0 && previousDisabled}
            onPress={() => move(delta)}
            style={({ pressed }) => [
              styles.control,
              delta < 0 && previousDisabled && styles.disabled,
              pressed && styles.pressed,
            ]}
          >
            <View
              style={[styles.chevron, { transform: [{ rotate: delta < 0 ? '-135deg' : '45deg' }] }]}
            />
          </Pressable>
        ))}
      </View>}
      <View style={styles.row}>
        {weekdays.map((_, i) => (
          <Text key={i} style={[styles.cell, styles.weekday]}>
            {weekdays[(i + start) % 7]}
          </Text>
        ))}
      </View>
      {Array.from({ length: rows }, (_, week) => (
        <View style={styles.row} key={week}>
          {weekdays.map((_, i) => cell(week * 7 + i))}
        </View>
      ))}
      {expanded && stats && (
        <View style={styles.key}>
          {keys.map((mark) => (
            <View key={mark} style={[styles.row, { gap: 5 }]}>
              <Marker mark={mark} />
              <Text style={styles.caption}>{mark}</Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  calendar: { gap: 4 },
  row: { flexDirection: 'row', alignItems: 'center' },
  title: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: 3,
  },
  month: { flexShrink: 1, fontSize: 18, fontFamily: typeface.heavy, color: ink },
  chevron: { width: 9, height: 9, borderTopWidth: 2, borderRightWidth: 2, borderColor: ink },
  control: { minWidth: 44, minHeight: 44, justifyContent: 'center', alignItems: 'center' },
  jump: {
    color: accent,
    fontFamily: typeface.bold,
    fontSize: 14,
    backgroundColor: soft,
    borderRadius: 10,
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  cell: { flex: 1 },
  weekday: { fontSize: 12, fontFamily: typeface.body, textAlign: 'center', color: muted },
  day: {
    minHeight: 46,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 13,
    borderWidth: 1,
    borderColor: 'transparent',
    gap: 4,
  },
  monthDay: { minHeight: 44, borderRadius: 12, gap: 2 },
  today: { borderColor: accent, backgroundColor: soft },
  active: { backgroundColor: accent, borderColor: accent },
  disabled: { opacity: 0.3 },
  pressed: { opacity: 0.65 },
  number: { fontSize: 16, fontFamily: typeface.bold, fontVariant: ['tabular-nums'] },
  indicators: { height: 10, flexDirection: 'row', alignItems: 'center', gap: 3 },
  check: {
    width: 6,
    height: 10,
    borderRightWidth: 2,
    borderBottomWidth: 2,
    transform: [{ rotate: '45deg' }],
    marginTop: -3,
  },
  dot: { width: 9, height: 9, borderRadius: 5, borderWidth: 1.5, overflow: 'hidden' },
  half: { width: '50%', height: '100%' },
  dash: { width: 9, height: 2, borderRadius: 1 },
  key: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-around',
    gap: 8,
    marginTop: 4,
    paddingTop: 7,
    borderTopWidth: 1,
    borderColor: line,
  },
  caption: { fontFamily: typeface.body, color: muted, fontSize: 12 },
});
