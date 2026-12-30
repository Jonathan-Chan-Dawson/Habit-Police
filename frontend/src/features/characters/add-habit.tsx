import { normalizeTime } from '../agenda/reminders';
import { StepList } from '../missions/mission-editor';
import { newKey } from '@/services/connected';
import { firstScheduled, type Routine } from '../agenda/routines';
import { taskSuggestions } from '../agenda/parse-tasks';
import { TaskPreview } from '../agenda/task-preview';
import { basic, goalSchema, unitName } from '../agenda/model';
import { GoalEditor } from '../agenda/goal-editor';
import { habits, HabitBadge, HabitIcon } from './habits';
import { Icon } from '@/components/art/symbols';
import { IdentityStrip } from './update-card';
import { academyPortraitChoices, jailPortraitChoices } from '../jail/mission-state';
import { useSession } from '../session';
import { useRef, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, Modal } from 'react-native';
import { ScrollView, TextInput, View, usePalette } from '@/components/themed';

import { CharacterPhoto } from './identity';
import { Button, Label, center, row } from '@/components/ui';
import { colors, palette, typeface } from '@/constants/precinct';
import type { Portrait as Face } from '@/services/precinct';
import { addCustomMember } from './custom-members';

const input = {
  color: colors.paper,
  backgroundColor: colors.ink,
  borderRadius: 14,
  padding: 14,
  fontSize: 16,
  fontFamily: typeface.body,
};

type Kind = 'jail' | 'academy';

export function AddHabit({ kind, onAdded }: { kind?: Kind; onAdded: () => void }) {
  const { motion, busy, confirmChange, shift } = useSession();
  const [open, setOpen] = useState(false);
  const theme = usePalette();
  const jail = kind === 'jail';
  function close() { if (!busy) setOpen(false); }
  return (
    <>
      <Button onPress={() => setOpen(true)} style={[center, row, {
        alignSelf: 'stretch', gap: 5, borderRadius: 14,
        backgroundColor: theme?.sheet ?? '#1e2e47',
        borderWidth: 1, borderColor: theme?.rule ?? '#405371',
      }]}>
        <Icon name="plus" size={19} color={theme?.tone ?? (jail ? palette.jail.accent : palette.academy.accent)} />
        <Label weight="heavy" size={15}>
          Add habit
        </Label>
      </Button>
      {open && (
        <Modal transparent animationType={motion ? 'fade' : 'none'} onRequestClose={close}>
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={[center, { flex: 1, backgroundColor: '#0a1420cc', padding: 14 }]}>
            <ScrollView keyboardShouldPersistTaps="handled" style={{ flexGrow: 0, width: '100%', maxWidth: 420, borderRadius: 22 }}>
              <HabitForm kind={kind ?? 'academy'} chooseKind={!kind} cancel={close} onAdded={(title, first) => {
                setOpen(false);
                onAdded();
                const date = new Date(first + 'T12:00:00').toLocaleDateString('en', { month: 'short', day: 'numeric' });
                confirmChange(title + (first === shift.day ? ' added to today’s checklist' : ' starts ' + date));
              }} />
            </ScrollView>
          </KeyboardAvoidingView>
        </Modal>
      )}
    </>
  );
}

export function HabitForm({ kind: initialKind, start, onAdded, cancel, chooseKind }: {
  kind: Kind;
  chooseKind?: boolean;
  start?: string;
  onAdded: (title: string, first: string) => void;
  cancel?: () => void;
}) {
  const [kind, setKind] = useState(initialKind);
  const [goal, setGoal] = useState(basic);
  const jail = kind === 'jail';
  const { cue, motion, roster, connected, cases, createCharacter, busy, uncertain, shift, pins, planner: { reminders, save: saveItem }, appearance } =
    useSession();
  const { minimal, names, portraits } = appearance;
  const faces: Face[] = connected
    ? jail
      ? ['later', 'snooze', 'cloud', 'scroll']
      : ['focus', 'books', 'riff', 'strong']
    : jail
      ? jailPortraitChoices
      : academyPortraitChoices;
  const role = jail ? 'Suspect' : 'Recruit';
  const [customize, expand] = useState(false);
  const [days, select] = useState<number[]>([]);
  const [all, showAll] = useState(false);
  const [task, setTask] = useState(!!start);
  const [single, setSingle] = useState(true);
  const once = task && single;
  const [steps, setSteps] = useState<string[]>([]);
  const checklist = steps.map(text => text.trim()).filter(Boolean);
  const personal = task;
  const target = once ? { ...goal, weekly: 0 } : goal;
  const [browse, setBrowse] = useState(false);
  const [customFace, setCustomFace] = useState(false);
  const [saving, setSaving] = useState(false);
  const [thinking, think] = useState(false);
  const [error, fail] = useState('');
  const blocked = saving || thinking || !!busy || !!uncertain;
  const theme = palette[kind];
  const [schedule, showSchedule] = useState(false);
  const [time, setTime] = useState('');
  const reminder = normalizeTime(time);
  const validTime = !reminder || /^([01]\d|2[0-3]):[0-5]\d$/.test(reminder);
  const date = start ?? shift.day;
  const [habit, setHabit] = useState('');
  const nameInput = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [lastAdded, setLastAdded] = useState('');
  const [draft, review] = useState<Routine[]>();
  const quickTask = start && once && !steps.length && !time && goal.unit === 'Check' && !schedule;
  const proposed = quickTask ? taskSuggestions(habit, date) : [];
  const unreadList = task && /\n/.test(habit.trim()) && !proposed.length;
  const [suggested, setSuggested] = useState<{ habit: string; label: string }>();
  const [name, setName] = useState('');
  const [portrait, setFace] = useState<Face>();
  const face = portrait ?? faces[0];
  const duplicate = personal ? undefined : roster.find(
    (member) => member.kind === kind && member.habit.toLowerCase() === habit.trim().toLowerCase(),
  );
  const available = start && !task ? roster.filter(m => !m.archived && !pins.includes(m.id)
    && m.habit.toLowerCase().includes(habit.trim().toLowerCase())) : [];
  const reuse = duplicate && available.includes(duplicate);
  const ready = !unreadList && (!steps.length || !!checklist.length) && validTime && goalSchema.safeParse(target).success && (!duplicate || reuse) && /[\p{L}\p{N}]/u.test(habit);

  async function suggest() {
    if (!ready || blocked || !cases?.suggestCharacter) return;
    think(true);
    fail('');
    try {
      const suggestion = await cases.suggestCharacter({
        kind: jail ? 'suspect' : 'recruit',
        habit: habit.trim(),
      });
      if (!faces.includes(suggestion.portrait_key)) throw Error();
      setSuggested(jail && suggestion.check_in_label
        ? { habit: habit.trim(), label: suggestion.check_in_label } : undefined);
      setName(suggestion.name);
      setCustomFace(true);
      setFace(suggestion.portrait_key);
    } catch {
      fail('Bean is offline. Choose a name or leave it blank.');
    } finally {
      think(false);
    }
  }
  function choose(title: string, nextKind = kind, isTask = task) {
    setLastAdded('');
    const exact = start && !isTask
      ? roster.filter(m => !m.archived && m.habit.toLowerCase() === title.trim().toLowerCase())
      : [];
    if (nextKind === kind && (title !== habit || once) && exact.length === 1) {
      nextKind = exact[0].kind;
    }
    if (nextKind !== kind || task !== isTask) {
      setKind(nextKind);
      setName('');
      setFace(undefined);
      setCustomFace(false);
      setGoal(basic);
      expand(false);
      setBrowse(false);
    }
    const match = exact.find(m => m.kind === nextKind && !pins.includes(m.id));
    if (match !== duplicate && (match || reuse)) {
      setGoal(match ? shift.goal(match.id) : basic);
      select(match ? shift.weekdays[match.id] ?? [] : []);
      setTime(match ? reminders.times['habit:' + match.id] ?? '' : '');
    }
    setHabit(title);
    showAll(false);
    fail('');
  }
  async function save(another = false) {
    if (!ready || blocked) return;
    if (!another) Keyboard.dismiss();
    if (proposed.length) {
      review(proposed);
      return;
    }
    fail('');
    setSaving(true);
    try {
      if (reminder && !reminders.enabled && !(await reminders.toggle(true))) {
        showSchedule(true);
        fail('Alerts are off. Allow notifications or clear the reminder to continue.');
        return;
      }
      const selectedDays = once || goal.weekly ? [] : days;
      if (personal) {
        saveItem({
          id: 'routine-' + newKey(), title: habit.trim(), start: date, once,
          days: selectedDays, goal: target, block: 'Anytime', time: reminder,
          reminder: !!reminder, steps: checklist.length ? checklist : undefined,
        });
        cue('watch');
        if (another) {
          setLastAdded(habit.trim());
          setHabit('');
          nameInput.current?.focus();
          return;
        }
        onAdded(habit.trim(), firstScheduled({ start: date, days: selectedDays }));
        return;
      }
      let id: string | undefined;
      if (duplicate && reuse) {
        id = duplicate.id;
        shift.watchDaily(id, selectedDays, goal, date);
      } else if (connected) {
        id = await createCharacter({
          kind: jail ? 'suspect' : 'recruit', habit: habit.trim(), name: name.trim(), portrait_key: face,
          ...(jail && suggested?.habit === habit.trim() && { check_in_label: suggested.label }),
        }, selectedDays, goal, date);
        if (!id) {
          fail('Couldn’t confirm the save. Check the roster or retry.');
          return;
        }
      } else {
        id = addCustomMember({ kind, habit, name, portrait: face }).id;
        shift.watchDaily(id, selectedDays, goal, date);
      }
      if (reminder || reuse) reminders.setTime('habit:' + id, reminder || undefined);
      if (reuse || !connected) cue('watch');
      onAdded(habit.trim(), firstScheduled({ start: date, days: selectedDays }));
    } finally {
      setSaving(false);
    }
  }

  const suggestions = available.slice(0, all ? available.length : 3).map(m => (
    <Button key={m.id} accessibilityLabel={'Use existing habit ' + m.habit}
      disabled={blocked} onPress={() => choose(m.habit, m.kind)}
      style={[row, { gap: 8, paddingHorizontal: 10, borderRadius: 12, backgroundColor: '#ffffff09' }]}>
      {!portraits && <HabitIcon habit={m.habit} size={26} />}
      <Label size={15} weight="bold" style={{ flex: 1 }}>{m.habit}</Label>
      <Label size={13} color={palette[m.kind].accent}>{m.kind === 'jail' ? 'Cut back' : 'Build'}</Label>
    </Button>
  ));
  const frequency = goal.weekly ? goal.weekly + ' days a week'
    : !days.length || days.length === 7 ? 'Every day'
    : days.slice().sort((a, b) => a - b).map(i => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][i]).join(', ');
  const summary = [task && !once && frequency === 'Every day' && frequency, !once && frequency !== 'Every day' && frequency, reminder,
    target.unit !== 'Check' && target.target + ' ' + unitName(target, target.target),
    !!checklist.length && checklist.length + (checklist.length === 1 ? ' step' : ' steps'),
    jail && start && 'Cut back'].filter(Boolean).join(' · ');
  if (draft) return <TaskPreview tasks={draft} onClose={saved => {
    review(undefined);
    if (saved) setHabit('');
  }} />;
  return (
    <View style={{ padding: 14, gap: 10, borderRadius: 18, backgroundColor: start ? '#1d2e46' : theme.panel }}>
      {!start && <Label size={20} weight="heavy">{jail ? 'Habit to reduce' : 'Habit to build'}</Label>}
      <TextInput ref={nameInput} accessibilityLabel={start ? 'Name' : 'Habit'} value={habit} onChangeText={value => choose(value)} editable={!blocked}
        placeholder={start ? 'What do you want to do?' : jail ? 'Habit to reduce' : 'Habit to build'}
        placeholderTextColor={colors.muted} maxLength={task ? 1000 : 40} multiline={task}
        returnKeyType="done" style={[input, task && { minHeight: 48, maxHeight: 144 }]} />
      {!!lastAdded && <Label accessibilityLiveRegion="polite" color={theme.accent} size={14} numberOfLines={2}>
        Added “{lastAdded}”
      </Label>}
      {unreadList && <Label accessibilityLiveRegion="polite" size={14} color={colors.gold}>
        {quickTask ? 'Couldn’t read this list. Try one short task per line, up to 20.' : 'Use one name here, or start with a list before choosing a schedule or steps.'}
      </Label>}
      {(start || chooseKind) && (
        <View style={[row, { gap: 4, padding: 4, borderRadius: 14, backgroundColor: colors.ink }]}>
          {(['task', 'academy', 'jail'] as const).map(type => {
            if (!start && type === 'task') return null;
            const active = type === (task ? 'task' : kind);
            const color = type === 'jail' ? colors.gold : palette.academy.accent;
            return (
              <Button key={type} disabled={blocked || ((!!steps.length || habit.length > 40) && type !== 'task')}
                accessibilityState={{ selected: active }}
                onPress={() => {
                  if (active) return;
                  const isTask = type === 'task';
                  setTask(isTask);
                  choose(habit, isTask ? 'academy' : type, isTask);
                }}
                style={[center, { flex: 1, borderRadius: 11, backgroundColor: active ? color + '24' : 'transparent' }]}>
                <Label weight="bold" size={14} color={active ? color : colors.muted}>
                  {type === 'task' ? 'Task' : type === 'jail' ? 'Cut back' : 'Build habit'}
                </Label>
              </Button>
            );
          })}
        </View>
      )}
      {task && (
        <Button disabled={blocked} accessibilityRole="switch" accessibilityState={{ checked: !once }}
          onPress={() => setSingle(!single)} style={[row, { paddingHorizontal: 4 }]}>
          <Icon name="history" size={18} color={colors.blue} />
          <Label weight="bold" style={{ flex: 1 }} size={15}>Repeat</Label>
          <Label size={14} color={once ? colors.muted : colors.blue}>{once ? 'Just once' : frequency}</Label>
          <Icon name={once ? 'plus' : 'check'} size={16} color={once ? colors.muted : colors.blue} />
        </Button>
      )}
      {!!available.length && !duplicate && !!habit.trim() && (
        <View style={{ gap: 4 }}>
          <Label size={13} color={colors.muted}>Your habits</Label>
          {suggestions}
        </View>
      )}
      {duplicate && <Label size={14} color={reuse ? theme.accent : colors.gold}>
        {duplicate.archived ? 'Archived. Restore from Archive.' : reuse ? 'Using your existing habit.'
          : pins.includes(duplicate.id) ? 'This habit is already on your calendar.' : 'Already in your roster. Add it from Calendar.'}
      </Label>}
      <Button accessibilityState={{ expanded: schedule }} accessibilityLabel={start ? 'Options' : 'Schedule and goal, ' + frequency}
        onPress={() => showSchedule(!schedule || !validTime || !goalSchema.safeParse(target).success || (!!steps.length && !checklist.length))} style={[row, { paddingHorizontal: 4 }]}>
        <Icon name="calendar" color={theme.accent} size={19} />
        <Label weight="bold" size={15} style={{ flex: 1 }}>
          {start ? summary || 'Options' : frequency + (reminder ? ' · ' + reminder : '')}
        </Label>
        <Label weight="bold" style={{ maxWidth: '60%' }} size={13} color={colors.blue}>
          {schedule ? 'Done' : start ? summary ? 'Edit' : once ? 'Steps, reminder' : task ? 'Days, steps, reminder' : 'Days, reminder & more' : jail ? 'Schedule' : 'Schedule & goal'}
        </Label>
        <Icon name={schedule ? 'up' : 'down'} size={14} color={theme.accent} />
      </Button>
      {schedule && (
        <>
          {!once && !goal.weekly && <DayPicker days={days} select={select} />}
          {!jail && !steps.length && <GoalEditor value={target} change={setGoal} allowWeekly={!once} />}
          {task && goal.unit === 'Check' && (steps.length ? (
            <>
              <StepList items={steps.map(text => ({ text, done: false }))} change={items => setSteps(items.map(item => item.text))} />
              {!checklist.length && <Label size={13} color={colors.muted}>Enter a step or remove the empty row.</Label>}
            </>
          ) : (
            <Button onPress={() => setSteps([''])} style={row}>
              <Icon name="plus" color={colors.blue} size={17} />
              <Label weight="bold" size={14} color={colors.blue}>Add steps</Label>
            </Button>
          ))}
          <View style={row}>
            <Label size={14} weight="bold" style={{ flex: 1 }}>Reminder (optional)</Label>
            <TextInput accessibilityLabel="Reminder time, 24-hour clock" value={time} onChangeText={v => { setTime(v); fail(''); }}
              onBlur={() => setTime(normalizeTime(time))} keyboardType="number-pad" maxLength={5} selectTextOnFocus
              placeholder="HH:mm" placeholderTextColor={colors.muted} style={[input, { width: 92, textAlign: 'center' }]} />
          </View>
          {!validTime && <Label size={13} color={colors.gold}>Enter a time like 09:30 or 1730.</Label>}
          {validTime && !!reminder && !reminders.enabled && <Label size={13} color={colors.muted}>Saving will ask for notification permission.</Label>}
        </>
      )}
      {!connected && !personal && <Label size={13} color={colors.muted}>Demo habits last for this session.</Label>}
      {!!error && <Label accessibilityRole="alert" color={colors.gold}>{error}</Label>}
      <View style={[row, { gap: 8 }]}>
        {cancel && <Button disabled={blocked} onPress={cancel} style={{ paddingHorizontal: 9 }}>
          <Label color={colors.muted} weight="bold">Cancel</Label>
        </Button>}
        <Button disabled={!ready || blocked} onPress={() => save()} style={[center, {
          flex: 1, backgroundColor: ready && !blocked ? theme.accent : '#ffffff12', borderRadius: 13,
        }]}>
          <Label weight="heavy" color={ready && !blocked ? colors.ink : colors.muted}>
            {saving ? 'Saving…' : proposed.length ? (proposed.length === 1 ? 'Preview task' : 'Preview ' + proposed.length + ' tasks')
              : start ? 'Add to list' : 'Add habit'}
          </Label>
        </Button>
        {quickTask && ready && !proposed.length && <Button disabled={blocked} onPress={() => save(true)}
          style={[center, { flex: 1, backgroundColor: '#ffffff0d', borderRadius: 13 }]}>
          <Label size={14} weight="bold" color={colors.blue} style={{ textAlign: 'center' }}>Add &amp; next</Label>
        </Button>}
      </View>
      {!!available.length && !habit.trim() && (
        <View style={{ gap: 4 }}>
          <Button onPress={() => showAll(!all)} accessibilityState={{ expanded: all }} style={[row, center]}>
            <Label size={14} weight="bold" color={colors.blue}>{all ? 'Hide habits' : 'Choose from my habits'}</Label>
            <Icon name={all ? 'up' : 'down'} size={14} color={colors.blue} />
          </Button>
          {all && suggestions}
        </View>
      )}
      {!reuse && !start && <>
        {!start && (!habit.trim() || browse) && !duplicate && <>
          <Button
            style={[row, { justifyContent: 'space-between' }]}
            onPress={() => setBrowse(!browse)}
            accessibilityState={{ expanded: browse }}
          >
            <Label weight="bold" color={theme.accent}>
              {browse ? 'Choose an idea' : 'Habit ideas'}
            </Label>
            <View style={row}>
              {!minimal && !browse && [0, 1, 2].map((i) => <HabitBadge key={i} index={i} size={23} />)}
              <Icon name={browse ? 'up' : 'down'} size={16} color={theme.accent} />
            </View>
          </Button>
          {browse && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {habits.map(([label, , bad, suspect, good, recruit], i) => {
                const idea = jail ? bad : good;
                return (
                  <Button
                    key={label}
                    accessibilityLabel={label + ' · ' + idea}
                    disabled={blocked}
                    style={{
                      width: '31.5%',
                      alignItems: 'center',
                      paddingVertical: 7,
                      gap: 2,
                      borderRadius: 14,
                      backgroundColor: habit === idea ? theme.accent + '33' : '#ffffff0c',
                    }}
                    onPress={() => {
                      choose(idea);
                      if (!name.trim() || habits.some((h) => name === h[jail ? 3 : 5]))
                        setName(jail ? suspect : recruit);
                      if (!customFace) setFace(faces[i % faces.length]);
                      setBrowse(false);
                      cue('watch');
                    }}
                  >
                    {!portraits ? <HabitIcon habit={idea} size={26} /> : !minimal && <HabitBadge index={i} />}
                    <Label weight="bold" size={12}>
                      {idea}
                    </Label>
                  </Button>
                );
              })}
            </View>
          )}
        </>}
        {(names || portraits) && <Button onPress={() => expand(!customize)} accessibilityState={{ expanded: customize }} style={row}>
          <Label color={theme.accent} weight="bold" style={{ flex: 1 }}>Customize character</Label>
          <Icon name={customize ? 'up' : 'down'} size={16} color={theme.accent} />
        </Button>}
        {customize && (
          <>
            {names && portraits && <IdentityStrip key={face} face={face} kind={kind} motion={motion}
              title={jail ? 'Jail' : 'Academy'} name={name.trim() || 'New ' + role.toLowerCase()} habit={habit.trim()} />}
            {names && <TextInput
              accessibilityLabel={role + ' name'}
              placeholder={role + ' name (optional)'}
              placeholderTextColor={colors.muted}
              value={name}
              onChangeText={setName}
              editable={!blocked}
              maxLength={30}
              style={input}
            />}
            {portraits && <>
            <Label size={14} weight="bold" color={colors.muted}>
              Choose a face
            </Label>
            <View
              style={[row, { justifyContent: 'space-between', flexWrap: 'wrap', gap: 4 }]}
            >
              {faces.map((f) => (
                <Button
                  key={f}
                  disabled={blocked}
                  accessibilityLabel={`Face ${f}`}
                  accessibilityState={{ selected: face === f }}
                  onPress={() => {
                    setFace(f);
                    setCustomFace(true);
                  }}
                  style={{
                    borderRadius: 16,
                    borderWidth: 2,
                    borderColor: face === f ? theme.accent : 'transparent',
                    padding: 2,
                  }}
                >
                  <CharacterPhoto
                    portrait={f}
                    name={f}
                    phase={jail ? 'Investigating' : undefined}
                    size={46}
                  />
                </Button>
              ))}
            </View>
            </>}
            {names && portraits && cases?.suggestCharacter && (
              <Button disabled={!ready || blocked} style={center} onPress={suggest}>
                <Label size={14} weight="bold" color={ready ? theme.accent : colors.muted}>
                  {thinking ? 'Checking aliases…' : 'Suggest name & face with AI'}
                </Label>
              </Button>
            )}
          </>
        )}
      </>}
    </View>
  );
}

export function DayPicker({ days, select }: { days: number[]; select: (v: number[]) => void }) {
  const { preferences: { sunday } } = useSession();
  const everyDay = !days.length || days.length === 7;
  const names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const order = sunday ? [0, 1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5, 6, 0];
  return (
    <View style={{ gap: 5 }}>
      <View style={[row, { gap: 5 }]}>
        {[
          { title: 'Every day', values: [] },
          { title: 'Weekdays', values: [1, 2, 3, 4, 5] },
          { title: 'Weekends', values: [0, 6] },
        ].map(({ title, values }) => {
          const active = !values.length ? everyDay : values.length === days.length && values.every(d => days.includes(d));
          return (
            <Button key={title} accessibilityState={{ selected: active }} onPress={() => select(values)}
              style={[center, { flex: 1, borderRadius: 12, backgroundColor: active ? '#85bcff26' : 'transparent' }]}>
              <Label weight="bold" size={13} color={active ? colors.blue : colors.muted}>{title}</Label>
            </Button>
          );
        })}
      </View>
      <View style={[row, { flexWrap: 'wrap', gap: 4 }]}>
        {order.map(
          i => {
            const name = names[i];
            const selected = !everyDay && days.includes(i);
            return (
              <Button
                key={name}
                accessibilityLabel={name}
                accessibilityState={{ selected }}
                onPress={() => {
                  const next = everyDay ? [i] : selected ? days.filter(d => d !== i) : [...days, i];
                  select(next.length === 7 ? [] : next);
                }}
                style={[
                  center,
                  {
                    flex: 1,
                    minWidth: 29,
                    backgroundColor: selected ? colors.blue : colors.ink,
                    borderRadius: 10,
                  },
                ]}
              >
                <Label size={13} color={selected ? colors.ink : colors.paper}>
                  {name.slice(0, 2)}
                </Label>
              </Button>
            );
          },
        )}
      </View>
    </View>
  );
}
