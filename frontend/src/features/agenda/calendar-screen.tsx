import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, typeface } from '@/constants/precinct';
import { Button, center, row as horizontal } from '@/components/ui';
import { Icon, Insignia } from '@/components/art/symbols';
import { HabitForm } from '../characters/add-habit';
import { QuickLog } from '../characters/quick-log';
import { CasePortrait } from '../characters/identity';
import { useAccess } from '../auth/gate';
import { router } from 'expo-router';
import { AmountSheet } from './measure';
import { useSession } from '../session';
import { newKey } from '@/services/connected';
import { focusMission, focusSummary, type Focus } from './focus';
import { RoutineCalendar } from './routine-calendar';
import { RoutineEditor, templates } from './routine-editor';
import { ReminderButton } from './reminder-button';
import { RoutineReview } from './routine-review';
import { CoachHint } from './coach-hint';
import { TaskRecovery } from './task-recovery';
import { RoutineRow, SmallAction, FocusButton } from './routine-row';
import { dailyList, dayStats, assignmentsOn, agendaFor, schedule, type AgendaRow } from './schedule';
import { activeRoutines, firstScheduled, type Routine } from './routines';
import { paces, summary, unitName } from './model';
import { accent, ink, line, muted, soft, surface } from './theme';

export type ShiftView = 'Today' | 'Month' | 'Add' | 'Routines' | 'Review';
const dayLabel = (day: string) => new Date(day + 'T12:00:00').toLocaleDateString('en', {
  weekday: 'long', month: 'long', day: 'numeric',
});

function CalendarTimer({ focus, day }: { focus: Focus; day: string }) {
  const { openMission } = useSession();
  const { date, detail, action } = focusSummary(focus, day);
  return (
    <Button onPress={() => openMission(focusMission(focus).id)}
      accessibilityLabel={action + ' · ' + focus.title + ', ' + date + ', ' + detail}
      style={[horizontal, { gap: 10, paddingHorizontal: 13, paddingVertical: 10, backgroundColor: soft, borderRadius: 14 }]}>
      <Icon name="clock" size={21} color={colors.gold} />
      <View style={s.flex}>
        <Text style={s.name}>{focus.title}</Text>
        <Text style={s.sub}>{date} · {detail}</Text>
      </View>
      <Text style={s.tool}>{action}</Text>
      <Icon name="right" size={14} color={colors.blue} />
    </Button>
  );
}

export function ShiftBoard({ tab, setTab, toTop }: {
  tab: ShiftView;
  setTab: (next: ShiftView) => void;
  toTop: () => void;
}) {
  const { shift, planner, confirmChange, pins, setPins, roster, onDuty, preferences, prefer, error, missions, openMission, appearance, reload } = useSession();
  const pinned = onDuty.filter(m => pins.includes(m.id));
  const { day, journal, weekdays } = shift;
  const { routines, focus, hydrated, preferenceError, cloud, reminders } = planner;
  const { leaveDemo } = useAccess();
  const { sunday, viewMode, coachHiddenOn } = preferences;
  const [selection, select] = useState<string>();
  const [showPace, setShowPace] = useState(false);
  const [editor, setEditor] = useState<{ initial?: Routine }>();
  const [notice, setNotice] = useState<{ text: string; undo?: { row: AgendaRow; date: string; amount: number; rest: boolean } }>();
  const date = selection ?? day;
  const month = tab === 'Month';
  const home = tab === 'Today' || month;
  const selected = new Date(date + 'T12:00:00');
  const rowsOn = (date: string) => agendaFor({ date, today: day, routines, journal, sunday, roster, weekdays, pins, starts: shift.starts });
  const rows = rowsOn(date);
  const assignments = assignmentsOn(missions, date, day);
  const list = dailyList(rows, assignments, reminders.times);
  const { total, done, rest } = dayStats(rows, assignments);
  const active = activeRoutines(routines, day);
  const hasPace = shift.pace !== 'Regular' || rows.some(({ item }) => item.goal.minimum || item.goal.stretch);
  const changeTab = (next: ShiftView) => {
    setShowPace(false);
    setNotice(undefined);
    setTab(next);
  };
  function openDate(next: string) {
    changeTab('Today');
    select(next === day ? undefined : next);
  }
  function notify(text: string) {
    setNotice({ text });
  }
  function save(item: Routine) {
    planner.save(item);
    setEditor(undefined);
    const first = firstScheduled(item);
    openDate(first > day && !item.archived ? first : day);
    confirmChange(item.title + (item.archived ? ' archived' : ' saved'));
  }
  function edit(item: Routine) {
    if (focus?.id === item.id) {
      setNotice({ text: 'Finish or discard your focus session before editing this routine.' });
      toTop();
      return;
    }
    setEditor({ initial: routines[item.id].at(-1) });
  }
  function log(row: AgendaRow, amount: number, asRest = false, checked?: number[]) {
    const { item, member } = row;
    if (member) shift.logAmount(member, date, amount, asRest);
    else planner.log(item, date, amount, asRest, checked);
    if (checked && !amount) { setNotice(undefined); return; }
    const message = asRest ? 'Rest recorded' : !amount ? 'Entry cleared'
      : item.goal.unit === 'Check' ? 'Done' : amount + ' ' + unitName(item.goal, amount);
    setNotice({ text: item.title + ' · ' + message, undo: { row, date, amount, rest: asRest } });
  }
  function dismiss() {
    // Use this render's shift so undo also reverses newly awarded demo practice.
    if (notice?.undo) {
      const { row: { member, item, entry }, date } = notice.undo;
      const amount = entry?.amount ?? 0;
      if (member) {
        shift.logAmount(member, date, amount, entry?.note === 'Rest');
        if (entry?.note === 'Small step' && date === day) shift.annotate(item.id, 'Small step');
      } else planner.log(item, date, amount, entry?.note === 'Rest', entry?.checked);
    }
    setNotice(undefined);
  }
  // A timer can add minutes after a manual log. Never undo over the newer total.
  const undo = notice?.undo;
  const current = undo && journal.entries[undo.date]?.[undo.row.item.id];
  const unchanged = !undo || ((current?.amount ?? 0) === undo.amount && (current?.note === 'Rest') === undo.rest);
  const feedback = notice && unchanged && (
    <View style={s.notice}>
      <Text accessibilityLiveRegion="polite" numberOfLines={2} style={[s.flex, s.groupLabel]}>{notice.text}</Text>
      <SmallAction label={notice.undo ? 'Undo' : 'Close'} action={dismiss} />
    </View>
  );
  const feedbackId = notice?.undo?.date === date && home && rows.some(row => row.item.id === notice.undo?.row.item.id)
    ? notice.undo.row.item.id : undefined;

  function memberButton(member: (typeof roster)[number]) {
    return (
      <Button accessibilityLabel={'Open ' + (appearance.names ? member.name + ' · ' : '') + member.habit}
        onPress={() => router.push({ pathname: '/character', params: { id: member.id } })}
        style={[center, { width: 44 }]}>
        {appearance.portraits ? <CasePortrait member={member} size={42} /> : <Insignia kind={member.kind} size={25} />}
      </Button>
    );
  }
  function added(title: string, first: string) {
    openDate(first);
    confirmChange(first === day ? title + ' added to today' : title + ' starts ' + new Date(first + 'T12:00:00').toLocaleDateString('en', { month: 'short', day: 'numeric' }));
  }
  return (
    <View style={s.body}>
      <View style={s.heading}>
        {home ? (
          <>
            <View style={s.flex}>
              <Text style={s.title}>{month ? 'Calendar' : date === day ? 'Today' : selected.toLocaleDateString('en', { month: 'short', day: 'numeric' })}</Text>
              <Text style={s.date}>{selected.toLocaleDateString('en', month || date === day ? { weekday: 'short', month: 'short', day: 'numeric' } : { weekday: 'long' })}</Text>
            </View>
            {date !== day && <Button onPress={() => openDate(day)} style={center}><Text style={s.tool}>Today</Text></Button>}
            <Button accessibilityLabel={month ? 'Show week' : 'Show month calendar'}
              accessibilityState={{ expanded: month }} onPress={() => changeTab(month ? 'Today' : 'Month')}
              style={[horizontal, center, { gap: 5, paddingHorizontal: 9, backgroundColor: surface, borderRadius: 13 }]}>
              <Icon name="calendar" color={colors.blue} size={18} />
              {date === day && <Text style={s.tool}>{month ? 'Week' : 'Month'}</Text>}
            </Button>
          </>
        ) : (
          <Text style={[s.title, { flex: 1, paddingVertical: 8 }]}>{tab === 'Add' ? 'Add to ' + (date === day ? 'today' : selected.toLocaleDateString('en', { weekday: 'short', month: 'short', day: 'numeric' })) : tab === 'Review' ? 'Progress' : 'Manage'}</Text>
        )}
        {hydrated && (home || tab === 'Routines') && date >= day && (
          <Button accessibilityLabel="Add to calendar" onPress={() => changeTab('Add')}
            style={[horizontal, center, { backgroundColor: colors.gold, borderRadius: 15, paddingHorizontal: 12, gap: 4 }]}>
            <Icon name="plus" color={colors.ink} size={16} />
            <Text style={s.add}>Add</Text>
          </Button>
        )}
      </View>
      {error && <SmallAction label="Offline · Retry connection" action={reload} />}
      {!feedbackId && feedback}
      {(shift.storageError || preferenceError) && (
        <View style={s.error}>
          <Text accessibilityRole="alert" style={[s.flex, s.sub]}>
            {planner.conflict ? 'Another window saved changes. Note your unsaved edits here, then reopen to load the newer list.'
              : !hydrated ? 'Couldn’t read your saved list. Your original data is untouched.'
              : 'Couldn’t save on this device. Keep this screen open and retry.'}
          </Text>
          {!planner.conflict && <SmallAction label="Retry" action={planner.retry} />}
        </View>
      )}
      {hydrated && (
        <>
          {home && (
            <RoutineCalendar today={day} selected={date} sunday={sunday} month={month}
              onSelect={next => { select(next === day ? undefined : next); setNotice(undefined); }}
              onPick={month ? openDate : undefined} stats={d => dayStats(rowsOn(d), assignmentsOn(missions, d, day))} />
          )}
          {home && date === day && focus && <CalendarTimer focus={focus} day={day} />}
          {tab === 'Add' ? (
            <>
              {!error && <HabitForm kind="academy" start={date} onAdded={added} />}
              <Button accessibilityLabel="Add a task" style={[s.card, s.option]} onPress={() => setEditor({})}>
                <Icon name="missions" color={colors.blue} size={22} />
                <View style={s.flex}>
                  <Text style={s.name}>Add a task or checklist</Text>
                  <Text style={s.sub}>One task, with optional steps</Text>
                </View>
                <Icon name="right" color={colors.blue} size={16} />
              </Button>
              <Templates day={date} add={save} />
            </>
          ) : tab === 'Review' ? (
            <RoutineReview openDate={openDate} />
          ) : tab === 'Routines' ? (
            <>
              {!!pinned.length && (
                <View style={s.card}>
                  {pinned.map((m, i) => (
                    <View key={m.id} style={[s.option, !!i && s.divider]}>
                      {memberButton(m)}
                      <View style={s.flex}>
                        <Text style={s.name}>{m.habit}</Text>
                        {shift.starts[m.id] > day && <Text style={s.sub}>Starts {dayLabel(shift.starts[m.id])}</Text>}
                      </View>
                      <ReminderButton member={m} />
                      <SmallAction label="Unpin" name={'Unpin ' + m.habit}
                        action={() => setPins(old => old.filter(id => id !== m.id))} />
                    </View>
                  ))}
                </View>
              )}
              {!!active.length && (
                <View style={s.card}>
                  {active.map((item, i) => {
                    const stats = summary(journal, item.id, day, 30);
                    return (
                      <Pressable key={item.id} accessibilityRole="button"
                        accessibilityLabel={'Edit ' + item.title} onPress={() => edit(item)}
                        style={({ pressed }) => [s.option, !!i && s.divider, pressed && s.pressed]}>
                        <View style={s.flex}>
                          <Text style={s.name}>{item.title}</Text>
                          <Text style={s.sub}>{[schedule(item), item.block, item.reminder ? 'Reminder ' + item.time : item.time,
                            item.goal.unit !== 'Check' && item.goal.target + ' ' + unitName(item.goal, item.goal.target),
                          ].filter(Boolean).join(' · ')}</Text>
                          {!item.once && item.start > day && <Text style={s.sub}>Starts {dayLabel(item.start)}</Text>}
                          {!item.once && stats.recorded > 0 && (
                            <Text style={s.stat}>
                              {stats.wins} {stats.wins === 1 ? 'practice day' : 'practice days'} in the last 30{stats.minimum ? ' · ' + stats.minimum + ' at minimum' : ''}
                            </Text>
                          )}
                        </View>
                        <Text style={s.arrow}>›</Text>
                      </Pressable>
                    );
                  })}
                </View>
              )}
              <Text style={s.sub}>Routine changes apply from today. Earlier check-ins stay on your calendar.</Text>
              <TaskRecovery archived edit={edit} notify={notify} />
              <View style={s.heading}>
                <Text style={s.groupLabel}>Week starts on</Text>
                <SmallAction label={sunday ? 'Sunday' : 'Monday'} action={() => prefer({ sunday: !sunday })} />
              </View>
              <View style={[s.card, s.empty]}>
                <View style={s.heading}>
                  <Text style={[s.groupLabel, { flex: 1 }]}>Device reminders</Text>
                  <SmallAction label={reminders.enabled ? 'Turn off' : 'Allow alerts'}
                    action={() => reminders.toggle(!reminders.enabled)} />
                </View>
                <Text style={s.sub}>{reminders.problem || (Platform.OS === 'web'
                  ? 'Use the bell on a habit or mission, or set a time on a task. Keep this tab open for alerts.'
                  : 'Use the bell for habits and missions, or choose a time on a task. Times follow this device.')}</Text>
                <View style={s.heading}>
                  <Text style={[s.groupLabel, { flex: 1 }]}>Cloud backup · {cloud.status}</Text>
                  {cloud.available && <SmallAction label="Sync now" action={() => cloud.sync()} />}
                  {leaveDemo && <SmallAction label="Sign in" action={leaveDemo} />}
                </View>
                <Text style={s.sub}>{cloud.available
                  ? 'Your plan, check-ins, focus timer and home view sync with this account. Alert permission stays on each device.'
                  : 'This demo saves locally. Cloud backup requires the signed-in version.'}</Text>
                {cloud.status === 'Conflicting edits' && (
                  <>
                    <Text style={s.sub}>The same records changed on two devices. Choose which edits to keep for those records. Other changes will merge.</Text>
                    <View style={s.heading}>
                      <SmallAction label="Keep device" action={() => cloud.sync('device')} />
                      <SmallAction label="Keep cloud" action={() => cloud.sync('cloud')} />
                    </View>
                  </>
                )}
              </View>
            </>
          ) : total ? (
            <>
              <View style={s.heading}>
                <View style={s.flex}>
                  <Text style={s.groupLabel}>{date > day ? total + ' planned' : rest === total ? 'Rest day' :
                    'Checklist · ' + done + ' of ' + (total - rest) + ' done' + (rest ? ' · ' + rest + ' resting' : '')}</Text>
                  {date <= day && total > rest && (
                    <View style={s.track}><View style={[s.progress, { width: `${100 * done / (total - rest)}%` }]} /></View>
                  )}
                </View>
                {date === day && hasPace && (
                  <Pressable accessibilityRole="button" accessibilityLabel={'Daily goals, ' + shift.pace}
                    accessibilityState={{ expanded: showPace }} onPress={() => setShowPace(!showPace)} style={s.mode}>
                    <View style={[horizontal, { gap: 4 }]}>
                      <Text style={s.modeText}>{shift.pace === 'Regular' ? 'Goals' : shift.pace + ' goals'}</Text>
                      <Icon name={showPace ? 'up' : 'down'} color={accent} size={15} />
                    </View>
                  </Pressable>
                )}
              </View>
              {date === day && showPace && hasPace && (
                <View style={s.group}>
                  <View style={s.heading}>
                    {paces.map(pace => (
                      <Pressable key={pace} accessibilityRole="button" accessibilityState={{ selected: pace === shift.pace }}
                        style={[s.mode, s.pace, pace === shift.pace && s.on]}
                        onPress={() => { shift.setPace(pace); setShowPace(false); }}>
                        <Text style={[s.modeText, pace === shift.pace && { color: surface }]}>{pace}</Text>
                      </Pressable>
                    ))}
                  </View>
                  <Text style={s.sub}>For today only, Light uses your minimum and Stretch uses your higher goal when available.</Text>
                </View>
              )}
              {date === day && (preferences.coaching ?? viewMode === 'Coach') && coachHiddenOn !== day && !focus && (
                <CoachHint openDate={openDate} dismiss={() => prefer({ coachHiddenOn: day })} />
              )}
              <View style={s.card}>
                {list.map((part, i) => {
                  if ('mission' in part) {
                    const m = part.mission;
                    const status = !m.active ? 'Finished' : m.pausedAt || m.local?.pausedAt ? 'Paused' : m.startedAt ? 'In progress' : '';
                    return (
                      <View key={'mission:' + m.id} style={[horizontal, { paddingHorizontal: 14 }, !!i && s.divider]}>
                        <Button onPress={() => openMission(m.id)} style={[horizontal, s.flex, { gap: 12, paddingVertical: 10 }]}>
                          <Icon name={m.active ? 'target' : 'check'} color={m.active ? colors.gold : accent} size={22} />
                          <View style={s.flex}>
                            <Text style={s.name}>{m.title}</Text>
                            <Text style={s.sub}>{[part.time, 'Mission', status, m.minutes ? m.minutes + ' min' : ''].filter(Boolean).join(' · ')}</Text>
                          </View>
                          <Icon name="right" color={colors.muted} size={14} />
                        </Button>
                        <ReminderButton mission={m} />
                      </View>
                    );
                  }
                  const { row } = part;
                  const { member, item } = row;
                  return (
                    <View key={date + item.id} style={i ? s.divider : undefined}>
                      {member && date === day && !member.archived ? (
                        <QuickLog member={member} calendar>
                          <View style={[horizontal, { flexWrap: 'wrap', gap: 8 }]}>
                            <SmallAction label="Habit details" name={'Open ' + member.habit}
                              action={() => router.push({ pathname: '/character', params: { id: member.id } })} />
                            {item.goal.unit === 'Minutes' && <FocusButton row={row} />}
                          </View>
                        </QuickLog>
                      ) : (
                        <RoutineRow row={row} date={date} log={log} edit={edit} />
                      )}
                      {feedbackId === item.id && feedback}
                    </View>
                  );
                })}
              </View>
            </>
          ) : (
            <View style={[s.card, s.empty]}>
              <Text style={s.name}>{date < day ? 'No entries for this day' : active.length || pinned.length ? 'Nothing scheduled' : 'Add your first habit'}</Text>
              {date >= day && <Text style={s.sub}>Tap + Add to plan a habit or task.</Text>}
            </View>
          )}
          {home && date < day && onDuty.some(m => m.kind === 'academy' && !rows.some(row => row.item.id === m.id)) && (
            <PastEntry date={date} />
          )}
          {home && date === day && <TaskRecovery edit={edit} notify={notify} />}
        </>
      )}
      {home && (
        <View style={[horizontal, center, { gap: 16 }]}>
          <Button onPress={() => { select(undefined); changeTab('Routines'); }} style={[horizontal, center, s.flex]}>
            <Icon name="settings" color={colors.blue} size={16} />
            <Text style={s.tool}>Manage</Text>
          </Button>
          <Button onPress={() => changeTab('Review')} style={[horizontal, center, s.flex]}>
            <Icon name="calendar" color={colors.blue} size={16} />
            <Text style={s.tool}>Progress</Text>
          </Button>
        </View>
      )}
      {editor && <RoutineEditor initial={editor.initial} day={date} today={day} sunday={sunday}
        onClose={() => setEditor(undefined)} onSave={save} />}
    </View>
  );
}

function PastEntry({ date }: { date: string }) {
  const { onDuty, shift } = useSession();
  const [open, toggle] = useState(false);
  const [id, select] = useState<string>();
  const missing = onDuty.filter(m => m.kind === 'academy' && !shift.journal.entries[date]?.[m.id] && m.lastSeen !== date);
  const member = missing.find(m => m.id === id);
  if (!missing.length) return null;
  return (
    <View style={s.group}>
      <SmallAction label={open ? 'Cancel' : 'Log a missed practice'} action={() => toggle(!open)} />
      {open && (member ? <AmountSheet key={date} member={member} day={date} close={() => select(undefined)} />
        : missing.map(m => <SmallAction key={m.id} label={m.habit} action={() => select(m.id)} />))}
    </View>
  );
}

function Templates({ day, add }: { day: string; add: (item: Routine) => void }) {
  const { planner } = useSession();
  const [expanded, expand] = useState(false);
  const choices = templates.filter(t => !activeRoutines(planner.routines, day).some(item => item.title === t.title));
  if (!choices.length) return null;
  return (
    <View style={s.group}>
      <Button style={[horizontal, center]} accessibilityState={{ expanded }} onPress={() => expand(!expanded)}>
        <Text style={s.tool}>Routine templates</Text>
        <Icon name={expanded ? 'up' : 'down'} color={colors.blue} size={14} />
      </Button>
      {expanded && <View style={s.card}>
        {choices.map(({ title, detail, ...item }, i) => (
          <Pressable accessibilityRole="button" accessibilityLabel={'Add ' + title + ', ' + detail}
            key={title} style={({ pressed }) => [s.option, !!i && s.divider, pressed && s.pressed]}
            onPress={() => add({ ...item, title, id: 'routine-' + newKey(), start: day, once: false, time: '' })}>
            <View style={s.flex}>
              <Text style={s.name}>{title}</Text>
              <Text style={s.sub}>{detail}</Text>
            </View>
            <Text style={s.arrow}>+</Text>
          </Pressable>
        ))}
      </View>}
    </View>
  );
}

const s = StyleSheet.create({
  date: { fontFamily: typeface.body, fontSize: 13, color: muted },
  tool: { fontSize: 14, fontFamily: typeface.heavy, color: colors.blue },
  add: { fontSize: 15, fontFamily: typeface.heavy, color: colors.ink },
  mode: { borderColor: line, borderWidth: 1, borderRadius: 13, minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, backgroundColor: surface },
  modeText: { color: accent, fontSize: 14, fontFamily: typeface.bold },
  pace: { flex: 1, paddingHorizontal: 2, alignItems: 'center' },
  on: { backgroundColor: accent, borderColor: accent },
  body: { gap: 10, paddingTop: 6 },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  flex: { flex: 1, gap: 4 },
  title: { fontSize: 21, fontFamily: typeface.heavy, color: ink, letterSpacing: -0.5 },
  sub: { fontFamily: typeface.body, color: muted, fontSize: 14, lineHeight: 20 },
  group: { gap: 9 },
  label: { color: muted, textTransform: 'uppercase', fontFamily: typeface.heavy, fontSize: 12, letterSpacing: 1, paddingLeft: 2 },
  card: { backgroundColor: surface, borderRadius: 18, borderWidth: 1, borderColor: line, overflow: 'hidden' },
  empty: { gap: 8, padding: 15 },
  option: { paddingHorizontal: 16, paddingVertical: 13, flexDirection: 'row', gap: 12, alignItems: 'center' },
  groupLabel: { fontSize: 14, fontFamily: typeface.bold, color: ink },
  name: { fontSize: 16, fontFamily: typeface.bold, color: ink },
  arrow: { fontSize: 23, color: accent, fontFamily: typeface.body },
  divider: { borderTopWidth: 1, borderColor: line },
  pressed: { opacity: 0.65 },
  track: { height: 5, backgroundColor: soft, borderRadius: 10, marginTop: 5 },
  progress: { backgroundColor: accent, height: 5, borderRadius: 10 },
  error: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: soft, borderRadius: 12, padding: 12 },
  notice: { flexDirection: 'row', paddingVertical: 6, paddingHorizontal: 12, borderRadius: 14, gap: 8, alignItems: 'center', backgroundColor: soft },
  stat: { fontFamily: typeface.body, color: accent, fontSize: 13 },
});
