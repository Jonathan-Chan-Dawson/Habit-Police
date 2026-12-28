import { typeface } from '@/constants/precinct';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSession } from '../session';
import { type AgendaRow, completed, schedule } from './schedule';
import { type Routine } from './routines';
import { maxAmount, nextStep, suggestedGoal, tier, unitName, weekCount } from './model';
import { accent, ink, line, muted, soft, surface } from './theme';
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

export function RoutineRow({ row, date, edit, log }: {
  row: AgendaRow;
  date: string;
  edit: (item: Routine) => void;
  log: (row: AgendaRow, amount: number, rest?: boolean, checked?: number[]) => void;
}) {
  const { item, entry, member, filed } = row;
  const { shift, appearance, preferences, connected } = useSession();
  const { id, goal, title } = item;
  const { unit, target, weekly } = goal;
  const amount = entry?.amount ?? 0;
  const [open, expand] = useState(false);
  const [value, setValue] = useState('');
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
  const info = [
    !!steps.length && checked.length + '/' + steps.length + ' steps',
    item.time && (item.reminder ? 'Reminder ' + item.time : item.time),
    item.once && 'One time',
    !habit && (filed ? 'Incident filed' : entry?.note ?? 'Check in'),
    habit && rest && 'Rest',
    habit && !binary && !rest && (future ? '' : amount + ' / ') + target + ' ' + unitName(goal, target),
    !rest && aim !== target && amount < aim && pace + ' goal ' + aim,
    entry?.note === 'Small step' && 'Small step',
    !binary && label === 'Minimum' && 'Minimum met',
    !binary && label === 'Extra' && 'Stretch met',
    !binary && label === 'Done' && 'Target met',
    weekly > 0 && weekCount(shift.journal, id, date, preferences.sunday) + ' of ' + weekly + (weekly === 1 ? ' day this week' : ' days this week'),
    habit && filed && 'Practice filed',
    member && !connected && 'Demo',
  ].filter(Boolean).join(' · ');
  function toggle() {
    setValue(String(amount));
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
          {binary && habit && !future && !rest ? (
            <View style={[s.check, done && s.filled]}>
              {done && <Text style={s.tick}>✓</Text>}
            </View>
          ) : null}
          <View style={s.text}>
            <Text style={[s.title, done && binary && s.complete]}>{title}</Text>
            {!!info && <Text style={s.detail}>{info}</Text>}
            {!binary && !rest && !future && (
              <View style={s.track}>
                <View style={[s.progress, { width: (Math.min(1, amount / target) * 100) + '%' as `${number}%` }]} />
              </View>
            )}
          </View>
        </Pressable>
        {canLog && !binary && !rest && next > 0 && (
          <SmallAction label={'+' + next} name={'Add ' + next + ' ' + unitName(goal, next) + ' to ' + title}
            action={() => record(amount + next)} />
        )}
        <Pressable accessibilityRole="button" accessibilityLabel={'Options for ' + title}
          accessibilityState={{ expanded: open }} onPress={toggle} style={s.more}>
          <Text style={s.moreText}>{open ? '−' : '•••'}</Text>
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
          {!member && <Text style={s.detail}>{schedule(item)} · {item.block}</Text>}
          {member && !connected && <Text style={s.detail}>This demo habit resets on reload.</Text>}
          {habit && filed && <Text style={s.detail}>Journal edits leave your filed practice unchanged.</Text>}
          {canLog && !binary && (
            <View style={s.buttons}>
              <TextInput value={value} onChangeText={setValue} selectTextOnFocus
                accessibilityLabel={'Total ' + unitName(goal) + ' for ' + title}
                keyboardType="number-pad" maxLength={5} style={s.input} />
              <Text style={s.detail}>{unitName(goal)}</Text>
              {valid && <SmallAction primary label="Set total" action={() => record(Number(value))} />}
              {!valid && <Text style={s.detail}>Enter a whole number.</Text>}
            </View>
          )}
          <View style={s.buttons}>
            {canLog && !item.once && !rest && !amount && (
              <SmallAction label="Rest" action={() => record(0, true)} />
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
              <SmallAction label={item.once ? 'Edit task' : 'Edit routine'} action={() => edit(item)} />
            )}
          </View>
          {member && <SmallAction label={'Open ' + (appearance.names ? member.name : member.habit)} action={() => router.push({ pathname: '/character', params: { id: member.id } })} />}
        </View>
      )}
      {!member && today && unit === 'Minutes' && <FocusButton row={row} />}
    </View>
  );
}

export function FocusButton({ row: { item, entry } }: { row: AgendaRow }) {
  const { shift, planner, running, openMission } = useSession();
  const amount = entry?.amount ?? 0;
  if (entry?.note === 'Rest' || item.archived || amount >= maxAmount) return null;
  const aim = suggestedGoal(item.goal, shift.pace);
  const minutes = Math.min(9999, maxAmount - amount, amount < aim ? aim - amount : aim);
  const existing = running ?? (planner.focus && focusMission(planner.focus));
  return (
    <View style={s.focus}>
      <SmallAction label={existing ? 'View timer' : 'Focus · ' + minutes + ' min'}
        name={existing ? 'View timer for ' + existing.title : 'Start focus for ' + item.title}
        action={() => {
          if (existing) return openMission(existing.id);
          const focus = startFocus(item.id, item.title, shift.day, minutes);
          planner.setFocus(focus);
          openMission(focusMission(focus).id);
        }} />
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { paddingHorizontal: 14, paddingVertical: 5 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  content: { flex: 1, flexDirection: 'row', alignItems: 'center', minHeight: 54, gap: 12, paddingVertical: 7 },
  text: { flex: 1, gap: 3 },
  check: { width: 23, height: 23, borderRadius: 7, borderColor: '#81958f', borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  filled: { backgroundColor: accent, borderColor: accent },
  tick: { color: surface, fontSize: 15, fontFamily: typeface.heavy, lineHeight: 18 },
  title: { fontSize: 16, color: ink, fontFamily: typeface.bold },
  complete: { textDecorationLine: 'line-through', color: muted },
  detail: { fontFamily: typeface.body, fontSize: 13, color: muted, lineHeight: 19 },
  track: { height: 4, backgroundColor: line, borderRadius: 4, marginTop: 4 },
  progress: { height: 4, backgroundColor: accent, borderRadius: 4 },
  more: { alignItems: 'center', justifyContent: 'center', width: 44, minHeight: 44, marginRight: -7 },
  moreText: { color: muted, fontSize: 15, letterSpacing: 1, fontFamily: typeface.bold },
  details: { borderTopWidth: 1, borderColor: line, paddingVertical: 12, gap: 10 },
  buttons: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', alignItems: 'center' },
  action: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: soft, borderRadius: 12, paddingHorizontal: 13 },
  actionText: { color: accent, fontSize: 14, fontFamily: typeface.bold },
  primary: { backgroundColor: accent },
  pressed: { opacity: 0.65 },
  input: { fontFamily: typeface.body, minHeight: 44, minWidth: 72, fontSize: 16, paddingHorizontal: 8, color: ink, borderColor: line, borderRadius: 10, borderWidth: 1 },
  focus: { alignSelf: 'flex-start', marginBottom: 6 },
});
