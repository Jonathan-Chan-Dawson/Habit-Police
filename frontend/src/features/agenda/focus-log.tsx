import { useState } from 'react';
import { TextInput, View } from '@/components/themed';
import { Button, Label, center, row } from '@/components/ui';
import { colors } from '@/constants/precinct';
import { clock } from '@/services/timer';
import { useSession } from '../session';
import { Action, fieldStyle } from '../missions/mission-editor';
import { focusCredit, type Focus } from './focus';
import { goalFor, maxAmount, unitName } from './model';
import { routineOn } from './routines';

// Focus writes to the original day's journal, never to a mission outcome.
export function FocusLog({ focus }: { focus: Focus }) {
  const { planner, shift, roster, setPanel, cue, confirmChange } = useSession();
  const { id, day } = focus;
  const entry = shift.journal.entries[day]?.[id];
  const logged = entry?.amount ?? 0;
  const { elapsedMs, changed, minutes } = focusCredit(focus, logged);
  const [editing, setEditing] = useState(false);
  const [extra, setExtra] = useState('');
  const value = changed ? extra : focus.reviewMinutes ?? (minutes ? String(minutes) : '');
  const edit = editing || changed || !minutes || focus.reviewMinutes !== undefined;
  const date = new Date(day + 'T12:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const item = Object.hasOwn(planner.routines, id) ? routineOn(planner.routines, id, day) : undefined;
  const member = roster.find(m => m.id === id && m.kind === 'academy');
  const goal = entry?.goal ?? item?.goal ?? goalFor(shift.journal, id, day);
  const close = () => {
    planner.setFocus(undefined);
    setPanel(undefined);
  };
  if (focus.checkOff) {
    const canCheck = day <= shift.day && member && !member.archived && goal.unit === 'Check' &&
      !logged && entry?.note !== 'Rest' && member.lastSeen !== day && !(day === shift.day && shift.status(member) === 'Practiced');
    // A reading timer measures attention. The reader supplies the actual pages.
    const reading = day <= shift.day && member && !member.archived && goal.unit === 'Pages' && entry?.note !== 'Rest';
    const pages = logged + Number(extra);
    return (
      <View style={{ gap: 8 }}>
        <Label color={colors.muted} style={{ textAlign: 'center' }}>
          {clock(Math.floor(elapsedMs / 1000))} focused · {date}
        </Label>
        {reading && <>
          <Label color={changed ? colors.gold : colors.muted} size={14}>
            {logged} {unitName(goal, logged)} already saved. Only add pages you haven’t logged yet.
          </Label>
          <View style={row}>
            <Label weight="bold" style={{ flex: 1 }}>Pages to add</Label>
            <TextInput accessibilityLabel="Pages to add" keyboardType="number-pad" placeholder="0"
              maxLength={5} value={extra} placeholderTextColor={colors.muted}
              onChangeText={value => setExtra(value.replace(/\D/g, ''))}
              style={[fieldStyle, { width: 90, textAlign: 'center' }]} />
          </View>
          <Action title={pages > maxAmount ? 'Reduce the number of pages' : 'Save total · ' + pages + ' ' + unitName(goal, pages)}
            icon="check" primary disabled={!Number(extra) || pages > maxAmount}
            onPress={() => {
              if (planner.focus !== focus || !Number(extra) || pages > maxAmount) return;
              shift.logAmount(member, day, pages);
              close();
              confirmChange(member.habit + ' · ' + pages + ' ' + unitName(goal, pages) + ' on ' + date);
            }} />
        </>}
        {canCheck && <Action title="Mark done" icon="check" primary onPress={() => {
          shift.logAmount(member, day, 1);
          close();
          confirmChange(member.habit + ' · Done');
        }} />}
        <Action title={canCheck ? 'End without checking off' : 'End session'} onPress={close} />
      </View>
    );
  }
  const total = logged + Number(value);
  const problem = day > shift.day ? 'The session starts in the future. Check your device date.'
    : (!item && !member) || goal.unit !== 'Minutes' ? 'The original minutes goal is unavailable.'
    : total > maxAmount ? 'Reduce the minutes to stay within the daily limit.'
    : undefined;

  function save() {
    if (problem || !Number(value) || planner.focus !== focus) return;
    if (item) planner.log(item, day, total);
    else if (member) shift.logAmount(member, day, total);
    else return;
    close();
    confirmChange(focus.title + ' · ' + Number(value) + ' min added to ' + date);
    if (item) cue('worked');
  }

  return (
    <View style={{ gap: 10 }}>
      <Label color={colors.muted} style={{ textAlign: 'center' }}>
        Tracked {clock(Math.floor(elapsedMs / 1000))} on {date}
      </Label>
      {changed && (
        <Label color={colors.gold} accessibilityRole="alert">
          Your log changed. {logged} min already saved. Only add time you haven’t counted yet.
        </Label>
      )}
      {(edit || total > maxAmount) && (
        <View style={row}>
          <Label weight="bold" style={{ flex: 1 }}>Minutes to add</Label>
          <TextInput
            accessibilityLabel={'Minutes to add on ' + date}
            keyboardType="number-pad"
            value={value}
            maxLength={4}
            selectTextOnFocus
            placeholder="0"
            placeholderTextColor={colors.muted}
            style={[fieldStyle, { width: 84, textAlign: 'center' }]}
            onChangeText={text => {
              const clean = text.replace(/\D/g, '');
              if (changed) setExtra(clean);
              else planner.setFocus({ ...focus, reviewMinutes: clean });
            }}
          />
        </View>
      )}
      {problem ? <Label color={colors.gold} accessibilityRole="alert">{problem}</Label> : (
        !!Number(value) && (logged > 0 || entry?.note === 'Rest') && (
          <Label color={colors.muted} size={14}>
            {entry?.note === 'Rest' ? 'Replaces the skip on ' + date + ' with ' : date + ' total after saving · '}{total} min
          </Label>
        )
      )}
      {!changed && elapsedMs < 60000 && !Number(value) && (
        <Label color={colors.muted} size={14}>Under a minute. Enter whole minutes or discard this session.</Label>
      )}
      {changed && !Number(value) ? (
        <Action title="Keep current log" primary icon="check"
          onPress={close} />
      ) : (
        <Action title={Number(value) ? 'Save ' + Number(value) + ' min' + (day === shift.day ? '' : ' to ' + date) : 'Save time'}
          icon="check" primary disabled={!!problem || !Number(value)} onPress={save} />
      )}
      {!edit && total <= maxAmount && (
        <Button onPress={() => setEditing(true)} style={center}>
          <Label weight="bold" color={colors.blue}>Edit minutes</Label>
        </Button>
      )}
    </View>
  );
}
