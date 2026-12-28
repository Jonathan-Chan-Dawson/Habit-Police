import { normalizeTime } from '../agenda/reminders';
import { firstScheduled } from '../agenda/routines';
import { basic, goalSchema } from '../agenda/model';
import { GoalEditor } from '../agenda/goal-editor';
import { habits, HabitBadge } from './habits';
import { Icon } from '@/components/art/symbols';
import { IdentityStrip } from './update-card';
import { academyPortraitChoices, jailPortraitChoices } from '../jail/mission-state';
import { useSession } from '../session';
import { useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, ScrollView, Modal, TextInput, View } from 'react-native';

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

export function AddHabit({ kind, onAdded }: { kind: Kind; onAdded: () => void }) {
  const { motion, busy, confirmChange, shift } = useSession();
  const [open, setOpen] = useState(false);
  const jail = kind === 'jail';
  function close() { if (!busy) setOpen(false); }
  return (
    <>
      <Button onPress={() => setOpen(true)} style={[center, row, {
        alignSelf: 'stretch', gap: 5, borderRadius: 14,
        backgroundColor: jail ? palette.jail.accent : colors.gold,
      }]}>
        <Icon name="plus" size={20} color={colors.ink} />
        <Label weight="heavy" color={colors.ink}>
          Add habit
        </Label>
      </Button>
      {open && (
        <Modal transparent animationType={motion ? 'fade' : 'none'} onRequestClose={close}>
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={[center, { flex: 1, backgroundColor: '#0a1420cc', padding: 14 }]}>
            <ScrollView keyboardShouldPersistTaps="handled" style={{ flexGrow: 0, width: '100%', maxWidth: 420, borderRadius: 22 }}>
              <HabitForm kind={kind} cancel={close} onAdded={(title, first) => {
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

export function HabitForm({ kind: initialKind, start, onAdded, cancel }: {
  kind: Kind;
  start?: string;
  onAdded: (title: string, first: string) => void;
  cancel?: () => void;
}) {
  const [kind, setKind] = useState(initialKind);
  const [goal, setGoal] = useState(basic);
  const jail = kind === 'jail';
  const { cue, motion, roster, connected, cases, createCharacter, busy, uncertain, shift, pins, planner: { reminders }, appearance } =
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
  const [name, setName] = useState('');
  const [portrait, setFace] = useState<Face>();
  const face = portrait ?? faces[0];
  const duplicate = roster.find(
    (member) => member.kind === kind && member.habit.toLowerCase() === habit.trim().toLowerCase(),
  );
  const available = start ? roster.filter(m => m.kind === kind && !m.archived && !pins.includes(m.id)
    && m.habit.toLowerCase().includes(habit.trim().toLowerCase())) : [];
  const reuse = duplicate && available.includes(duplicate);
  const ready = validTime && goalSchema.safeParse(goal).success && (!duplicate || reuse) && /[\p{L}\p{N}]/u.test(habit);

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
      setName(suggestion.name);
      setCustomFace(true);
      setFace(suggestion.portrait_key);
    } catch {
      fail('Bean is offline. Choose a name or leave it blank.');
    } finally {
      think(false);
    }
  }
  function choose(title: string, nextKind = kind) {
    const switching = nextKind !== kind;
    if (switching) {
      setKind(nextKind);
      setName('');
      setFace(undefined);
      setCustomFace(false);
      setGoal(basic);
      expand(false);
      setBrowse(false);
      showAll(false);
    }
    const match = start && roster.find(m => m.kind === nextKind && !m.archived && !pins.includes(m.id) && m.habit.toLowerCase() === title.trim().toLowerCase());
    if (match !== duplicate && (match || reuse)) {
      setGoal(match ? shift.goal(match.id) : basic);
      select(match ? shift.weekdays[match.id] ?? [] : []);
      setTime(match ? reminders.times['habit:' + match.id] ?? '' : '');
    }
    setHabit(title);
    fail('');
  }
  async function save() {
    if (!ready || blocked) return;
    Keyboard.dismiss();
    fail('');
    setSaving(true);
    try {
      if (reminder && !reminders.enabled && !(await reminders.toggle(true))) {
        showSchedule(true);
        fail('Alerts are off. Allow notifications or clear the reminder to continue.');
        return;
      }
      const selectedDays = goal.weekly ? [] : days;
      let id: string | undefined;
      if (duplicate && reuse) {
        id = duplicate.id;
        shift.watchDaily(id, selectedDays, goal, date);
      } else if (connected) {
        id = await createCharacter({
          kind: jail ? 'suspect' : 'recruit', habit: habit.trim(), name: name.trim(), portrait_key: face,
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

  const frequency = goal.weekly ? goal.weekly + ' days a week'
    : !days.length || days.length === 7 ? 'Every day'
    : days.slice().sort((a, b) => a - b).map(i => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][i]).join(', ');
  return (
    <>
    {start && (
      <View style={[row, { gap: 5, backgroundColor: colors.ink, padding: 4, borderRadius: 15 }]}>
        {(['academy', 'jail'] as const).map(k => (
          <Button key={k} disabled={blocked} accessibilityState={{ selected: k === kind }}
            onPress={() => choose(habit, k)}
            style={[center, { flex: 1, backgroundColor: k === kind ? theme.panel : 'transparent', borderRadius: 12 }]}>
            <Label size={15} weight="bold" color={k === kind ? theme.accent : colors.muted}>
              {k === 'academy' ? 'Build a habit' : 'Cut back'}
            </Label>
          </Button>
        ))}
      </View>
    )}
    <View style={{ padding: 14, gap: 9, borderRadius: 18, backgroundColor: theme.panel }}>
      {!start && <Label size={20} weight="heavy">{jail ? 'Habit to reduce' : 'Habit to build'}</Label>}
      <TextInput accessibilityLabel="Habit" value={habit} onChangeText={choose} editable={!blocked}
        placeholder={jail ? 'Habit name, e.g. Late scrolling' : 'Habit name, e.g. Morning walk'}
        placeholderTextColor={colors.muted} maxLength={40} returnKeyType="done" style={input} />
      {!!available.length && !duplicate && (
        <View style={{ flexDirection: 'row', flexWrap: all ? 'wrap' : 'nowrap', gap: 6 }}>
          {available.slice(0, all ? available.length : 2).map(m => (
            <Button key={m.id} accessibilityLabel={'Use existing habit ' + m.habit}
              disabled={blocked} onPress={() => choose(m.habit)} style={[center, { flexShrink: 1, backgroundColor: '#ffffff0e', paddingHorizontal: 10, borderRadius: 12 }]}>
              <Label numberOfLines={all ? undefined : 1} size={14} color={theme.accent} weight="bold">{m.habit}</Label>
            </Button>
          ))}
          {available.length > 2 && <Button accessibilityState={{ expanded: all }} onPress={() => showAll(!all)} style={{ paddingHorizontal: 6 }}>
            <Label size={14} color={colors.blue}>{all ? 'Less' : 'All ' + available.length}</Label>
          </Button>}
        </View>
      )}
      {duplicate && <Label size={14} color={reuse ? theme.accent : colors.gold}>
        {duplicate.archived ? 'Archived. Restore from Manage.' : reuse ? 'Already in your roster. Your progress stays with it.'
          : pins.includes(duplicate.id) ? 'This habit is already on your calendar.' : 'Already in your roster. Add it from Calendar.'}
      </Label>}
      <Button accessibilityState={{ expanded: schedule }} accessibilityLabel={'Schedule and goal, ' + frequency}
        onPress={() => showSchedule(!schedule || !validTime)} style={[row, { paddingHorizontal: 4 }]}>
        <Icon name="calendar" color={theme.accent} size={19} />
        <Label weight="bold" size={15} style={{ flex: 1 }}>{frequency}{reminder ? ' · ' + reminder : ''}</Label>
        <Label weight="bold" size={13} color={theme.accent}>{schedule ? 'Done' : jail ? 'Schedule' : 'Schedule & goal'}</Label>
        <Icon name={schedule ? 'up' : 'down'} size={14} color={theme.accent} />
      </Button>
      {schedule && (
        <>
          {!goal.weekly && <DayPicker days={days} select={select} />}
          {!jail && <GoalEditor value={goal} change={setGoal} />}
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
      {!connected && <Label size={13} color={colors.muted}>Demo habits last for this session.</Label>}
      {!!error && <Label accessibilityRole="alert" color={colors.gold}>{error}</Label>}
      <View style={[row, { gap: 8 }]}>
        {cancel && <Button disabled={blocked} onPress={cancel} style={{ paddingHorizontal: 9 }}>
          <Label color={colors.muted} weight="bold">Cancel</Label>
        </Button>}
        <Button disabled={!ready || blocked} onPress={save} style={[center, {
          flex: 1, backgroundColor: ready && !blocked ? theme.accent : '#ffffff12', borderRadius: 13,
        }]}>
          <Label weight="heavy" color={ready && !blocked ? colors.ink : colors.muted}>
            {saving ? 'Saving…' : reuse ? 'Add to calendar' : 'Add habit'}
          </Label>
        </Button>
      </View>
      {!reuse && <>
        {(!start || !available.length) && (!habit.trim() || browse) && !duplicate && <>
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
                    {!minimal && <HabitBadge index={i} />}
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
    </>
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
