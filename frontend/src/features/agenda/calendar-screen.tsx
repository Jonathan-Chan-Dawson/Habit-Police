import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet } from 'react-native';
import { Pressable, Text, View, usePalette } from '@/components/themed';
import { colors, typeface } from '@/constants/precinct';
import { Button, center, row as horizontal } from '@/components/ui';
import { Icon } from '@/components/art/symbols';
import { linked } from '@/services/attempt';
import { HabitForm } from '../characters/add-habit';
import { QuickLog } from '../characters/quick-log';
import { CasePortrait } from '../characters/identity';
import { useAccess } from '../auth/gate';
import { router, useFocusEffect } from 'expo-router';
import { AmountSheet } from './measure';
import { useSession } from '../session';
import { TimerLink } from '../missions/mission-timer';
import { focusMission, focusSummary } from './focus';
import { RoutineCalendar } from './routine-calendar';
import { RoutineEditor } from './routine-editor';
import { ReminderButton } from './reminder-button';
import { RoutineReview } from './routine-review';
import { completedToday } from './review-summary';
import { ChecklistRow, DailyProgress, useCompletions } from './completion';
import { CoachHint } from './coach-hint';
import { TaskRecovery } from './task-recovery';
import { RoutineRow } from './routine-row';
import { SmallAction } from './small-action';
import { dailyList, dailyProgress, dayStats, assignmentsOn, agendaFor, schedule, startedProgress, type AgendaRow } from './schedule';
import { finished, groupDay, groupingNames, itemKey } from './groups';
import { GroupPicker } from './group-picker';
import { activeRoutines, firstScheduled, type Routine } from './routines';
import { paces, summary, unitName } from './model';
import { accent, ink, line, muted, soft, surface } from './theme';

export type ShiftView = 'Today' | 'Month' | 'Add' | 'Routines' | 'Review';
const dayLabel = (day: string) => new Date(day + 'T12:00:00').toLocaleDateString('en', {
  weekday: 'long', month: 'long', day: 'numeric',
});

export function ShiftBoard({ tab, setTab, scrollTo, initialItem }: {
  initialItem?: string;
  tab: ShiftView;
  setTab: (next: ShiftView) => void;
  scrollTo: (y?: number) => void;
}) {
  const theme = usePalette();
  const { shift, planner, cue, confirmChange, pins, setPins, roster, onDuty, preferences, prefer, error, missions, openMission, appearance, reload } = useSession();
  const pinned = onDuty.filter(m => pins.includes(m.id));
  const { day, journal, weekdays } = shift;
  const { routines, focus, hydrated, preferenceError, cloud, reminders } = planner;
  const { leaveDemo } = useAccess();
  const { sunday, grouping = 'time', groupLabels = {} } = preferences;
  const board = useRef<React.ComponentRef<typeof View>>(null);
  const revealed = useRef<React.ComponentRef<typeof View>>(null);
  const [openRow, setOpenRow] = useState(initialItem);
  const [picker, showPicker] = useState(false);
  useFocusEffect(useCallback(() => () => {
    setOpenRow(undefined);
    showPicker(false);
  }, []));
  const [collapsedDay, collapseDay] = useState<string>();
  const [held, hold] = useState<{ key: string; wasFinished: boolean }>();
  const [selection, select] = useState<string | undefined>(() => {
    const item = initialItem && routines[initialItem]?.at(-1);
    const first = item && firstScheduled(item);
    return first && first > day ? first : undefined;
  });
  const [editor, setEditor] = useState<Routine>();
  const [notice, setNotice] = useState<{ text: string; undo?: { row: AgendaRow; date: string; amount: number; rest: boolean } }>();
  const date = selection ?? day;
  const month = tab === 'Month';
  const checklist = tab === 'Today' || month;
  const selected = new Date(date + 'T12:00:00');
  const rowsOn = (date: string) => agendaFor({ date, today: day, routines, journal, sunday, roster, weekdays, pins, starts: shift.starts });
  const rows = rowsOn(date);
  const assignments = assignmentsOn(missions, date, day);
  const list = dailyList(rows, assignments, reminders.times);
  // Keep an expanded habit in place until its check-in closes.
  const source = openRow && list.find(item => 'row' in item && item.row.member?.id === openRow);
  const anchor = source ? itemKey(source) : undefined;
  if (held?.key !== anchor) hold(source ? { key: itemKey(source), wasFinished: !!finished(source) } : undefined);
  const { settling, finish } = useCompletions(list, date, hydrated && checklist && date === day, anchor);
  const { sections, checked } = groupDay(list, grouping, groupLabels, held, settling);
  const showHint = !month && date === day && !focus;
  const expanded = appearance.minimal || date !== collapsedDay;
  const groups = [...sections, ...(checked.length ? [{ label: '', items: checked }] : [])];
  const { total, done, rest, logged, label } = dailyProgress(rows, assignments);
  // A cleared check-in stays under the user's finger until its tray closes.
  const checkedCount = checked.filter(finished).length;
  const checkedTitle = checkedCount
    ? (logged > done || rest ? 'Checked in' : 'Completed') + ' (' + checkedCount + ')'
    : 'Editing check-in';
  const complete = !settling.size && (!anchor || held?.wasFinished) && date === day && completedToday({ total, done, rest }, assignments, !!focus);
  const firstHeading = sections[0]?.label;
  const hideAnytime = sections.length === 1 && firstHeading === 'Anytime' && grouping === 'time';
  const withHint = showHint && !complete && firstHeading && !hideAnytime;
  const active = activeRoutines(routines, day);
  const hasPace = tab === 'Routines' && (shift.pace !== 'Regular' || rowsOn(day).some(({ item }) => item.goal.minimum || item.goal.stretch));
  function closeDetails() {
    setOpenRow(undefined);
    showPicker(false);
    collapseDay(undefined);
    setNotice(undefined);
  }
  const changeTab = (next: ShiftView) => {
    closeDetails();
    setTab(next);
  };
  function pickDate(next: string) {
    closeDetails();
    select(next === day ? undefined : next);
  }
  function openDate(next: string) {
    pickDate(next);
    setTab('Today');
  }
  useEffect(() => {
    if (!initialItem) return;
    const frame = requestAnimationFrame(() => {
      if (board.current) revealed.current?.measureLayout(board.current, (_, y) => scrollTo(Math.max(0, y - 12)));
    });
    return () => cancelAnimationFrame(frame);
  }, [initialItem, scrollTo]);
  function reveal(id: string) {
    showPicker(false);
    setOpenRow(id);
    requestAnimationFrame(() => {
      if (board.current) revealed.current?.measureLayout(board.current, (_, y) => scrollTo(Math.max(0, y - 12)));
    });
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
      setNotice({ text: 'Finish or discard the timer before editing this item.' });
      scrollTo();
      return;
    }
    setEditor(routines[item.id].at(-1));
  }
  function log(row: AgendaRow, amount: number, asRest = false, checked?: number[]) {
    const { item, member } = row;
    if (member) shift.logAmount(member, date, amount, asRest);
    else {
      planner.log(item, date, amount, asRest, checked);
      cue('tick');
    }
    if (checked && !amount) { setNotice(undefined); return; }
    const message = asRest ? 'Skipped' : !amount ? 'Entry cleared'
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
  const feedbackId = notice?.undo?.date === date && !settling.has('row:' + notice.undo.row.item.id) && checklist && rows.some(row => row.item.id === notice.undo?.row.item.id) &&
    (expanded || !checked.some(part => 'row' in part && part.row.item.id === notice.undo?.row.item.id))
    ? notice.undo.row.item.id : undefined;

  function memberButton(member: (typeof roster)[number]) {
    return (
      <Button accessibilityLabel={'Open ' + member.habit + (appearance.names && member.name !== member.habit ? ' · ' + member.name : '')}
        onPress={() => router.push({ pathname: '/character', params: { id: member.id } })}
        style={[center, { width: 44 }]}>
        <CasePortrait member={member} size={appearance.portraits ? 42 : 30} />
      </Button>
    );
  }
  function added(title: string, first: string) {
    openDate(first);
    confirmChange(first === day ? title + ' added to today' : title + ' starts ' + new Date(first + 'T12:00:00').toLocaleDateString('en', { month: 'short', day: 'numeric' }));
  }
  const calendar = (
    <View style={[s.calendar, month && s.month]}>
      <RoutineCalendar today={day} selected={date} sunday={sunday} month={month}
        onSelect={pickDate} stats={d => dayStats(rowsOn(d), assignmentsOn(missions, d, day))} />
      {month && (
        <Button accessibilityLabel="Show week" onPress={() => changeTab('Today')} style={[horizontal, center, { gap: 5 }]}>
          <Icon name="up" color={colors.blue} size={16} />
          <Text style={s.tool}>Show week</Text>
        </Button>
      )}
    </View>
  );
  return (
    <View ref={board} collapsable={false} style={s.body}>
      {month && hydrated && calendar}
      <View style={s.heading}>
        {checklist ? (
          <>
            {month ? (
              <View style={s.flex}>
                <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={s.title}>
                  {date === day ? 'Today' : selected.toLocaleDateString('en', { weekday: 'short', month: 'short', day: 'numeric' })}
                </Text>
                {date === day && <Text style={s.date}>{selected.toLocaleDateString('en', { weekday: 'short', month: 'short', day: 'numeric' })}</Text>}
              </View>
            ) : (
              <Button style={[horizontal, { flex: 1, gap: 8 }]}
                accessibilityLabel={'Open month calendar, ' + dayLabel(date)} onPress={() => changeTab('Month')}>
                <View style={[center, s.dateIcon]}>
                  <Icon name="calendar" size={23} color={colors.blue} />
                </View>
                <View style={s.flex}>
                  <View style={[horizontal, { gap: 4 }]}>
                    <Text style={[s.title, { flexShrink: 1 }]}>{date === day ? 'Today' : selected.toLocaleDateString('en', { month: 'short', day: 'numeric' })}</Text>
                    <Icon name="down" color={colors.blue} size={16} />
                  </View>
                  <Text style={s.date}>{selected.toLocaleDateString('en', date === day
                    ? { weekday: 'short', month: 'short', day: 'numeric' }
                    : { weekday: 'long', ...(date.slice(0, 4) !== day.slice(0, 4) && { year: 'numeric' }) })}</Text>
                </View>
              </Button>
            )}
            {hydrated && total > 0 && (
              <Button accessibilityLabel={'Group by ' + groupingNames[grouping]} accessibilityState={{ expanded: picker }}
                onPress={() => { setOpenRow(undefined); showPicker(!picker); }} style={[center, s.groupButton, picker && s.on]}>
                <Icon name="settings" size={21} color={picker ? surface : colors.blue} />
              </Button>
            )}
          </>
        ) : (
          <Text style={[s.title, { flex: 1, paddingVertical: 8 }]}>{tab === 'Add' ? 'Add to ' + (date === day ? 'today' : selected.toLocaleDateString('en', { weekday: 'short', month: 'short', day: 'numeric' })) : tab === 'Review' ? 'Progress' : 'Manage calendar'}</Text>
        )}
        {hydrated && checklist && total > 0 && date >= day && (
          <Button accessibilityLabel="Add to calendar" onPress={() => changeTab('Add')}
            style={[horizontal, center, { backgroundColor: theme?.tone ?? colors.gold, borderRadius: 15, paddingHorizontal: 12, gap: 4 }]}>
            <Icon name="plus" color={theme?.on ?? colors.ink} size={16} />
            <Text style={[s.add, theme && { color: theme.on }]}>Add</Text>
          </Button>
        )}
      </View>
      {!!error && <SmallAction label="Offline · Retry connection" action={reload} />}
      {!feedbackId && !undo && feedback}
      {!!(shift.storageError || preferenceError) && (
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
          {checklist && !month && calendar}
          {checklist && picker && <GroupPicker items={list} close={() => showPicker(false)} />}
          {checklist && date === day && focus && focus.day === day && <TimerLink mission={focusMission(focus)} />}
          {tab === 'Add' ? (
            <HabitForm kind="academy" start={date} onAdded={added} />
          ) : tab === 'Review' ? (
            <RoutineReview openDate={openDate} />
          ) : tab === 'Routines' ? (
            <>
              {hasPace && (
                <View style={s.group}>
                  <Text style={s.name}>Today’s goals</Text>
                  <View style={s.heading}>
                    {paces.map(pace => (
                      <Pressable key={pace} accessibilityRole="button" accessibilityState={{ selected: pace === shift.pace }}
                        style={[s.mode, s.pace, pace === shift.pace && s.on]} onPress={() => shift.setPace(pace)}>
                        <Text style={[s.modeText, pace === shift.pace && { color: surface }]}>{pace}</Text>
                      </Pressable>
                    ))}
                  </View>
                  <Text style={s.sub}>Light uses your minimum. Stretch uses your higher goal when available. Resets tomorrow.</Text>
                </View>
              )}
              {!!(active.length || pinned.length) && <Text style={s.name}>On your list</Text>}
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
                      <SmallAction label="Remove" name={'Remove ' + m.habit + ' from calendar'}
                        action={() => {
                          setPins(old => old.filter(id => id !== m.id));
                          confirmChange(m.habit + ' removed from calendar');
                        }} />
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
              {!!active.length && <Text style={s.sub}>Changes apply from today. Earlier check-ins stay on your calendar.</Text>}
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
                  ? 'Set a reminder in Options when adding an item. Keep this tab open for alerts.'
                  : 'Set a reminder in Options when adding an item. Times follow this device.')}</Text>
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
              {date <= day && total > rest ? (
                <DailyProgress key={date} logged={logged} done={done} total={total - rest} starts={startedProgress(rows, assignments)}
                  label={complete ? appearance.minimal ? 'Today is complete' : 'Case closed for today!' : label}
                  complete={!!complete} skipped={rest} />
              ) : (
                <Text style={s.groupLabel}>{date > day ? total + ' planned' : label}</Text>
              )}
              {showHint && !complete && (
                <CoachHint heading={withHint ? <SectionTitle label={firstHeading} /> : undefined} rows={rows} assignments={assignments} reveal={reveal} openDate={openDate} dismiss={() => prefer({ coachHiddenOn: day })} />
              )}
              {groups.map(group => (
                <View key={group.items === checked ? 'checked' : 'group:' + group.label} style={s.group}>
                  {group.items === checked ? appearance.minimal ? (
                    <View style={[horizontal, { gap: 5, paddingTop: 4 }]}>
                      <Icon name={logged > done || rest ? "history" : "check"} color={accent} size={17} />
                      <Text accessibilityRole="header" style={[s.groupLabel, { color: accent }]}>{checkedTitle}</Text>
                    </View>
                  ) : (
                    <Button style={[horizontal, { gap: 6, justifyContent: 'flex-start' }]} accessibilityState={{ expanded }}
                      onPress={() => {
                        setOpenRow(undefined);
                        collapseDay(expanded ? date : undefined);
                      }}>
                      <Icon name={expanded ? 'down' : 'right'} size={17} color={accent} />
                      <Text style={[s.groupLabel, { color: accent }]}>{checkedTitle}</Text>
                    </Button>
                  ) : !!group.label && !hideAnytime && !(withHint && group.items === sections[0].items) && <SectionTitle label={group.label} />}
                  {(group.items !== checked || expanded) && <View>
                    {group.items.map((part, i) => {
                      if ('mission' in part) {
                        const m = part.mission;
                        if (m.active && m.startedAt && m.minutes) {
                          return <TimerLink key={'mission:' + m.id} mission={m} />;
                        }
                        const status = !m.active ? 'Finished' : m.pausedAt || m.local?.pausedAt ? 'Paused' : m.startedAt ? 'In progress' : '';
                        const links = appearance.minimal ? [] : roster.filter(person => linked(m, person.id));
                        return (
                          <View key={'mission:' + m.id} style={[horizontal, { paddingHorizontal: 14 }, !!i && s.divider]}>
                            <Button onPress={() => openMission(m.id)} style={[horizontal, s.flex, { gap: 12, paddingVertical: 10 }]}>
                              <Icon name={m.active ? 'target' : 'check'} color={m.active ? colors.gold : accent} size={22} />
                              <View style={s.flex}>
                                <Text style={[s.name, !m.active && { color: colors.muted, textDecorationLine: 'line-through' }]}>{m.title}</Text>
                                <Text style={s.sub}>{[part.time, 'Mission', status, m.minutes ? m.minutes + ' min' : ''].filter(Boolean).join(' · ')}</Text>
                                {!!links.length && <Text style={s.sub}>Linked to {links.map(person => person.habit).join(', ')}</Text>}
                              </View>
                              <Icon name="right" color={colors.muted} size={14} />
                            </Button>
                            <ReminderButton mission={m} />
                          </View>
                        );
                      }
                      const { row } = part;
                      const { member, item } = row;
                      const key = itemKey(part);
                      const open = openRow === item.id;
                      // Let the inline award finish before folding this row into Completed.
                      const awarding = appearance.showXP && shift.promotion?.id === item.id && shift.promotion.day === date;
                      const onOpenChange = (show: boolean) => setOpenRow(show ? item.id : undefined);
                      return (
                        <ChecklistRow key={date + key} id={key} leaving={settling.has(key) && !awarding} finish={finish}>
                          <View ref={open ? revealed : undefined} collapsable={!open}>
                            {!!i && <View style={s.rowRule} />}
                            {member && date === day && !member.archived ? (
                              <QuickLog member={member} calendar open={open} onOpenChange={onOpenChange} />
                            ) : (
                              <RoutineRow row={row} time={part.time} date={date} log={log} edit={edit} open={open} onOpenChange={onOpenChange} />
                            )}
                            {feedbackId === item.id && feedback}
                          </View>
                        </ChecklistRow>
                      );
                    })}
                  </View>}
                </View>
              ))}
            </>
          ) : (
            <View style={[center, { gap: 12, paddingHorizontal: 18, paddingVertical: 32 }]}>
              <View style={[center, { backgroundColor: surface, width: 58, height: 58, borderRadius: 29 }]}>
                <Icon name="missions" color={accent} size={30} />
              </View>
              <Text style={s.title}>{date < day ? 'No entries for this day' : date === day ? 'Your list is clear' : 'Nothing planned yet'}</Text>
              {date >= day && <>
                <Text style={[s.sub, { textAlign: 'center' }]}>Add one thing to check off. You can repeat it on other days.</Text>
                <Button accessibilityLabel="Add to calendar" onPress={() => changeTab('Add')}
                  style={[horizontal, center, { backgroundColor: colors.gold, paddingHorizontal: 22, gap: 5, borderRadius: 14, marginTop: 6 }]}>
                  <Icon name="plus" color={colors.ink} size={18} />
                  <Text style={s.add}>{date === day ? 'Add to today' : 'Add to ' + selected.toLocaleDateString('en', { month: 'short', day: 'numeric' })}</Text>
                </Button>
              </>}
            </View>
          )}
          {!feedbackId && !!undo && !settling.size && feedback}
          {checklist && date < day && onDuty.some(m => m.kind === 'academy' && !rows.some(row => row.item.id === m.id)) && (
            <PastEntry date={date} />
          )}
          {checklist && date === day && focus && focus.day !== day && (
            <View style={s.group}>
              <Text style={s.label}>Earlier timer</Text>
              <TimerLink mission={focusMission(focus)} date={focusSummary(focus, day).date} />
            </View>
          )}
          {checklist && date === day && <TaskRecovery edit={edit} notify={notify} />}
        </>
      )}
      {checklist && hydrated && (
        <View style={[horizontal, center]}>
          <Button accessibilityLabel="Manage calendar" onPress={() => changeTab('Routines')} style={[horizontal, center, s.flex]}>
            <Icon name="pencil" color={colors.blue} size={16} />
            <Text style={s.tool}>Manage</Text>
          </Button>
          {(!!total || !!Object.keys(journal.entries).length) && (
            <Button onPress={() => changeTab('Review')} style={[horizontal, center, s.flex]}>
              <Icon name="history" color={colors.blue} size={16} />
              <Text style={s.tool}>View progress</Text>
            </Button>
          )}
        </View>
      )}
      {editor && <RoutineEditor initial={editor} today={day} sunday={sunday}
        onClose={() => setEditor(undefined)} onSave={save} />}
    </View>
  );
}

function SectionTitle({ label }: { label: string }) {
  const tone = ['Before noon', 'Must do', 'Home & errands', 'Missions'].includes(label) ? colors.gold
    : ['Tonight', 'Wellbeing'].includes(label) ? '#cebcff'
    : ['Habits', 'If there’s time'].includes(label) ? accent : colors.blue;
  const icon = label === 'Learning' ? 'pages' : label === 'Missions' ? 'hq' : label === 'Must do' ? 'target'
    : label === 'Habits' ? 'academy' : label === 'Wellbeing' ? 'heart' : label === 'Tasks & routines' ? 'missions'
    : ['Before noon', 'Afternoon', 'Anytime', 'Tonight'].includes(label) ? 'clock' : 'bookmark';
  return (
    <View style={[horizontal, { gap: 6, paddingTop: 4, flexShrink: 1 }]}>
      <Icon name={icon} color={tone} size={16} />
      <Text accessibilityRole="header" style={[s.groupLabel, { color: muted, flexShrink: 1 }]}>{label}</Text>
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

const s = StyleSheet.create({
  calendar: { backgroundColor: '#09172863', borderRadius: 16, paddingHorizontal: 5, paddingVertical: 7 },
  month: { borderRadius: 20, borderWidth: 1, borderColor: '#2e4058', paddingHorizontal: 8, paddingTop: 3, paddingBottom: 0, backgroundColor: '#101b2c', marginBottom: 4 },
  dateIcon: { width: 39, height: 42, backgroundColor: '#80b9ff17', borderRadius: 12, borderColor: '#80b9ff44', borderWidth: 1 },
  date: { fontFamily: typeface.body, fontSize: 13, color: muted },
  tool: { fontSize: 14, fontFamily: typeface.heavy, color: colors.blue },
  add: { fontSize: 15, fontFamily: typeface.heavy, color: colors.ink },
  mode: { borderColor: line, borderWidth: 1, borderRadius: 13, minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, backgroundColor: surface },
  modeText: { color: accent, fontSize: 14, fontFamily: typeface.bold },
  pace: { flex: 1, paddingHorizontal: 2, alignItems: 'center' },
  on: { backgroundColor: accent, borderColor: accent },
  body: { gap: 8 },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  flex: { flex: 1, gap: 4 },
  title: { fontSize: 21, fontFamily: typeface.heavy, color: ink, letterSpacing: -0.5 },
  sub: { fontFamily: typeface.body, color: muted, fontSize: 14, lineHeight: 20 },
  group: { gap: 5 },
  groupButton: { width: 44, backgroundColor: surface, borderRadius: 13 },
  label: { color: muted, textTransform: 'uppercase', fontFamily: typeface.heavy, fontSize: 12, letterSpacing: 1, paddingLeft: 2 },
  card: { backgroundColor: surface, borderRadius: 18, borderWidth: 1, borderColor: line, overflow: 'hidden' },
  empty: { gap: 8, padding: 15 },
  option: { paddingHorizontal: 16, paddingVertical: 13, flexDirection: 'row', gap: 12, alignItems: 'center' },
  groupLabel: { fontSize: 14, fontFamily: typeface.bold, color: ink },
  name: { fontSize: 16, fontFamily: typeface.bold, color: ink },
  arrow: { fontSize: 23, color: accent, fontFamily: typeface.body },
  rowRule: { height: 1, marginHorizontal: 14, backgroundColor: muted + '29' },
  divider: { borderTopWidth: 1, borderColor: '#3c5068' },
  pressed: { opacity: 0.65 },
  error: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: soft, borderRadius: 12, padding: 12 },
  notice: { flexDirection: 'row', paddingVertical: 6, paddingHorizontal: 12, borderRadius: 14, gap: 8, alignItems: 'center', backgroundColor: soft },
  stat: { fontFamily: typeface.body, color: accent, fontSize: 13 },
});
