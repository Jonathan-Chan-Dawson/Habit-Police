import { useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAccess } from '../auth/gate';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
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
import { accent, ink, line, muted, paper, soft, surface } from './minimal-theme';

const tabs = ['Today', 'Calendar', 'Routines', 'Review'] as const;
type Tab = (typeof tabs)[number];
const dayLabel = (day: string) => new Date(day + 'T12:00:00').toLocaleDateString('en', {
  weekday: 'long', month: 'long', day: 'numeric',
});

export function DailyPlanner({ fromGame = false }: { fromGame?: boolean }) {
  const { shift, planner, pins, roster, preferences, prefer, changeView } = useSession();
  const { day, journal, weekdays } = shift;
  const { routines, focus, hydrated, saving, preferenceError, cloud, reminders } = planner;
  const { leaveDemo } = useAccess();
  const { sunday, viewMode, coachHiddenOn } = preferences;
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [tab, setTab] = useState<Tab>('Today');
  const [selection, select] = useState<string>();
  const [showPace, setShowPace] = useState(false);
  const [editor, setEditor] = useState<{ initial?: Routine }>();
  const [notice, setNotice] = useState<{ text: string; undo?: { row: AgendaRow; date: string } }>();
  const date = tab === 'Calendar' && selection ? selection : day;
  const rowsOn = (date: string) => agendaFor({ date, today: day, routines, journal, sunday, roster, weekdays, pins });
  const rows = rowsOn(date);
  const { total, done, rest } = activity(rows);
  const active = activeRoutines(routines, day);
  const hasPace = rows.some(({ item }) => item.goal.minimum || item.goal.stretch);
  const toTop = () => scroll.current?.scrollTo({ y: 0, animated: false });
  const changeTab = (next: Tab) => {
    select(undefined);
    setShowPace(false);
    setNotice(undefined);
    setTab(next);
    toTop();
  };
  function openDate(next: string) {
    changeTab('Calendar');
    select(next);
  }
  function notify(text: string) {
    setNotice({ text });
  }
  function save(item: Routine) {
    planner.save(item);
    setEditor(undefined);
    const first = firstScheduled(item);
    if (first > day && !item.archived) openDate(first);
    setNotice({ text: item.title + (item.archived ? ' archived' : ' saved') });
    toTop();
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
  function back() {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }
  return (
    <SafeAreaView style={s.screen}>
      <StatusBar style="dark" />
      <View style={s.shell}>
        <View style={s.bar}>
          {fromGame ? (
            <Pressable accessibilityRole="button" onPress={back} style={s.link}>
              <Text style={s.brand}>‹ Detective</Text>
            </Pressable>
          ) : <Text style={s.brand}>{viewMode === 'Coach' ? 'Habit Police · Coach' : 'Habit Police'}</Text>}
          <Pressable accessibilityRole="button" style={({ pressed }) => [s.mode, pressed && s.pressed]}
            accessibilityLabel={fromGame ? 'Switch to Minimal' : 'Switch to Detective'}
            onPress={() => changeView(fromGame ? 'Minimal' : 'Detective')}>
            <Text style={s.modeText}>{fromGame ? 'Minimal mode' : 'Detective mode'}  ↗</Text>
          </Pressable>
        </View>
        <ScrollView ref={scroll} contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">
          <View style={s.heading}>
            <View style={s.flex}>
              <Text accessibilityRole="header" accessibilityLabel={tab} style={s.title}>{tab}</Text>
              <Text style={s.sub}>{tab === 'Routines' ? 'Manage your personal schedule'
                : tab === 'Review' ? 'Your personal check-ins' : dayLabel(date)}</Text>
            </View>
            {hydrated && tab !== 'Review' && date >= day && (
              <SmallAction primary label="+ Add" name="Add habit or task" action={() => setEditor({})} />
            )}
          </View>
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
              {tab === 'Calendar' && (
                <RoutineCalendar today={day} selected={date} sunday={sunday}
                  onSelect={next => { select(next); setNotice(undefined); }}
                  stats={d => activity(rowsOn(d))} />
              )}
              {tab === 'Review' ? (
                <RoutineReview openDate={openDate} />
              ) : tab === 'Routines' ? (
                <>
                  <View style={s.group}>
                    <Text style={s.groupLabel}>Home view</Text>
                    <View style={[s.heading, { gap: 6 }]}>
                      {(['Minimal', 'Coach', 'Detective'] as const).map(mode => (
                        <Pressable key={mode} accessibilityRole="button" accessibilityState={{ selected: mode === viewMode }}
                          style={[s.mode, s.pace, mode === viewMode && s.on]}
                          onPress={() => {
                            if (mode === 'Detective' && fromGame) return back();
                            changeView(mode);
                            if (!fromGame && mode !== 'Detective') changeTab('Today');
                          }}>
                          <Text style={[s.modeText, mode === viewMode && { color: surface }]}>{mode}</Text>
                        </Pressable>
                      ))}
                    </View>
                    <Text style={s.sub}>Coach adds one suggestion to Today based on your own entries. Detective opens the game.</Text>
                  </View>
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
                  <Templates day={day} add={save} />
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
                  {tab === 'Today' && viewMode === 'Coach' && coachHiddenOn !== day && !focus && (
                    <CoachHint openDate={openDate} dismiss={() => prefer({ coachHiddenOn: day })} />
                  )}
                  {blocks.map(block => {
                    const group = rows.filter(row => row.item.block === block);
                    return group.length ? (
                      <View key={block} style={s.group}>
                        <Text style={s.label}>{block}</Text>
                        <View style={s.card}>
                          {group.map((row, i) => (
                            <View key={date + row.item.id} style={i ? s.divider : undefined}>
                              <RoutineRow row={row} date={date} log={log} edit={edit} showFocus={toTop} />
                            </View>
                          ))}
                        </View>
                      </View>
                    ) : null;
                  })}
                </>
              ) : (
                <View style={s.group}>
                  <View style={[s.card, s.empty]}>
                    <Text style={s.name}>{date < day ? 'No entries for this day' : active.length ? 'Nothing scheduled' : 'Start with one habit'}</Text>
                    <Text style={s.sub}>{date < day ? 'An empty day doesn’t count as a miss.'
                      : 'Add a daily habit, pick certain weekdays or plan a one-time task.'}</Text>
                    {date >= day && <SmallAction label="Create my own" action={() => setEditor({})} />}
                  </View>
                  {date >= day && !active.length && <Templates day={date} add={save} />}
                </View>
              )}
              {tab === 'Today' && <TaskRecovery edit={edit} notify={notify} />}
              {!shift.storageError && !preferenceError && (
                <Text style={s.storage}>{saving ? 'Saving…' : cloud.available ? 'Saved locally · ' + cloud.status : 'Personal routines saved on this device'}</Text>
              )}
            </>
          )}
        </ScrollView>
        {notice && (
          <View style={s.notice}>
            <Text accessibilityLiveRegion="polite" numberOfLines={2} style={[s.flex, s.groupLabel]}>{notice.text}</Text>
            <SmallAction label={notice.undo ? 'Undo' : 'Close'} action={dismiss} />
          </View>
        )}
        <View style={s.nav}>
          {tabs.map(key => (
            <Pressable key={key} accessibilityRole="tab" accessibilityState={{ selected: tab === key }}
              onPress={() => changeTab(key)} style={[s.tab, tab === key && s.active]}>
              <Text style={[s.tabLabel, tab === key && { color: accent }]}>{key}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      {editor && <RoutineEditor initial={editor.initial} day={date} today={day} sunday={sunday}
        onClose={() => setEditor(undefined)} onSave={save} />}
    </SafeAreaView>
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
  screen: { flex: 1, backgroundColor: paper },
  shell: { width: '100%', maxWidth: 660, alignSelf: 'center', flex: 1 },
  bar: { paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingVertical: 10 },
  link: { minHeight: 44, justifyContent: 'center' },
  brand: { color: ink, fontSize: 17, fontWeight: '700', letterSpacing: -0.5, flexShrink: 1 },
  mode: { borderColor: line, borderWidth: 1, borderRadius: 13, minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, backgroundColor: surface },
  modeText: { color: accent, fontSize: 14, fontWeight: '600' },
  pace: { flex: 1, paddingHorizontal: 2, alignItems: 'center' },
  on: { backgroundColor: accent, borderColor: accent },
  body: { paddingHorizontal: 18, gap: 16, paddingTop: 6, paddingBottom: 28 },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  flex: { flex: 1, gap: 4 },
  title: { fontSize: 32, fontWeight: '700', color: ink, letterSpacing: -1 },
  sub: { color: muted, fontSize: 14, lineHeight: 20 },
  storage: { fontSize: 12, color: muted, textAlign: 'center', marginTop: 6 },
  group: { gap: 9 },
  label: { color: muted, textTransform: 'uppercase', fontWeight: '700', fontSize: 12, letterSpacing: 1, paddingLeft: 2 },
  card: { backgroundColor: surface, borderRadius: 18, borderWidth: 1, borderColor: line, overflow: 'hidden' },
  empty: { gap: 12, padding: 20 },
  option: { paddingHorizontal: 16, paddingVertical: 13, flexDirection: 'row', gap: 12, alignItems: 'center' },
  groupLabel: { fontSize: 14, fontWeight: '600', color: ink },
  name: { fontSize: 16, fontWeight: '600', color: ink },
  arrow: { fontSize: 23, color: accent, fontWeight: '500' },
  divider: { borderTopWidth: 1, borderColor: line },
  pressed: { opacity: 0.65 },
  track: { height: 5, backgroundColor: '#dee6df', borderRadius: 10, marginTop: 5 },
  progress: { backgroundColor: accent, height: 5, borderRadius: 10 },
  error: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#fff3da', borderRadius: 12, padding: 12 },
  notice: { flexDirection: 'row', paddingVertical: 6, paddingHorizontal: 18, gap: 8, alignItems: 'center', backgroundColor: soft },
  nav: { flexDirection: 'row', gap: 4, backgroundColor: surface, padding: 8, borderTopWidth: 1, borderColor: line },
  tab: { flex: 1, justifyContent: 'center', alignItems: 'center', minHeight: 46, borderRadius: 12 },
  active: { backgroundColor: soft },
  tabLabel: { color: muted, fontWeight: '600', fontSize: 14 },
  stat: { color: accent, fontSize: 13 },
});
