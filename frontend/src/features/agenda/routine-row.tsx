import { Icon } from '@/components/art/symbols';
import { colors, typeface } from '@/constants/precinct';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSession } from '../session';
import { type AgendaRow, completed, schedule } from './schedule';
import { type Routine } from './routines';
import { maxAmount, nextStep, suggestedGoal, tier, unitName, weekCount } from './model';
import { accent, ink, line, muted, soft, surface } from './theme';
import { HabitIcon } from '../characters/habits';
import { ChecklistStep } from '../missions/checklist-step';
import { focusMission, startFocus } from './focus';

export function SmallAction({ label, action, name, primary = false }: {
  label: string; action: () => void; name?: string; primary?: boolean;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={name ?? label} onPress={action}
      style={({ pressed }) => [s.action, primary && s.primary, pressed && s.pressed]}>
      <Text style={[s.actionText, primary && { color: surface }]}>{label}</Text>
    </Pressable>
  );
}

export function RoutineRow({ row, time, date, edit, log }: {
  row: AgendaRow;
  time: string;
  date: string;
  edit: (item: Routine) => void;
  log: (row: AgendaRow, amount: number, rest?: boolean, checked?: number[]) => void;
}) {
  const { item, entry, member, filed } = row;
  const { shift, appearance, preferences, connected, planner } = useSession();
  const { id, goal, title } = item;
  const { unit, target, weekly } = goal;
  const amount = entry?.amount ?? 0;
  const [open, expand] = useState(false);
  const [value, setValue] = useState('');
  const [editing, setEditing] = useState(false);
  const rest = entry?.note === 'Rest';
  const done = completed(row);
  const habit = member?.kind !== 'jail';
  const today = date === shift.day;
  const future = date > shift.day;
  const canLog = !future && habit && !(filed && unit === 'Check');
  const binary = unit === 'Check';
  const label = tier(entry);
  const pace = today ? shift.pace : 'Regular';
  const aim = suggestedGoal(goal, pace);
  const next = nextStep(goal, amount, pace);
  const steps = item.steps ?? [];
  const checked = entry?.checked ?? (done ? steps.map((_, i) => i) : []);
  const timed = planner.focus?.id === item.id && planner.focus.day === date;
  const info = [
    !!steps.length && checked.length + ' of ' + steps.length + (steps.length === 1 ? ' step' : ' steps'),
    time || (item.block !== 'Anytime' && item.block),
    !habit && (filed ? 'Incident filed' : entry?.note ?? 'Check in'),
    habit && rest && 'Rest',
    habit && !binary && !rest && (future ? '' : amount + ' of ') + target + ' ' + unitName(goal, target),
    entry?.note === 'Small step' && 'Small step',
    !binary && label === 'Minimum' && 'Minimum met',
  ].filter(Boolean).join(' · ');
  const details = [
    !member && !weekly && !item.once && schedule(item),
    !rest && aim !== target && amount < aim && pace + ' goal ' + aim,
    !binary && label === 'Extra' && 'Stretch met',
    !binary && label === 'Done' && 'Target met',
    weekly > 0 && weekCount(shift.journal, id, date, preferences.sunday) + ' of ' + weekly + (weekly === 1 ? ' day this week' : ' days this week'),
    habit && filed && 'Practice filed',
    !member && item.reminder && 'Reminder ' + item.time,
  ].filter(Boolean).join(' · ');
  function toggle() {
    setEditing(false);
    expand(!open);
  }
  function record(n: number, asRest = false) {
    log(row, n, asRest, n && binary && steps.length ? steps.map((_, i) => i) : undefined);
    expand(false);
  }
  const valid = /^\d{1,5}$/.test(value);
  const check = binary && canLog && !rest && !steps.length;
  return (
    <View style={s.wrap}>
      <View style={s.line}>
        <Pressable
          accessibilityRole={check ? 'checkbox' : 'button'}
          accessibilityState={check ? { checked: done } : { expanded: open }}
          accessibilityLabel={[title, info].filter(Boolean).join(', ')}
          onPress={check ? () => record(done ? 0 : 1) : toggle}
          style={({ pressed }) => [s.content, pressed && s.pressed]}>
          {check || done ? (
            <View style={[s.check, done && s.filled]}>
              {done && <Icon name="check" size={17} color={surface} />}
            </View>
          ) : member && !appearance.portraits ? (
            <HabitIcon habit={member.habit} />
          ) : (
            <Icon name={rest ? 'pause' : steps.length ? 'missions' : binary ? 'calendar'
              : unit === 'Minutes' ? 'clock' : unit === 'Pages' ? 'pages' : 'target'}
              color={timed ? colors.gold : colors.blue} size={23} />
          )}
          {member && !appearance.portraits && (check || done) && <HabitIcon habit={member.habit} />}
          <View style={s.text}>
            <Text style={[s.title, done && binary && s.complete]}>{title}</Text>
            {!!info && <Text style={s.detail}>{info}</Text>}
          </View>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={'Options for ' + title}
          accessibilityState={{ expanded: open }} onPress={toggle} style={s.more}>
          <Icon name={open ? 'up' : 'down'} color={muted} size={20} />
        </Pressable>
      </View>
      {open && (
        <View style={s.details}>
          {steps.map((step, i) => (
            <ChecklistStep key={i} step={step} done={checked.includes(i)} disabled={future || rest}
              onPress={() => {
                const next = checked.includes(i) ? checked.filter(n => n !== i) : [...checked, i];
                log(row, Number(next.length === steps.length), false, next);
              }} />
          ))}
          {!!details && <Text style={s.detail}>{details}</Text>}
          {member && !connected && <Text style={s.detail}>This demo habit resets on reload.</Text>}
          {habit && filed && <Text style={s.detail}>Journal edits leave your filed practice unchanged.</Text>}
          {canLog && !binary && (
            <View style={s.buttons}>
              {!editing && !rest && next > 0 && (
                <SmallAction primary label={'Log ' + next + ' ' + unitName(goal, next)}
                  name={'Add ' + next + ' ' + unitName(goal, next) + ' to ' + title}
                  action={() => record(amount + next)} />
              )}
              {!editing && !member && unit === 'Minutes' && today && <FocusButton row={row} />}
              <SmallAction label={editing ? 'Cancel' : 'Edit total'} action={() => { setValue(String(amount)); setEditing(!editing); }} />
            </View>
          )}
          {canLog && !binary && editing && (
            <View style={s.buttons}>
              <TextInput value={value} onChangeText={setValue} selectTextOnFocus
                accessibilityLabel={'Total ' + unitName(goal) + ' for ' + title}
                keyboardType="number-pad" maxLength={5} style={s.input} />
              <Text style={s.detail}>{unitName(goal)}</Text>
              {valid && <SmallAction primary label="Save total" action={() => record(Number(value))} />}
              {!valid && <Text style={s.detail}>Enter a whole number.</Text>}
            </View>
          )}
          <View style={s.buttons}>
            {canLog && !item.once && !rest && !amount && !checked.length && (
              <SmallAction label="Rest day" action={() => record(0, true)} />
            )}
            {canLog && !!entry && <SmallAction label={rest ? 'Undo rest' : 'Clear entry'} action={() => record(0)} />}
            {!habit && today && !filed && member && (
              <>
                {(['Avoided', 'Close call'] as const).map(note => (
                  <SmallAction key={note} label={note} action={() => { shift.annotate(id, note); expand(false); }} />
                ))}
                {shift.canUndo(member) && <SmallAction label="Undo" action={() => { shift.undo(member); expand(false); }} />}
              </>
            )}
            {!member && !item.archived && date >= shift.day && (
              <SmallAction label="Edit item" action={() => edit(item)} />
            )}
          </View>
          {member && <SmallAction label={'Open ' + (appearance.names ? member.name : member.habit)} action={() => router.push({ pathname: '/character', params: { id: member.id } })} />}
        </View>
      )}
    </View>
  );
}

export function FocusButton({ row: { item, entry } }: { row: AgendaRow }) {
  const { shift, planner, running, openMission } = useSession();
  const amount = entry?.amount ?? 0;
  if (entry?.note === 'Rest' || item.archived || amount >= maxAmount) return null;
  const aim = suggestedGoal(item.goal, shift.pace);
  const minutes = Math.min(9999, maxAmount - amount, amount < aim ? aim - amount : aim);
  const existing = planner.focus ? focusMission(planner.focus) : running;
  if (existing && (!planner.focus || planner.focus.id !== item.id || planner.focus.day !== shift.day)) {
    if (planner.focus) return <Text style={s.detail}>Review or finish the open timer first.</Text>;
    return <SmallAction label="View running mission" action={() => openMission(existing.id)} />;
  }
  const label = existing ? 'View timer' : 'Start ' + minutes + ' min timer';
  return (
    <SmallAction label={label}
        name={existing ? 'View timer for ' + existing.title : 'Start focus for ' + item.title}
        action={() => {
          if (existing) return openMission(existing.id);
          const focus = startFocus(item.id, item.title, shift.day, minutes);
          planner.setFocus(focus);
          openMission(focusMission(focus).id);
        }} />
  );
}

const s = StyleSheet.create({
  wrap: { paddingHorizontal: 14, paddingVertical: 3 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  content: { flex: 1, flexDirection: 'row', alignItems: 'center', minHeight: 54, gap: 12, paddingVertical: 6 },
  text: { flex: 1, gap: 3 },
  check: { width: 23, height: 23, borderRadius: 12, borderColor: accent, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  filled: { backgroundColor: accent, borderColor: accent },
  title: { fontSize: 16, color: ink, fontFamily: typeface.bold },
  complete: { textDecorationLine: 'line-through', color: muted },
  detail: { fontFamily: typeface.body, fontSize: 13, color: muted, lineHeight: 19 },
  more: { alignItems: 'center', justifyContent: 'center', width: 44, minHeight: 44, marginRight: -7 },
  details: { borderTopWidth: 1, borderColor: line, paddingVertical: 12, gap: 10 },
  buttons: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', alignItems: 'center' },
  action: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: soft, borderRadius: 12, paddingHorizontal: 10 },
  actionText: { color: accent, fontSize: 14, fontFamily: typeface.bold },
  primary: { backgroundColor: accent },
  pressed: { opacity: 0.65 },
  input: { fontFamily: typeface.body, minHeight: 44, width: 78, fontSize: 16, paddingHorizontal: 8, color: ink, borderColor: line, borderRadius: 10, borderWidth: 1 },
});
