import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, palette, typeface } from '@/constants/precinct';
import { Button, center, row as horizontal } from '@/components/ui';
import { Icon, Insignia } from '@/components/art/symbols';
import { AddHabit } from '../characters/add-habit';
import { QuickLog } from '../characters/quick-log';
import { CasePortrait } from '../characters/identity';
import { useAccess } from '../auth/gate';
import { router } from 'expo-router';
import { useSession } from '../session';
import { newKey } from '@/services/connected';
import { RoutineCalendar } from './routine-calendar';
import { RoutineEditor, templates } from './routine-editor';
import { RoutineFocus } from './routine-focus';
import { RoutineReview } from './routine-review';
import { CoachHint } from './coach-hint';
import { TaskRecovery } from './task-recovery';
import { RoutineRow, SmallAction } from './routine-row';
import { activity, agendaFor, schedule, type AgendaRow } from './agenda';
import { activeRoutines, blocks, firstScheduled, routineOn, type Routine } from './routines';
import { maxAmount, paces, summary, unitName } from './model';
import { accent, ink, line, muted, soft, surface } from './minimal-theme';

export type ShiftView = 'Today' | 'Month' | 'Add' | 'Routines' | 'Review';
const dayLabel = (day: string) => new Date(day + 'T12:00:00').toLocaleDateString('en', {
  weekday: 'long', month: 'long', day: 'numeric',
});

export function ShiftBoard({ tab, setTab, toTop }: {
  tab: ShiftView;
  setTab: (next: ShiftView) => void;
  toTop: () => void;
}) {
  const { shift, planner, pins, setPins, roster, onDuty, preferences, prefer, error, cue } = useSession();
  const available = onDuty.filter(m => !pins.includes(m.id));
  const pinned = onDuty.filter(m => pins.includes(m.id));
  const { day, journal, weekdays } = shift;
  const { routines, focus, hydrated, preferenceError, cloud, reminders } = planner;
  const { leaveDemo } = useAccess();
  const { sunday, viewMode, coachHiddenOn } = preferences;
  const [selection, select] = useState<string>();
  const [showPace, setShowPace] = useState(false);
  const [editor, setEditor] = useState<{ initial?: Routine }>();
  const [notice, setNotice] = useState<{ text: string; undo?: { row: AgendaRow; date: string } }>();
  const date = selection ?? day;
  const month = tab === 'Month';
  const home = tab === 'Today' || month;
  const selected = new Date(date + 'T12:00:00');
  const rowsOn = (date: string) => agendaFor({ date, today: day, routines, journal, sunday, roster, weekdays, pins });
  const rows = rowsOn(date);
  const { total, done, rest } = activity(rows);
  const active = activeRoutines(routines, day);
  const hasPace = !!pins.length || shift.pace !== 'Regular' || rows.some(({ item }) => item.goal.minimum || item.goal.stretch);
  const changeTab = (next: ShiftView) => {
    setShowPace(false);
    setNotice(undefined);
    setTab(next);
    toTop();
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
    setNotice({ text: item.title + (item.archived ? ' archived' : ' saved') });
  }
  function edit(item: Routine) {
    if (focus?.id === item.id) {
      setNotice({ text: 'Finish or discard your focus session before editing this routine.' });
      toTop();
      return;
    }
    setEditor({ initial: routines[item.id].at(-1) });
  }
  function log(row: AgendaRow, amount: number, asRest = false) {
    const { item, member } = row;
    if (member) shift.logAmount(member, date, amount, asRest);
    else planner.log(item, date, amount, asRest);
    const message = asRest ? 'Rest recorded' : !amount ? 'Entry cleared'
      : item.goal.unit === 'Check' ? 'Done' : amount + ' ' + unitName(item.goal, amount);
    setNotice({ text: item.title + ' · ' + message, undo: { row, date } });
  }
  function dismiss() {
    // Use this render's shift so undo also reverses newly awarded demo practice.
    if (notice?.undo) {
      const { row: { member, item, entry }, date } = notice.undo;
      const amount = entry?.amount ?? 0;
      if (member) {
        shift.logAmount(member, date, amount, entry?.note === 'Rest');
        if (entry?.note === 'Small step' && date === day) shift.annotate(item.id, 'Small step');
      } else planner.log(item, date, amount, entry?.note === 'Rest');
    }
    setNotice(undefined);
  }
  function saveFocus(minutes: number) {
    if (!focus) return;
    const item = routineOn(routines, focus.id, focus.day);
    if (!item || focus.day > day) {
      setNotice({ text: 'Check the session date before saving your time.' });
      return;
    }
    const previous = journal.entries[focus.day]?.[item.id];
    const total = (previous?.amount ?? 0) + minutes;
    if (total > maxAmount) {
      setNotice({ text: 'Over 99,999 minutes. Correct the daily total or session time.' });
      return;
    }
    planner.log(item, focus.day, total);
    planner.setFocus(undefined);
    setNotice({
      text: minutes + ' min added to ' + item.title,
      undo: { row: { item, entry: previous }, date: focus.day },
    });
  }
  const feedback = notice && (
    <View style={s.notice}>
      <Text accessibilityLiveRegion="polite" numberOfLines={2} style={[s.flex, s.groupLabel]}>{notice.text}</Text>
      <SmallAction label={notice.undo ? 'Undo' : 'Close'} action={dismiss} />
    </View>
  );
  const feedbackId = notice?.undo?.date === date && home && rows.some(row => row.item.id === notice.undo?.row.item.id)
    ? notice.undo.row.item.id : undefined;

  function memberButton(member: (typeof roster)[number]) {
    return (
      <Button accessibilityLabel={'Open ' + member.name + ' · ' + member.habit}
        onPress={() => router.push({ pathname: '/character', params: { id: member.id } })}
        style={[center, { width: 44 }]}>
        {viewMode === 'Detective' ? <CasePortrait member={member} size={42} /> : <Insignia kind={member.kind} size={25} />}
      </Button>
    );
  }
  function added() {
    openDate(day);
    notify('Habit added to your shift');
  }
  return (
    <View style={s.body}>
      <View style={s.heading}>
        {home ? (
          <>
            <Pressable accessibilityRole="button" accessibilityLabel={month ? 'Show week' : 'Show month calendar'}
              accessibilityState={{ expanded: month }} onPress={() => changeTab(month ? 'Today' : 'Month')}
              style={[s.flex, horizontal, { minHeight: 46, gap: 9 }]}>
              {date === day && <Icon name="calendar" color={colors.gold} size={22} />}
              <View style={s.flex}>
                <Text style={s.title}>{date === day ? 'Today’s Shift' : selected.toLocaleDateString('en', { month: 'short', day: 'numeric' })}</Text>
                <Text style={s.date}>{date === day ? dayLabel(day) : selected.toLocaleDateString('en', { weekday: 'short', year: 'numeric' })}</Text>
              </View>
              <Icon name={month ? 'up' : 'down'} color={muted} size={14} />
            </Pressable>
            {date !== day && <SmallAction label="Today" action={() => openDate(day)} />}
          </>
        ) : (
          <Button accessibilityLabel="Back to shift" onPress={() => changeTab('Today')} style={[horizontal, { flex: 1 }]}>
            <Icon name="back" size={16} color={colors.gold} />
            <Text style={[s.title, { flex: 1 }]}>{tab === 'Add' ? 'Add to shift' : tab === 'Review' ? 'Shift review' : 'Manage shift'}</Text>
          </Button>
        )}
        {hydrated && (home || tab === 'Routines') && date >= day && (
          <Button accessibilityLabel="Add to shift" onPress={() => changeTab('Add')}
            style={[horizontal, center, { backgroundColor: colors.gold, borderRadius: 15, paddingHorizontal: 12, gap: 4 }]}>
            <Icon name="plus" color={colors.ink} size={16} />
            <Text style={s.add}>Add</Text>
          </Button>
        )}
      </View>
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
          {focus && (
            <RoutineFocus focus={focus} onChange={planner.setFocus} onSave={saveFocus} />
          )}
          {home && (
            <RoutineCalendar today={day} selected={date} sunday={sunday} month={month}
              onSelect={next => { select(next === day ? undefined : next); setNotice(undefined); }}
              onPick={month ? openDate : undefined} stats={d => activity(rowsOn(d))} />
          )}
          {tab === 'Add' ? (
            <>
              {!error && date === day && (
                <>
                  <Text style={s.label}>Track a new habit</Text>
                  <View style={[horizontal, { flexWrap: 'wrap' }]}>
                    <AddHabit kind="academy" compact onAdded={added} />
                    <AddHabit kind="jail" compact onAdded={added} />
                  </View>
                </>
              )}
              <Button style={[s.card, s.option]} onPress={() => setEditor({})}>
                <Icon name="calendar" color={accent} size={23} />
                <View style={s.flex}>
                  <Text style={s.name}>Task or routine</Text>
                  <Text style={s.sub}>Set a schedule, goal or reminder</Text>
                </View>
                <Icon name="right" color={accent} size={16} />
              </Button>
              {!error && !!available.length && date === day && (
                <>
                  <Text style={s.label}>From your roster</Text>
                  <View style={s.card}>
                    {available.map((m, i) => (
                      <Button key={m.id} accessibilityLabel={'Add ' + m.habit + ' to shift'}
                        style={[s.option, !!i && s.divider]} onPress={() => {
                          setPins(old => Array.from(new Set([...old, m.id])));
                          cue('watch');
                          added();
                        }}>
                        {viewMode === 'Detective' ? <CasePortrait member={m} size={40} /> : <Insignia kind={m.kind} size={23} />}
                        <View style={s.flex}>
                          <Text style={s.name}>{m.habit}</Text>
                          <Text style={[s.sub, { color: palette[m.kind].accent }]}>
                            {m.kind === 'academy' ? 'Build' : 'Avoid'} · {m.name}
                          </Text>
                        </View>
                        <Icon name="plus" color={accent} size={18} />
                      </Button>
                    ))}
                  </View>
                </>
              )}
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
                      <Text style={[s.name, s.flex]}>{m.habit}</Text>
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
                  ? 'Set a reminder when editing a routine. Browser alerts need this tab open.'
                  : 'Choose a time and enable reminders on each routine. Times follow this device.')}</Text>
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
                    done + ' of ' + (total - rest) + ' done' + (rest ? ' · ' + rest + ' resting' : '')}</Text>
                  {date <= day && total > rest && (
                    <View style={s.track}><View style={[s.progress, { width: `${100 * done / (total - rest)}%` }]} /></View>
                  )}
                </View>
                {date === day && hasPace && (
                  <Pressable accessibilityRole="button" accessibilityLabel={'Today’s pace, ' + shift.pace}
                    accessibilityState={{ expanded: showPace }} onPress={() => setShowPace(!showPace)} style={s.mode}>
                    <Text style={s.modeText}>{shift.pace} day {showPace ? '⌃' : '⌄'}</Text>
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
                  <Text style={s.sub}>Light aims for your minimum. Stretch aims higher where you’ve set a stretch goal. Tomorrow starts fresh.</Text>
                </View>
              )}
              {date === day && viewMode === 'Coach' && coachHiddenOn !== day && !focus && (
                <CoachHint openDate={openDate} dismiss={() => prefer({ coachHiddenOn: day })} />
              )}
              {(['Roster', ...blocks] as const).map(block => {
                const group = rows.filter(row => row.member ? block === 'Roster' : row.item.block === block);
                return group.length ? (
                  <View key={block} style={s.group}>
                    <Text style={s.label}>{block}</Text>
                    <View style={s.card}>
                      {group.map((row, i) => (
                        <View key={date + row.item.id} style={i ? s.divider : undefined}>
                          {row.member && date === day && !row.member.archived ? (
                            <QuickLog member={row.member}>{memberButton(row.member)}</QuickLog>
                          ) : (
                            <RoutineRow row={row} date={date} log={log} edit={edit} showFocus={toTop} />
                          )}
                          {feedbackId === row.item.id && feedback}
                        </View>
                      ))}
                    </View>
                  </View>
                ) : null;
              })}
            </>
          ) : (
            <View style={[s.card, s.empty]}>
              <Text style={s.name}>{date < day ? 'No entries for this day' : active.length || pinned.length ? 'Nothing scheduled' : 'Start your first shift'}</Text>
              {date >= day && (
                <>
                  <Text style={s.sub}>Tap + Add to choose a roster habit or schedule a task.</Text>
                </>
              )}
            </View>
          )}
          {home && date === day && <TaskRecovery edit={edit} notify={notify} />}
        </>
      )}
      {home && (
        <View style={[horizontal, center, { gap: 16 }]}>
          <Button onPress={() => { select(undefined); changeTab('Routines'); }} style={[horizontal, center, s.flex]}>
            <Icon name="settings" color={colors.blue} size={16} />
            <Text style={s.tool}>Manage shift</Text>
          </Button>
          <Button onPress={() => changeTab('Review')} style={[horizontal, center, s.flex]}>
            <Icon name="calendar" color={colors.blue} size={16} />
            <Text style={s.tool}>Review</Text>
          </Button>
        </View>
      )}
      {editor && <RoutineEditor initial={editor.initial} day={date} today={day} sunday={sunday}
        onClose={() => setEditor(undefined)} onSave={save} />}
    </View>
  );
}

function Templates({ day, add }: { day: string; add: (item: Routine) => void }) {
  const { planner } = useSession();
  const choices = templates.filter(t => !activeRoutines(planner.routines, day).some(item => item.title === t.title));
  if (!choices.length) return null;
  return (
    <View style={s.group}>
      <Text style={s.label}>Quick add</Text>
      <View style={s.card}>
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
      </View>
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
