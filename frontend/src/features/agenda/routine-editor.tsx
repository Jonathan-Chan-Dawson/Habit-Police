import { typeface } from '@/constants/precinct';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StepList } from '../missions/mission-editor';
import { normalizeTime } from './reminders';
import { useSession } from '../session';
import { localDay } from '@/services/attempt';
import { newKey } from '@/services/connected';
import { accent, ink, line, muted, paper, soft, surface } from './theme';
import { basic, goalSchema, units } from './model';
import { RoutineCalendar } from './routine-calendar';
import { blocks, routineSchema, type Routine } from './routines';

export const templates = [
  {
    title: 'Deep work', detail: '25 min on weekdays', block: 'Morning', days: [1, 2, 3, 4, 5],
    goal: { ...basic, unit: 'Minutes', target: 25, minimum: 5, stretch: 50 },
  },
  {
    title: 'Read', detail: '10 pages each night', block: 'Evening', days: [],
    goal: { ...basic, unit: 'Pages', target: 10, minimum: 3, stretch: 20 },
  },
  {
    title: 'Take a walk', detail: '20 min, 3 days a week', block: 'Afternoon', days: [],
    goal: { ...basic, unit: 'Minutes', target: 20, minimum: 5, weekly: 3 },
  },
  {
    title: 'Plan tomorrow', detail: 'Check off each night', block: 'Evening', days: [],
    goal: basic,
  },
] satisfies (Pick<Routine, 'title' | 'block' | 'days' | 'goal'> & { detail: string })[];

const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const repeats = ['Daily', 'Pick days', 'Flexible'] as const;
const defaults = { Check: 1, Minutes: 25, Pages: 10, Count: 3, Glasses: 8 };
const numFields = ['target', 'minimum', 'stretch'] as const;

function frequency(item: Pick<Routine, 'days' | 'goal'>) {
  return item.goal.weekly ? 'Flexible' : item.days.length ? 'Pick days' : 'Daily';
}

function Choice({
  label, active, onPress, name, compact,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  name?: string;
  compact?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name ?? label}
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={({ pressed }) => [s.choice, compact && s.compact, active && s.picked, pressed && s.press]}
    >
      <Text style={[s.choiceText, active && s.pickedText]}>{label}</Text>
    </Pressable>
  );
}

export function RoutineEditor({
  initial, day, today = localDay(new Date()), sunday = false, onSave, onClose,
}: {
  initial?: Routine;
  day: string;
  today?: string;
  sunday?: boolean;
  onSave: (item: Routine) => void;
  onClose: () => void;
}) {
  const { planner: { reminders } } = useSession();
  const [item, setItem] = useState<Routine>(() => initial ?? {
    id: 'routine-' + newKey(), title: '', block: 'Anytime', time: '',
    start: day < today ? today : day, days: [], once: true, goal: basic,
  });
  const [repeat, setRepeat] = useState(() => frequency(item));
  const [advanced, expand] = useState(false);
  const [showDate, setShowDate] = useState(false);
  const [archive, setArchive] = useState(false);
  const { title, once, start, days, goal } = item;
  const weekly = !once && repeat === 'Flexible';
  const custom = !once && repeat === 'Pick days';
  const plannedGoal = { ...goal, weekly: weekly ? goal.weekly || 3 : 0 };
  const result = routineSchema.safeParse({
    ...item, steps: goal.unit === 'Check' ? item.steps?.map(v => v.trim()).filter(Boolean) : undefined,
    days: custom ? days : [], time: normalizeTime(item.time), goal: plannedGoal,
  });
  const problem = item.reminder && !item.time.trim() ? 'Enter a time for this reminder.'
    : once && start < today ? 'Choose today or a later date for this task.'
    : custom && !days.length ? 'Choose at least one day of the week.'
    : !goalSchema.safeParse(plannedGoal).success
      ? 'Set a positive target. Minimum must be lower and stretch higher, or leave them blank.'
      : !result.success && title.trim() ? 'Enter a time like 09:30 or 1730, or leave it blank.'
        : '';
  const date = new Date(start + 'T12:00:00');
  const kind = once ? 'task' : 'repeating task';
  const action = initial ? 'Save changes' : 'Add ' + kind;
  const valid = result.success && !problem;
  const change = (patch: Partial<Routine>) => setItem((old) => ({ ...old, ...patch }));
  const back = () => archive ? setArchive(false) : onClose();

  return (
    <Modal transparent onRequestClose={back}>
      <SafeAreaView style={s.overlay}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.center}>
          <View style={s.sheet} accessibilityViewIsModal>
            <View style={s.header}>
              <Text accessibilityRole="header" style={s.heading}>
                {archive ? 'Archive ' + kind + '?' : initial ? 'Edit task' : 'New task'}
              </Text>
              <Pressable accessibilityRole="button" onPress={back} style={s.link}>
                <Text style={s.linkText}>Cancel</Text>
              </Pressable>
            </View>
            {archive && initial ? (
              <View style={s.content}>
                <Text style={s.body} numberOfLines={2}>{initial.title}</Text>
                <Text style={s.body}>This {initial.once ? 'task' : 'routine'} will leave your plan. Past entries will stay in the calendar.</Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => onSave({ ...initial, archived: true })}
                  style={[s.save, s.archive]}
                >
                  <Text style={s.saveText}>Confirm archive</Text>
                </Pressable>
              </View>
            ) : (
              <>
                <ScrollView
                  keyboardShouldPersistTaps="handled"
                  keyboardDismissMode="on-drag"
                  contentContainerStyle={s.content}
                  style={{ flexShrink: 1 }}
                >
                  <View style={s.row}>
                    <Choice label="Once" active={once} onPress={() => change({ once: true })} />
                    <Choice label="Repeating" active={!once} onPress={() => change({ once: false })} />
                  </View>
                  {!once && (
                    <View style={s.group}>
                      <View style={s.row}>
                        {repeats.map((r) => (
                          <Choice key={r} label={r === 'Flexible' ? 'Days per week' : r} active={r === repeat} onPress={() => setRepeat(r)} />
                        ))}
                      </View>
                      {custom && (
                        <View style={s.seven}>
                          {weekdays.map((_, i) => {
                            const n = (i + (sunday ? 0 : 1)) % 7;
                            const selected = days.includes(n);
                            return (
                              <Choice
                                key={n}
                                compact
                                label={weekdays[n].slice(0, 2)}
                                name={weekdays[n]}
                                active={selected}
                                onPress={() => change({ days: selected ? days.filter((d) => d !== n) : [...days, n] })}
                              />
                            );
                          })}
                        </View>
                      )}
                      {weekly && (
                        <>
                          <Text style={s.caption}>How many days each week?</Text>
                          <View style={s.seven}>
                            {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                              <Choice
                                key={n}
                                compact
                                label={String(n)}
                                name={n + (n === 1 ? ' day' : ' days') + ' per week'}
                                active={plannedGoal.weekly === n}
                                onPress={() => change({ goal: { ...goal, weekly: n } })}
                              />
                            ))}
                          </View>
                        </>
                      )}
                    </View>
                  )}
                  <View style={s.group}>
                    <Text style={s.label}>{'Name · ' + date.toLocaleDateString('en', { month: 'short', day: 'numeric' })}</Text>
                    <TextInput
                      accessibilityLabel="Name"
                      value={title}
                      onChangeText={(text) => change({ title: text })}
                      placeholder={once ? 'Return library books' : 'Read after dinner'}
                      placeholderTextColor={muted}
                      returnKeyType="done"
                      style={s.input}
                    />
                  </View>
                  {goal.unit === 'Check' && (
                    <View style={s.group}>
                      {item.steps && <StepList items={item.steps.map(text => ({ text, done: false }))}
                        change={next => change({ steps: next.length ? next.map(step => step.text) : undefined })} />}
                      {!item.steps && <Pressable accessibilityRole="button" onPress={() => change({ steps: [''] })} style={s.link}>
                        <Text style={s.linkText}>+ Add checklist steps</Text>
                      </Pressable>}
                    </View>
                  )}
                  <Pressable accessibilityRole="button" accessibilityState={{ expanded: advanced }}
                    onPress={() => expand(!advanced)} style={s.link}>
                    <Text style={s.linkText}>{advanced ? 'Hide options' : item.steps?.length ? 'Date, time & reminder  ⌄' : 'Date, reminder & goal  ⌄'}</Text>
                  </Pressable>
                  {advanced && <>
                  <View style={s.group}>
                    <View style={s.row}>
                      <View style={{ flexGrow: 2, flexBasis: 140, gap: 6 }}>
                        <Text style={s.label}>{once ? 'Due date' : 'Start date'}</Text>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={'Choose ' + (once ? 'due' : 'start') + ' date, ' + start}
                          accessibilityState={{ expanded: showDate }}
                          style={[s.input, s.date]}
                          onPress={() => setShowDate(!showDate)}
                        >
                          <Text style={s.linkText}>
                            {date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                          </Text>
                          <Text style={s.linkText}>{showDate ? '−' : '+'}</Text>
                        </Pressable>
                      </View>
                      <View style={{ flexGrow: 1, flexBasis: 114, gap: 6 }}>
                        <Text style={s.label}>Time (optional)</Text>
                        <TextInput
                          accessibilityLabel="Time, 24-hour clock"
                          placeholder="HH:mm"
                          placeholderTextColor={muted}
                          keyboardType="number-pad"
                          value={item.time}
                          onChangeText={(time) => change({ time })}
                          onBlur={() => change({ time: normalizeTime(item.time) })}
                          maxLength={5}
                          style={s.input}
                        />
                      </View>
                    </View>
                  <View style={s.group}>
                    <Choice label={item.reminder ? 'Reminder on' : 'Remind me at this time'}
                      active={!!item.reminder} onPress={() => change({ reminder: !item.reminder })} />
                    {item.reminder && !reminders.enabled && (
                      <Pressable accessibilityRole="button" style={s.link} onPress={() => reminders.toggle(true)}>
                        <Text style={s.linkText}>Allow alerts on this device</Text>
                      </Pressable>
                    )}
                    {item.reminder && <Text style={s.caption}>{reminders.problem || (Platform.OS === 'web'
                      ? 'Keep this tab open for browser alerts. Completed and rest days are skipped.'
                      : 'Uses local time. Completed and rest days are skipped.')}</Text>}
                  </View>
                  {showDate && (
                      <>
                        <RoutineCalendar
                          today={today}
                          minDate={today}
                          selected={start < today ? today : start}
                          sunday={sunday}
                          onSelect={(value) => change({ start: value })}
                        />
                        <Text style={s.caption}>Choose today or a later date.</Text>
                      </>
                    )}
                  </View>
                  <View style={s.group}>
                    <Text style={s.label}>Time of day</Text>
                    <View style={s.row}>
                      {blocks.map((block) => (
                        <Choice key={block} label={block} active={item.block === block} onPress={() => change({ block })} />
                      ))}
                    </View>
                  </View>
                  {!item.steps?.length && <View style={s.group}>
                    <Text style={s.label}>Track progress by</Text>
                    <View style={s.row}>
                      {units.map((unit) => (
                        <Choice
                          key={unit}
                          label={unit === 'Check' ? 'Check off' : unit === 'Minutes' ? 'Minutes / timer' : unit}
                          active={unit === goal.unit}
                          onPress={() => {
                            if (unit !== goal.unit) {
                              change({ goal: { ...basic, unit, weekly: goal.weekly, target: defaults[unit] } });
                            }
                          }}
                        />
                      ))}
                    </View>
                    {goal.unit !== 'Check' && (
                      <>
                        <View style={s.row}>
                          {numFields.map((field) => (
                            <View style={s.amount} key={field}>
                              <Text style={s.label}>{field[0].toUpperCase() + field.slice(1)}</Text>
                              <TextInput
                                accessibilityLabel={field + ' in ' + goal.unit.toLowerCase()}
                                value={String(goal[field] || '')}
                                keyboardType="number-pad"
                                maxLength={4}
                                placeholder={field === 'target' ? '1' : '—'}
                                placeholderTextColor={muted}
                                selectTextOnFocus
                                onChangeText={(text) => change({ goal: { ...goal, [field]: Number(text.replace(/\D/g, '')) } })}
                                style={s.input}
                              />
                            </View>
                          ))}
                        </View>
                        <Text style={s.caption}>Minimum and stretch are optional. Reaching the minimum counts.</Text>
                      </>
                    )}
                  </View>}
                  </>}
                  {initial && !initial.archived && (
                    <Pressable accessibilityRole="button" onPress={() => setArchive(true)} style={s.link}>
                      <Text style={s.danger}>Archive {initial.once ? 'task' : 'routine'}</Text>
                    </Pressable>
                  )}
                </ScrollView>
                <View style={s.footer}>
                  {!!problem && <Text accessibilityLiveRegion="polite" style={s.danger}>{problem}</Text>}
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={action}
                    disabled={!valid}
                    accessibilityState={{ disabled: !valid }}
                    onPress={() => { if (result.success && !problem) onSave(result.data); }}
                    style={({ pressed }) => [s.save, !valid && s.disabled, pressed && s.press]}
                  >
                    <Text style={s.saveText}>{action}</Text>
                  </Pressable>
                </View>
              </>
            )}
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const s = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(17,39,48,0.44)' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', margin: 10 },
  sheet: { width: '100%', maxWidth: 510, maxHeight: '100%', borderRadius: 22, backgroundColor: surface, overflow: 'hidden' },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingVertical: 8, borderBottomWidth: 1, borderColor: line },
  heading: { color: ink, fontFamily: typeface.bold, fontSize: 21, flex: 1 },
  link: { minHeight: 44, justifyContent: 'center' },
  linkText: { fontFamily: typeface.bold, color: accent, fontSize: 15 },
  content: { padding: 18, gap: 19 },
  body: { fontFamily: typeface.body, fontSize: 16, lineHeight: 24, color: ink },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  seven: { flexDirection: 'row', gap: 4 },
  group: { gap: 8 },
  label: { fontSize: 14, fontFamily: typeface.bold, color: ink },
  caption: { fontFamily: typeface.body, fontSize: 13, color: muted, lineHeight: 18 },
  template: { flexBasis: '46%', flexGrow: 1, backgroundColor: soft, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12, gap: 3 },
  templateTitle: { fontFamily: typeface.bold, color: accent, fontSize: 15 },
  input: { fontFamily: typeface.body, fontSize: 16, color: ink, borderWidth: 1, borderColor: line, backgroundColor: paper, minHeight: 46, borderRadius: 11, paddingHorizontal: 11, paddingVertical: 10 },
  date: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  amount: { gap: 6, flexGrow: 1, flexBasis: 72 },
  choice: { borderWidth: 1, borderColor: line, borderRadius: 12, flexGrow: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10, paddingVertical: 6 },
  choiceText: { fontSize: 14, color: muted, fontFamily: typeface.body },
  compact: { flex: 1, paddingHorizontal: 0, borderRadius: 9 },
  picked: { backgroundColor: soft, borderColor: accent },
  pickedText: { color: accent, fontFamily: typeface.bold },
  footer: { paddingVertical: 12, paddingHorizontal: 18, gap: 8, borderTopWidth: 1, borderColor: line },
  save: { backgroundColor: accent, padding: 12, borderRadius: 13, alignItems: 'center', justifyContent: 'center', minHeight: 48 },
  saveText: { color: surface, fontFamily: typeface.bold, fontSize: 16 },
  danger: { color: '#ffab92', fontSize: 14, fontFamily: typeface.body },
  archive: { backgroundColor: '#ffab92' },
  disabled: { opacity: 0.5 },
  press: { opacity: 0.75 },
});
