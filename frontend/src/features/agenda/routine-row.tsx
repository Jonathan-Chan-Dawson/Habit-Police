import { Icon } from '@/components/art/symbols';
import { colors, typeface } from '@/constants/precinct';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { addCustomMember } from '../characters/custom-members';
import { StyleSheet, useWindowDimensions } from 'react-native';
import { Pressable, Text, View } from '@/components/themed';
import { useSession } from '../session';
import { type AgendaRow, checklistTime, completed, schedule } from './schedule';
import { type Routine } from './routines';
import { nextStep, suggestedGoal, tier, unitName, weekCount } from './model';
import { ink, line, muted } from './theme';
import { CasePortrait, departmentName } from '../characters/identity';
import { ChecklistStep } from '../missions/checklist-step';
import { FocusButton } from './focus-button';
import { ActionDialog } from '@/components/ui';
import { AmountInput, Correction, skipDetail } from './measure';
import { SmallAction } from './small-action';
import { ChecklistMark, checklistLead, checklistLine } from './completion';

export function RoutineRow({ row, time, date, edit, log, open, onOpenChange: expand }: {
  row: AgendaRow;
  open: boolean;
  onOpenChange: (show: boolean) => void;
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
  const [value, setValue] = useState('');
  const [editing, setEditing] = useState(false);
  const [correction, confirm] = useState<{ entry: typeof entry; amount: number; rest: boolean; checked?: number[] }>();
  const rest = entry?.note === 'Rest';
  const done = completed(row);
  const habit = member?.kind !== 'jail';
  const { width, fontScale } = useWindowDimensions();
  const narrow = width / fontScale < 360;
  const size = narrow ? 28 : 32;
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
  const when = checklistTime(time || (item.block !== 'Anytime' ? item.block : ''), item.once || (member && date < shift.day) ? undefined : item.days, weekly);
  const info = [
    member && when === 'Daily' ? '' : when,
    !!steps.length && checked.length + ' of ' + steps.length + (steps.length === 1 ? ' step' : ' steps'),
    !habit && !future && (filed ? 'Incident filed' : entry?.note === 'Close call' ? 'Resisted' : entry?.note ?? 'Check in'),
    habit && rest && 'Skipped',
    habit && !binary && !rest && (future ? '' : amount + ' of ') + target + ' ' + unitName(goal, target),
    entry?.note === 'Small step' && 'Small step',
    !binary && label === 'Minimum' && 'Minimum met',
  ].filter(Boolean).join(' · ');
  const details = [
    !rest && aim !== target && amount < aim && pace + ' goal ' + aim,
    !binary && label === 'Extra' && 'Stretch met',
    !binary && label === 'Done' && 'Target met',
    weekly > 0 && weekCount(shift.journal, id, date, preferences.sunday) + ' of ' + weekly + (weekly === 1 ? ' day this week' : ' days this week'),
    habit && filed && 'Practice filed',
    !member && item.reminder && 'Reminder ' + item.time,
  ].filter(Boolean).join(' · ');
  function toggle() {
    confirm(undefined);
    setEditing(false);
    expand(!open);
  }
  function record(n: number, asRest = false, checks = n && binary && steps.length ? steps.map((_, i) => i) : undefined) {
    if (asRest || (done && n < (goal.minimum || target)) || (!binary && n < amount)) {
      confirm({ entry, amount: n, rest: asRest, checked: checks });
      return;
    }
    setEditing(false);
    log(row, n, asRest, checks);
    expand(false);
  }
  const valid = /^\d{1,5}$/.test(value);
  const check = canLog && !rest && !steps.length;
  return (
    <View>
      <View style={checklistLine(narrow)}>
        <Pressable
          accessibilityRole={check ? 'checkbox' : 'button'}
          accessibilityState={check ? { checked: done } : { expanded: open }}
          accessibilityLabel={[title, member && departmentName(member.kind, appearance.minimal), !member && !item.once ? 'Repeats, ' + info : info].filter(Boolean).join(', ')}
          onPress={check ? () => record(done ? 0 : target) : toggle}
          style={({ pressed }) => [s.content, pressed && s.pressed]}>
          <View style={checklistLead}>
            {check || done ? <ChecklistMark done={done} fraction={amount / target} />
              : <Icon name={rest ? 'pause' : future ? 'clock' : steps.length ? 'missions' : 'history'} size={20} color={muted} />}
          </View>
          <View style={[s.icon, { width: size, height: size }]}>
            {member ? <CasePortrait member={member} size={size} />
              : <Icon name={item.once ? 'calendar' : 'repeat'} color={timed ? colors.gold : muted} size={19} />}
          </View>
          <View style={s.text}>
            <Text style={[s.title, narrow && { fontSize: 14 }, done && s.complete]}>{title}</Text>
            {!!info && <Text style={s.detail}>{info}</Text>}
          </View>
        </Pressable>
        {check && !done && !binary && target > amount && (
          unit === 'Minutes' && today && !member
            ? <FocusButton row={row} compact />
            : <SmallAction label={'+' + (target - amount)} name={'Finish ' + title + ' · Add ' + (target - amount)}
                action={() => record(target)} />
        )}
        <Pressable accessibilityRole="button" accessibilityLabel={'Options for ' + title}
          accessibilityState={{ expanded: open }} onPress={toggle} style={s.more}>
          <Icon name={open ? 'up' : 'down'} color={muted} size={20} />
        </Pressable>
      </View>
      {correction && correction.entry === entry && (
        <Correction title={correction.rest ? 'Skip ' + title + (today ? ' today?' : ' on ' + date + '?')
          : binary ? 'Mark ' + title + ' incomplete?' : 'Change ' + title + ' to ' + correction.amount + ' ' + unitName(goal, correction.amount) + '?'}
          message={correction.rest ? skipDetail : done && correction.amount < (goal.minimum || target)
            ? 'This removes the win for this day.' : 'Current total · ' + amount + ' ' + unitName(goal, amount)}
          action={correction.rest ? (today ? 'Skip today' : 'Skip this day') : binary ? 'Mark incomplete' : 'Change total'}
          cancel={() => confirm(undefined)} confirm={() => {
            log(row, correction.amount, correction.rest, correction.checked);
            confirm(undefined);
            setEditing(false);
            expand(false);
          }} />
      )}
      {open && (
        <View style={s.details}>
          {steps.map((step, i) => (
            <ChecklistStep key={i} step={step} done={checked.includes(i)} disabled={future || rest}
              onPress={() => {
                const next = checked.includes(i) ? checked.filter(n => n !== i) : [...checked, i];
                if (done) record(0, false, next);
                else log(row, Number(next.length === steps.length), false, next);
              }} />
          ))}
          {!!details && <Text style={s.detail}>{details}</Text>}
          {member && !connected && <Text style={s.detail}>This demo habit resets on reload.</Text>}
          {habit && filed && <Text style={s.detail}>Journal edits leave your filed practice unchanged.</Text>}
          {canLog && !binary && (
            <View style={s.buttons}>
              {!rest && next > 0 && (
                <SmallAction primary label={'Log ' + next + ' ' + unitName(goal, next)}
                  name={'Add ' + next + ' ' + unitName(goal, next) + ' to ' + title}
                  action={() => record(amount + next)} />
              )}
              {!member && unit === 'Minutes' && today && <FocusButton row={row} />}
              <SmallAction label="Edit total" action={() => { setValue(String(amount)); setEditing(true); }} />
            </View>
          )}
          {canLog && !binary && editing && !correction && (
            <ActionDialog title={title} onCancel={() => setEditing(false)}>
              <Text style={s.detail}>Total {unitName(goal)} for {today ? 'today' : date}</Text>
              <AmountInput value={value} change={setValue} label={'Total ' + unitName(goal) + ' for ' + title} />
              <View style={s.buttons}>
                <SmallAction label="Cancel" action={() => setEditing(false)} />
                {valid && <SmallAction primary label="Save total" action={() => record(Number(value))} />}
              </View>
            </ActionDialog>
          )}
          <View style={s.buttons}>
            {canLog && !item.once && !rest && !amount && !checked.length && (
              <SmallAction label={today ? 'Skip today' : 'Skip this day'} action={() => record(0, true)} />
            )}
            {canLog && !!entry && <SmallAction label={rest ? 'Undo skip' : 'Clear entry'} action={() => record(0)} />}
            {!habit && today && !filed && member && (
              <>
                {(['Avoided', 'Close call'] as const).map(note => (
                  <SmallAction key={note} label={note === 'Close call' ? 'Resisted' : note} action={() => { shift.annotate(id, note); expand(false); }} />
                ))}
                {shift.canUndo(member) && <SmallAction label="Undo" action={() => { shift.undo(member); expand(false); }} />}
              </>
            )}
            {!member && !item.archived && date >= shift.day && (
              <SmallAction label="Edit item" action={() => edit(item)} />
            )}
          </View>
          {!member && today && !entry && !item.archived && !steps.length && !timed && item.title.length <= 40 &&
            <TrackTask item={item} />}
          {member && <SmallAction label={'Open ' + member.habit} action={() => router.push({ pathname: '/character', params: { id: member.id } })} />}
        </View>
      )}
    </View>
  );
}

// Offer a clean transition only before today's first entry. Earlier dates keep the
// task ID and the old goal. No historical action is replayed for game credit.
function TrackTask({ item }: { item: Routine }) {
  const { appearance, roster, pins, shift, connected, planner, createCharacter, busy, confirmChange, prefer, preferences } = useSession();
  const [review, show] = useState(false);
  const [failed, fail] = useState(false);
  const saving = useRef(false);
  const academy = departmentName('academy', appearance.minimal);
  const match = roster.find(m => m.kind === 'academy' && m.habit.trim().toLowerCase() === item.title.trim().toLowerCase());
  if (!review) return <SmallAction label="Track as habit" action={() => show(true)} />;
  const problem = match?.archived ? 'Restore the existing habit in ' + academy + ' first.'
    : match && (pins.includes(match.id) || shift.entry(match.id) || shift.status(match))
      ? 'Already tracked in ' + academy + '. Keep this separate or archive this task.'
    : item.time && !item.reminder ? 'This task has a time without a reminder. Remove the time or enable the reminder before switching.'
    : '';
  async function track() {
    if (problem || saving.current || busy) return;
    saving.current = true;
    try {
      const identity = { habit: item.title, name: '' };
      const id = match?.id ?? (connected
        ? await createCharacter({ ...identity, kind: 'recruit', portrait_key: 'focus' }, item.days, item.goal, shift.day)
        : addCustomMember({ ...identity, kind: 'academy', portrait: 'focus' }).id);
      if (!id) { fail(true); return; }
      if (match || !connected) shift.watchDaily(id, item.days, item.goal, shift.day);
      planner.reminders.setTime('habit:' + id, item.reminder && item.time ? item.time : undefined);
      const labels = preferences.groupLabels ?? {};
      const prior = labels['row:' + item.id];
      const time = item.block === 'Morning' ? 'Before noon' : item.block === 'Evening' ? 'Tonight' : item.block;
      if (connected && (prior || time !== 'Anytime')) {
        prefer({ groupLabels: { ...labels, ['row:' + id]: { time, ...prior } } });
      }
      planner.retireTask(item);
      confirmChange(item.title + ' · Now in ' + academy);
    } finally {
      saving.current = false;
    }
  }
  return (
    <View style={{ gap: 8 }}>
      <Text style={s.title}>{match ? 'Use the existing habit?' : 'Start tracking in ' + academy + '?'}</Text>
      <Text style={s.detail}>{problem || [
        item.once ? 'Every day' : schedule(item),
        item.goal.unit !== 'Check' && item.goal.target + ' ' + unitName(item.goal, item.goal.target),
        item.reminder && item.time,
      ].filter(Boolean).join(' · ')}</Text>
      {!problem && <Text style={s.detail}>{connected
        ? 'Replaces this task from today. Earlier entries stay on their original dates.'
        : 'For this demo session only. Reload to return to the original task.'}</Text>}
      {failed && <Text style={s.detail}>Couldn’t confirm the habit. Your task is still here.</Text>}
      <View style={s.buttons}>
        <SmallAction label="Cancel" action={() => show(false)} />
        {!problem && !busy && <SmallAction label={match ? 'Use habit' : 'Create habit'} action={track} primary />}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  content: { flex: 1, flexDirection: 'row', alignItems: 'center', minHeight: 52, gap: 4 },
  text: { flex: 1, gap: 3 },
  icon: { marginRight: 4, alignItems: 'center', justifyContent: 'center', backgroundColor: muted + '14', borderRadius: 10, overflow: 'hidden' },
  title: { fontSize: 16, color: ink, fontFamily: typeface.bold },
  complete: { textDecorationLine: 'line-through', color: muted },
  detail: { fontFamily: typeface.body, fontSize: 13, color: muted, lineHeight: 19 },
  more: { alignItems: 'center', justifyContent: 'center', width: 44, minHeight: 44 },
  details: { borderTopWidth: 1, borderColor: line, marginHorizontal: 14, paddingVertical: 12, gap: 10 },
  buttons: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', alignItems: 'center' },
  pressed: { opacity: 0.65 },
});
