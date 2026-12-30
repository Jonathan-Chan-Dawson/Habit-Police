import { typeface } from '@/constants/precinct';
import { useMemo, useState } from 'react';
import { StyleSheet } from 'react-native';
import { Pressable, Text, View } from '@/components/themed';
import { useSession } from '../session';
import { accent, ink, line, muted, soft, surface } from './theme';
import { tier, units, type Entry, type Goal } from './model';
import { periods, reviewSummary, type Period, type ReviewGroup } from './review-summary';

type Props = { openDate: (date: string) => void };
const pageSize = 5;
const formatter = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' });
const stamp = (date: string) => formatter.format(new Date(date + 'T12:00:00'));

function measure(n: number, unit: Goal['unit']) {
  const word = unit === 'Minutes' ? 'min'
    : unit === 'Count' ? (n === 1 ? 'time' : 'times')
      : unit === 'Glasses' ? (n === 1 ? 'glass' : 'glasses')
        : n === 1 ? 'page' : 'pages';
  return n.toLocaleString() + ' ' + word;
}

function detail(entry: Entry) {
  const result = tier(entry);
  if (entry.note === 'Rest') return 'Skipped';
  if (entry.note) return entry.note === 'Close call' ? 'Resisted' : entry.note;
  if (entry.goal.unit === 'Check') return 'Done';
  const label = result === 'Extra' ? 'Stretch' : result === 'Done' ? 'Target met' : result;
  return entry.amount + ' / ' + measure(entry.goal.target, entry.goal.unit) + ' · ' + label;
}

function breakdown({ full, minimum, partial, rest }: ReviewGroup['counts']) {
  const wins = full + minimum;
  return [
    wins && wins + (wins === 1 ? ' win' : ' wins') + (minimum ? ' (' + minimum + ' at minimum)' : ''),
    partial && partial + ' started',
    rest && rest + ' skipped',
  ].filter(Boolean).join(' · ');
}

function Pages({ page, size, change }: {
  page: number;
  size: number;
  change: (page: number) => void;
}) {
  const count = Math.ceil(size / pageSize);
  if (count <= 1) return null;
  return (
    <View style={s.pages}>
      <Pressable accessibilityRole="button" disabled={!page} onPress={() => change(page - 1)} style={s.action}>
        <Text style={[s.link, !page && s.disabled]}>Previous</Text>
      </Pressable>
      <Text style={s.small}>{page + 1} of {count}</Text>
      <Pressable accessibilityRole="button" disabled={page + 1 >= count}
        onPress={() => change(page + 1)} style={s.action}>
        <Text style={[s.link, page + 1 >= count && s.disabled]}>Next</Text>
      </Pressable>
    </View>
  );
}

function Records({ group, openDate, tasks, insight }: Props & { group: ReviewGroup; tasks?: boolean; insight?: string }) {
  const [expanded, expand] = useState(false);
  const [page, setPage] = useState(0);
  const { title, counts, records, totals } = group;
  const amount = units.flatMap(unit => totals[unit] ? [measure(totals[unit], unit)] : []).join(' · ');
  const start = page * pageSize;
  return (
    <View style={s.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={[title, amount, breakdown(counts), insight, expanded ? 'Hide entries' : 'Show entries'].filter(Boolean).join(', ')}
        onPress={() => expand(!expanded)}
        style={({ pressed }) => [s.row, pressed && s.pressed]}
      >
        <View style={s.flex}>
          <Text style={s.title}>{title}</Text>
          {!!amount && <Text style={s.link}>{amount}</Text>}
          <Text style={s.small}>{breakdown(counts)}</Text>
          {!!insight && <Text style={s.link}>{insight}</Text>}
        </View>
        <Text style={s.indicator}>{expanded ? '−' : '+'}</Text>
      </Pressable>
      {expanded && (
        <>
          {records.slice(start, start + pageSize).map(({ date, title: name, entry }, i) => (
            <Pressable
              key={date + i}
              accessibilityRole="button"
              accessibilityLabel={name + ', ' + stamp(date) + ', ' + detail(entry) + ', open calendar'}
              onPress={() => openDate(date)}
              style={({ pressed }) => [s.row, s.divider, pressed && s.pressed]}
            >
              <View style={s.flex}>
                <Text style={s.link}>{stamp(date)}</Text>
                {(tasks || name !== title) && <Text style={s.title}>{name}</Text>}
                <Text style={s.small}>{detail(entry)}</Text>
              </View>
              <Text style={s.indicator}>›</Text>
            </Pressable>
          ))}
          <Pages page={page} size={records.length} change={setPage} />
        </>
      )}
    </View>
  );
}

export function RoutineReview({ openDate }: Props) {
  const { roster, planner: { routines }, shift: { journal, day } } = useSession();
  const [period, setPeriod] = useState<Period>(7);
  const [page, setPage] = useState(0);
  const review = useMemo(() => reviewSummary(routines, journal, day, period, roster), [routines, journal, day, period, roster]);
  const { practiceDays, counts, habits, tasks, highlight } = review;
  const start = page * pageSize;
  const hasLogs = !!(habits.length || tasks.records.length);
  return (
    <View style={s.body}>
      <View style={s.switcher} accessibilityRole="tablist">
        {periods.map(days => (
          <Pressable
            key={days}
            accessibilityRole="tab"
            accessibilityState={{ selected: period === days }}
            onPress={() => { setPeriod(days); setPage(0); }}
            style={({ pressed }) => [s.tab, period === days && s.chosen, pressed && s.pressed]}
          >
            <Text style={[s.tabLabel, period === days && s.white]}>{days} days</Text>
          </Pressable>
        ))}
      </View>
      <Text style={s.range}>{stamp(review.from)} – {stamp(day)}</Text>
      {!!habits.length && (
        <View style={s.summary} accessibilityLiveRegion="polite">
          <Text style={s.headline}>{practiceDays} {practiceDays === 1 ? 'day with a win' : 'days with wins'}</Text>
          <Text style={s.title}>{breakdown(counts)}</Text>
          <Text style={s.small}>
            Each day counts once, even when you finish several habits.
          </Text>
        </View>
      )}
      {hasLogs ? (
        <>
          <Text style={s.small}>Choose a habit to see its history.</Text>
          {habits.slice(start, start + pageSize).map(group => (
            <Records key={period + group.id} group={group} openDate={openDate}
              insight={highlight?.id === group.id ? highlight.text : undefined} />
          ))}
          <Pages page={page} size={habits.length} change={setPage} />
          {!!tasks.records.length && (
            <Records key={'tasks' + period} group={tasks} tasks openDate={openDate} />
          )}
        </>
      ) : (
        <View style={s.summary}>
          <Text style={s.title}>No progress logged for these dates</Text>
          <Text style={s.small}>Log a habit or task at HQ, or choose a longer period to look back.</Text>
        </View>
      )}
      <Text style={s.small}>
        “Avoided” and “Resisted” both count as wins.
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  body: { gap: 12 },
  switcher: { flexDirection: 'row', borderRadius: 15, backgroundColor: surface, borderWidth: 1, borderColor: line, padding: 3 },
  tab: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
  chosen: { backgroundColor: accent },
  tabLabel: { textAlign: 'center', color: muted, fontFamily: typeface.bold, fontSize: 14 },
  white: { color: surface },
  range: { fontFamily: typeface.body, textAlign: 'center', fontSize: 14, color: muted },
  summary: { borderRadius: 16, backgroundColor: soft, padding: 16, gap: 8 },
  headline: { fontSize: 24, fontFamily: typeface.heavy, color: accent },
  title: { color: ink, fontSize: 16, fontFamily: typeface.bold },
  small: { fontFamily: typeface.body, color: muted, fontSize: 14, lineHeight: 20 },
  card: { backgroundColor: surface, borderWidth: 1, borderColor: line, borderRadius: 16, overflow: 'hidden' },
  row: { paddingHorizontal: 16, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  divider: { borderTopWidth: 1, borderColor: line },
  flex: { flex: 1, gap: 4 },
  link: { color: accent, fontSize: 15, fontFamily: typeface.bold },
  indicator: { fontFamily: typeface.body, color: accent, fontSize: 22 },
  pages: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center' },
  action: { minHeight: 44, paddingHorizontal: 14, justifyContent: 'center' },
  pressed: { opacity: 0.65 },
  disabled: { color: muted, opacity: 0.5 },
});
