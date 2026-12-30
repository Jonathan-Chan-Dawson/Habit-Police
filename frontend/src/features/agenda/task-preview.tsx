import { useRef, useState } from 'react';
import { Keyboard, StyleSheet } from 'react-native';
import { TextInput, View } from '@/components/themed';
import { Button, Label, center, row } from '@/components/ui';
import { Icon } from '@/components/art/symbols';
import { colors, typeface } from '@/constants/precinct';
import { newKey } from '@/services/connected';
import { useSession } from '../session';
import { openCalendar } from './calendar-link';
import { dateKey } from './model';
import { normalizeTime } from './reminders';
import { activeRoutines, firstScheduled, routineSchema, type Routine } from './routines';
import { RoutineCalendar } from './routine-calendar';
import { schedule } from './schedule';
import { duplicateTask } from './parse-tasks';
import { accent, ink, line, muted, paper, soft, surface } from './theme';

function timing(task: Routine, today: string) {
  const first = firstScheduled(task);
  const date = first === today ? 'Today' : first === dateKey(today, 1) ? 'Tomorrow' :
    new Date(first + 'T12:00:00').toLocaleDateString('en', { weekday: 'short', month: 'short', day: 'numeric' });
  const frequency = schedule(task);
  return [task.once ? date : task.days.length === 1 ? 'Every ' + frequency : frequency,
    !task.once && task.start > today && 'From ' + date,
    task.time ? (task.reminder ? 'Remind at ' : '') + task.time : task.block !== 'Anytime' && task.block,
    task.reminder && !task.time && 'Choose a reminder time',
  ].filter(Boolean).join(' · ');
}

function DraftFields({ initial, apply, close }: {
  initial: Routine; apply: (task: Routine) => void; close: () => void;
}) {
  const { shift, preferences } = useSession();
  const [task, change] = useState(initial);
  const [calendar, show] = useState(false);
  const result = routineSchema.safeParse({ ...task, time: normalizeTime(task.time) });
  const ready = result.success && (!task.reminder || !!task.time.trim());
  return (
    <View style={s.edit}>
      <TextInput accessibilityLabel="Task name" style={s.input} value={task.title}
        onChangeText={title => change({ ...task, title })} />
      <View style={row}>
        <Button accessibilityLabel="Choose date" accessibilityState={{ expanded: calendar }}
          style={[row, { flex: 1 }]} onPress={() => show(!calendar)}>
          <Icon name="calendar" size={18} color={colors.blue} />
          <Label weight="bold" color={colors.blue} size={14}>{task.start}</Label>
        </Button>
        <TextInput accessibilityLabel="Time, 24-hour clock" placeholder="HH:mm" placeholderTextColor={muted}
          keyboardType="number-pad" maxLength={5} style={[s.input, { width: 80, textAlign: 'center' }]}
          value={task.time} onChangeText={time => change({ ...task, time })}
          onBlur={() => change(old => ({ ...old, time: normalizeTime(old.time) }))} />
      </View>
      {calendar && <RoutineCalendar today={shift.day} selected={task.start} minDate={shift.day}
        sunday={preferences.sunday} onSelect={start => change({ ...task, start })}
        onPick={start => { change({ ...task, start }); show(false); }} />}
      <View style={[row, { flexWrap: 'wrap', gap: 6 }]}>
        <Button accessibilityRole="switch" accessibilityState={{ checked: !task.once }}
          style={s.secondary} onPress={() => change({ ...task, once: !task.once, days: task.once ? initial.days : [] })}>
          <Label size={13} color={task.once ? muted : accent} weight="bold">{task.once ? 'Just once' : schedule(task)}</Label>
        </Button>
        <Button accessibilityRole="switch" accessibilityState={{ checked: !!task.reminder }}
          style={s.secondary} onPress={() => change({ ...task, reminder: !task.reminder })}>
          <Label size={13} color={task.reminder ? accent : muted} weight="bold">{task.reminder ? 'Reminder on' : 'Reminder off'}</Label>
        </Button>
      </View>
      {!ready && <Label size={13} color={colors.gold}>{!task.title.trim() ? 'Enter a name.' : 'Use a time like 09:30 or 1730.'}</Label>}
      <View style={row}>
        <Button style={[center, s.flex]} onPress={close}><Label color={muted} size={14}>Cancel edit</Label></Button>
        <Button disabled={!ready} style={[s.secondary, s.flex]} onPress={() => {
          if (ready) apply(result.data);
        }}><Label color={ready ? colors.blue : muted} size={14} weight="heavy">Apply</Label></Button>
      </View>
    </View>
  );
}

export function TaskPreview({ tasks, onClose }: { tasks: Routine[]; onClose: (saved?: boolean) => void }) {
  const { planner, shift, cue, onDuty, pins, setPins } = useSession();
  const { day } = shift;
  const { reminders } = planner;
  const [drafts, update] = useState(tasks);
  const [excluded, skip] = useState<string[]>([]);
  const [reuse, choose] = useState<string[]>([]);
  const [edit, setEdit] = useState<string>();
  const [receipt, finish] = useState<Routine[]>();
  const [error, warn] = useState('');
  const [asking, ask] = useState(false);
  const submitted = useRef(false);
  const existing = activeRoutines(planner.routines, day);
  const rows = drafts.map(task => {
    const duplicate = existing.some(other => duplicateTask(task, other));
    const token = task.title.toLowerCase();
    const name = token === 'read' ? 'reading' : token === 'study' ? 'studying' : token;
    const match = onDuty.find(m => m.kind === 'academy' && m.habit.toLowerCase() === name);
    // Reusing an unpinned habit only adds it back to the list. Keep its goal and schedule intact.
    const compatible = match && !task.once && !task.steps && !task.time && !task.reminder && task.block === 'Anytime'
      && task.start === day && (shift.starts[match.id] ?? day) <= day && !shift.goal(match.id).weekly
      && [...(shift.weekdays[match.id] ?? [])].sort().join() === [...task.days].sort().join();
    const tracked = compatible && pins.includes(match.id);
    const canPin = compatible && !tracked;
    const pin = canPin && reuse.includes(task.id) ? match.id : undefined;
    const disabled = !!(duplicate || tracked);
    const selected = !disabled && !excluded.includes(task.id);
    if (selected) existing.push(task);
    return { task, selected, disabled, canPin, pin, match };
  });
  const selected = rows.filter(r => r.selected);
  const invalid = selected.some(({ task }) => task.start < day || (task.reminder && !task.time));
  const alerts = selected.some(r => r.task.reminder) && !reminders.enabled;
  const ready = !asking && !edit && !!selected.length && !invalid && planner.hydrated && !planner.conflict;
  function close() { onClose(!!receipt); }
  const firstItem = receipt?.reduce<Routine | undefined>((first, item) =>
    !first || firstScheduled(item) < firstScheduled(first) ? item : first, undefined);
  const firstDate = firstItem ? firstScheduled(firstItem) : day;
  const destination = firstDate <= day ? 'Today' : firstDate === dateKey(day, 1) ? 'Tomorrow'
    : new Date(firstDate + 'T12:00:00').toLocaleDateString('en', { month: 'short', day: 'numeric' });
  function seeTasks() { close(); openCalendar('today', firstItem?.id); }
  async function save() {
    if (!ready || submitted.current) return;
    if (selected.some(({ task }) => {
      if (!task.reminder || !task.once) return false;
      const at = new Date(task.start + 'T' + task.time);
      return +at <= Date.now() || at.toTimeString().slice(0, 5) !== task.time;
    })) {
      warn('Choose a future reminder time or turn the reminder off.');
      return;
    }
    Keyboard.dismiss();
    submitted.current = true;
    warn('');
    if (alerts) {
      // Permission may take long enough for the synced list to change. Recheck
      // duplicates on the next render, then let the person confirm the save.
      ask(true);
      try {
        if (!await reminders.toggle(true)) warn('Allow alerts or switch off the reminder to save.');
      } catch {
        warn('Couldn’t enable reminders. Try again or switch off the reminder.');
      } finally {
        submitted.current = false;
        ask(false);
      }
      return;
    }
    const ids = selected.flatMap(r => r.pin ? [r.pin] : []);
    if (ids.length) setPins(old => [...new Set([...old, ...ids])]);
    const saved = selected.map(({ task, pin }) => {
      const item = { ...task, id: pin ?? 'routine-' + newKey() };
      if (!pin) planner.save(item);
      return item;
    });
    cue('watch');
    finish(saved);
  }

  if (receipt) return (
    <View style={s.card}>
      <Label accessibilityLiveRegion="polite" color={accent} weight="heavy">
        {shift.storageError || planner.conflict ? 'Changes pending on this device' :
          planner.saving ? 'Saving…' : receipt.length === 1 ? receipt[0].title + ' saved' : receipt.length + ' tasks saved'}
      </Label>
      {receipt.map(t => <Label key={t.id} color={muted} size={13}>
        {receipt.length > 1 ? t.title + ' · ' : ''}{timing(t, day)}
      </Label>)}
      <View style={row}>
        <Button style={[s.secondary, s.flex]} onPress={close}><Label size={14} weight="bold">Done</Label></Button>
        <Button style={[s.primary, s.flex]} onPress={seeTasks}><Label weight="heavy" size={14} color={paper}>See {destination}</Label></Button>
      </View>
    </View>
  );

  return (
    <View style={s.card}>
      <Label accessibilityRole="header" weight="heavy" size={16}>Review {rows.length > 1 ? 'tasks' : 'task'}</Label>
      {rows.map(({ task, selected, disabled, match, canPin, pin }) => (
        <View key={task.id} style={s.item}>
          {task.id === edit ? (
            <DraftFields initial={task} apply={next => {
              update(old => old.map(t => t.id === next.id ? next : t));
              choose(old => old.filter(id => id !== next.id));
              setEdit(undefined);
              warn('');
            }} close={() => setEdit(undefined)} />
          ) : <View style={[row, { gap: 4 }]}>
            <Button accessibilityRole="checkbox" accessibilityState={{ checked: selected, disabled }}
              disabled={disabled || asking} style={[s.flex, row, { paddingVertical: 9 }]}
              onPress={() => skip(old => selected ? [...old, task.id] : old.filter(id => id !== task.id))}>
              <View style={[s.check, selected && { backgroundColor: accent, borderColor: accent }]}>
                {selected && <Icon name="check" color={paper} size={14} />}
              </View>
              <View style={s.flex}>
                <Label size={15} weight="heavy" color={selected ? ink : muted}>{task.title}</Label>
                <Label size={13} color={muted}>{disabled ? 'Already on your list' : timing(task, day)}</Label>
                {!!task.steps?.length && <Label size={13} color={muted}>{task.steps.join(' · ')}</Label>}
                {!disabled && !!match && !canPin && <Label size={12} color={muted}>Separate from {match.habit} in Habits</Label>}
              </View>
            </Button>
            <Button accessibilityLabel={'Edit ' + task.title} style={[center, { width: 44 }]}
              disabled={asking || !!edit} onPress={() => setEdit(task.id)}>
              <Icon name="pencil" size={18} color={colors.blue} />
            </Button>
          </View>}
          {canPin && selected && !edit && <Button accessibilityState={{ selected: !!pin }}
            disabled={asking} onPress={() => choose(old => pin ? old.filter(id => id !== task.id) : [...old, task.id])}>
            <Label size={13} color={colors.blue} weight="bold">{pin ? 'Using existing habit · Make separate task' : 'Use existing habit instead'}</Label>
          </Button>}
        </View>
      ))}
      {!!(error || invalid || planner.conflict) && (
        <Label accessibilityRole="alert" size={13} color={colors.gold}>{planner.conflict ? 'Reload the latest list before saving.'
          : invalid ? 'Choose a future reminder time or turn the reminder off.' : error}</Label>
      )}
      <View style={row}>
        <Button onPress={close} disabled={asking} style={{ paddingHorizontal: 6 }}><Label color={muted} size={14} weight="bold">Cancel</Label></Button>
        {rows.every(r => r.disabled) ? (
          <Button style={[s.primary, s.flex]} onPress={seeTasks}><Label color={paper} weight="heavy" size={14}>See Today</Label></Button>
        ) : (
          <Button disabled={!ready} accessibilityState={{ disabled: !ready }} onPress={save}
            style={[s.primary, s.flex, !ready && { backgroundColor: soft }]}>
            <Label weight="heavy" color={ready ? paper : muted} size={14}>
              {!selected.length ? 'Select a task' : alerts ? 'Allow reminders' : 'Save ' + selected.length + (selected.length === 1 ? ' task' : ' tasks')}
            </Label>
          </Button>
        )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  card: { padding: 13, gap: 9, backgroundColor: surface, borderRadius: 18, borderColor: line, borderWidth: 1 },
  item: { borderTopWidth: 1, borderColor: line },
  check: { ...center, width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, borderColor: muted },
  input: { backgroundColor: paper, fontFamily: typeface.body, fontSize: 16, borderRadius: 12, paddingHorizontal: 10, minHeight: 44, color: ink },
  edit: { paddingVertical: 8, gap: 6 },
  primary: { ...center, backgroundColor: accent, borderRadius: 12, paddingHorizontal: 8 },
  secondary: { ...center, backgroundColor: soft, borderRadius: 12, paddingHorizontal: 10 },
});
