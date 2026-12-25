import { useState } from 'react';
import { Modal, ScrollView, View } from 'react-native';
import { Icon } from '@/components/art/symbols';
import { Button, Label, center, row } from '@/components/ui';
import { colors } from '@/constants/precinct';
import { localDay } from '@/services/attempt';
import { useSession } from '../session';
import { achieved, summary, tier, type Entry, unitName } from './model';
import { AmountSheet } from './measure';

const mint = '#91ebd3';
export function CalendarLink({ compact = false }: { compact?: boolean }) {
  const [open, show] = useState(false);
  return (
    <>
      <Button
        accessibilityLabel="Open habit calendar"
        style={[row, center, { gap: 6, backgroundColor: '#263c59', borderRadius: 13, paddingHorizontal: 12 }]}
        onPress={() => show(true)}
      >
        <Icon name="calendar" color={colors.blue} size={19} />
        {!compact && <Label size={14} weight="bold" color={colors.blue}>Calendar</Label>}
      </Button>
      {open && <Calendar close={() => show(false)} />}
    </>
  );
}

function Calendar({ close }: { close: () => void }) {
  const { shift, roster, preferences, connected, motion, pins } = useSession();
  const { day, journal } = shift;
  const [selected, select] = useState(day);
  // Start the horizontal picker on a visible selection, even with a stale pin.
  const available = roster.filter(
    (m) => !m.archived || Object.values(journal.entries).some((day) => day[m.id]),
  );
  const [initial] = useState(() =>
    available.find((m) => !m.archived && pins.includes(m.id))?.id ??
    available.find((m) => !m.archived && m.kind === 'academy')?.id ??
    available[0]?.id,
  );
  const [id, choose] = useState(initial);
  const [editing, edit] = useState(false);
  const [period, setPeriod] = useState(7);
  const member = available.find((m) => m.id === id);
  const when = new Date(selected + 'T12:00:00');
  const first = new Date(when.getFullYear(), when.getMonth(), 1, 12);
  const count = new Date(when.getFullYear(), when.getMonth() + 1, 0).getDate();
  const offset = (first.getDay() + (preferences.sunday ? 0 : 6)) % 7;
  const entry = journal.entries[selected]?.[id];
  const stats = summary(journal, id, day, period);
  const status = (e?: Entry) =>
    !e
      ? 'No entry'
      : tier(e) +
        (e.amount && e.goal.unit !== 'Check'
          ? ' · ' + e.amount + '/' + e.goal.target + ' ' + unitName(e.goal)
          : '');
  function move(delta: number) {
    const next = new Date(first);
    next.setMonth(first.getMonth() + delta);
    select(localDay(next).slice(0, 7) === day.slice(0, 7) ? day : localDay(next));
  }
  return (
    <Modal transparent onRequestClose={close} animationType={motion ? 'fade' : 'none'}>
      <View style={[center, { flex: 1, backgroundColor: '#091221de', padding: 8 }]}>
        <View
          style={{
            width: '100%',
            maxWidth: 460,
            maxHeight: '94%',
            backgroundColor: '#1c2d46',
            borderRadius: 22,
            padding: 14,
            gap: 8,
          }}
        >
          <View style={row}>
            <Label weight="heavy" size={21} style={{ flex: 1 }}>
              Habit calendar
            </Label>
            <Button
              onPress={close}
              accessibilityLabel="Close calendar"
              style={{ paddingHorizontal: 8 }}
            >
              <Label color={colors.blue}>Done</Label>
            </Button>
          </View>
          <ScrollView contentContainerStyle={{ gap: 12, paddingBottom: 8 }}>
            <ScrollView horizontal contentContainerStyle={{ gap: 7 }}>
              {available
                .sort((a, b) => Number(b.id === initial) - Number(a.id === initial))
                .map((m) => (
                  <Button
                    key={m.id}
                    onPress={() => choose(m.id)}
                    accessibilityState={{ selected: m.id === id }}
                    style={[
                      center,
                      {
                        borderRadius: 13,
                        paddingHorizontal: 13,
                        backgroundColor: m.id === id ? mint : '#101c30',
                      },
                    ]}
                  >
                    <Label weight="bold" size={14} color={m.id === id ? colors.ink : colors.paper}>
                      {m.habit}
                    </Label>
                  </Button>
                ))}
            </ScrollView>
            {!member ? (
              <Label>Add a habit to start your calendar.</Label>
            ) : (
              <>
                <View style={[row, { justifyContent: 'space-between' }]}>
                  <Button
                    accessibilityLabel="Previous month"
                    style={[center, { width: 44 }]}
                    onPress={() => move(-1)}
                  >
                    <Label size={22}>‹</Label>
                  </Button>
                  <Button onPress={() => select(day)} accessibilityLabel="Return to today">
                    <Label weight="heavy">
                      {first.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
                    </Label>
                  </Button>
                  <Button
                    accessibilityLabel="Next month"
                    disabled={selected.slice(0, 7) === day.slice(0, 7)}
                    style={[
                      center,
                      { width: 44, opacity: selected.slice(0, 7) === day.slice(0, 7) ? 0.35 : 1 },
                    ]}
                    onPress={() => move(1)}
                  >
                    <Label size={22}>›</Label>
                  </Button>
                </View>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                  {(preferences.sunday ? 'SMTWTFS' : 'MTWTFSS').split('').map((v, i) => (
                    <View key={i} style={[center, { width: '14.28%' }]}>
                      <Label color={colors.muted} size={12}>
                        {v}
                      </Label>
                    </View>
                  ))}
                  {Array.from({ length: count + offset }, (_, i) => {
                    const n = i - offset + 1;
                    if (n < 1) return <View key={i} style={{ width: '14.28%' }} />;
                    const date = selected.slice(0, 8) + String(n).padStart(2, '0');
                    const e = journal.entries[date]?.[id];
                    const win = achieved(e);
                    const symbol =
                      tier(e) === 'Minimum'
                        ? '◐'
                        : win
                          ? '✓'
                          : e?.note === 'Rest'
                            ? '–'
                            : e
                              ? '•'
                              : '';
                    return (
                      <Button
                        key={i}
                        disabled={date > day}
                        accessibilityLabel={date + ' · ' + status(e)}
                        accessibilityState={{ selected: selected === date }}
                        onPress={() => select(date)}
                        style={{ width: '14.28%', opacity: date > day ? 0.3 : 1, padding: 2 }}
                      >
                        <View
                          style={[
                            center,
                            {
                              borderRadius: 11,
                              minHeight: 41,
                              borderWidth: 1.5,
                              borderColor: selected === date ? colors.gold : 'transparent',
                              backgroundColor: win ? '#1b574f' : e ? '#344965' : '#142239',
                            },
                          ]}
                        >
                          <Label weight="bold" size={14} color={win ? mint : colors.paper}>
                            {n}
                          </Label>
                          {!!symbol && (
                            <Label size={11} color={win ? mint : colors.blue}>
                              {symbol}
                            </Label>
                          )}
                        </View>
                      </Button>
                    );
                  })}
                </View>
                <Label color={colors.muted} size={12}>
                  ✓ Target ◐ Minimum • Note or progress – Rest
                </Label>
                <View
                  style={[
                    row,
                    { gap: 8, backgroundColor: '#112138', padding: 12, borderRadius: 14 },
                  ]}
                >
                  <View style={{ flex: 1, gap: 4 }}>
                    <Label size={13} color={colors.blue}>
                      {when.toLocaleDateString(undefined, {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </Label>
                    <Label weight="bold">{status(entry)}</Label>
                  </View>
                  {member.kind === 'academy' && !member.archived && (
                    <Button style={[center, { paddingHorizontal: 10 }]} onPress={() => edit(true)}>
                      <Label weight="bold" color={mint}>
                        {entry ? 'Edit entry' : 'Add entry'}
                      </Label>
                    </Button>
                  )}
                </View>
                <View style={[row, { gap: 8, flexWrap: 'wrap' }]}>
                  {[7, 30, 90].map((n) => (
                    <Button
                      key={n}
                      onPress={() => setPeriod(n)}
                      accessibilityState={{ selected: period === n }}
                      style={[
                        center,
                        {
                          flexGrow: 1,
                          backgroundColor: period === n ? '#395576' : '#13243a',
                          borderRadius: 13,
                        },
                      ]}
                    >
                      <Label weight="bold" size={14}>
                        {n} days
                      </Label>
                    </Button>
                  ))}
                </View>
                <Label weight="heavy" size={17}>
                  Last {period} days · {member.habit}
                </Label>
                <Label size={14}>
                  {stats.recorded} {stats.recorded === 1 ? 'day' : 'days'} recorded
                  {member.kind === 'academy' &&
                    ' · ' +
                      stats.wins +
                      (stats.wins === 1 ? ' goal met' : ' goals met') +
                      (stats.minimum ? ' (' + stats.minimum + ' at minimum)' : '') +
                      ' · ' +
                      stats.rests +
                      (stats.rests === 1 ? ' rest day' : ' rest days')}
                </Label>
                {Object.entries(stats.totals)
                  .filter(([unit]) => unit !== 'Check')
                  .map(([unit, n]) => (
                    <Label key={unit} color={mint} weight="bold">
                      {n} {unit.toLowerCase()} logged
                    </Label>
                  ))}
              </>
            )}
            <Label size={13} color={colors.muted}>
              {connected
                ? 'This device’s journal only. See Police Report for filed evidence.'
                : 'Demo entries last until you reload. Past entries never award XP.'}
            </Label>
          </ScrollView>
          {editing && member && (
            <AmountSheet day={selected} member={member} close={() => edit(false)} />
          )}
        </View>
      </View>
    </Modal>
  );
}
