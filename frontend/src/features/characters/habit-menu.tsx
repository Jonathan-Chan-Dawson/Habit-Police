import { router } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Icon } from '@/components/art/symbols';
import { Button, Label, center, row } from '@/components/ui';
import { colors } from '@/constants/precinct';
import type { Member, Suspect } from '@/services/precinct';
import { useSession } from '../session';
import { trainedOn } from '../academy/demo-progress';
import { AmountSheet } from '../agenda/measure';
import { achieved, nextStep, unitName } from '../agenda/model';
import { ReminderButton } from '../agenda/reminder-button';
import { FocusButton } from '../agenda/routine-row';
import { DayPicker } from './add-habit';
import { CasePortrait } from './identity';

const choices = [
  { value: 'Avoided', label: 'Avoided', detail: 'I stayed clear of it.', color: '#83e6c8' },
  { value: 'Close call', label: 'Close call', detail: 'I almost did it, but stopped.', color: '#ffcf82' },
  { value: 'It happened', label: 'Did the habit', detail: 'Logs a sighting for today.', color: '#ffa99f' },
] as const;

export function checkInChoice(status?: string) {
  return choices.find(choice => choice.value === status);
}

function CheckIn({ member, afterSave }: { member: Suspect; afterSave?: () => void }) {
  const { shift, connected, changeCase, logPractice, busy, cue } = useSession();
  const [confirm, ask] = useState(false);
  const status = shift.status(member);
  const locked = status === 'It happened' && !shift.canUndo(member);
  const reopens = member.stage === 'Closed' || member.stage === 'Contained';

  async function report() {
    ask(false);
    if (connected) {
      if (await logPractice(member.id, true)) afterSave?.();
    } else {
      shift.annotate(member.id, 'It happened', changeCase(member));
      cue('tick');
    }
  }
  function choose(value: typeof choices[number]['value']) {
    if (locked || busy) return;
    if (value === status) shift.undo(member, null);
    else if (value === 'It happened') {
      if (connected || reopens) ask(true);
      else void report();
    } else if (status === 'It happened') shift.undo(member, value);
    else {
      shift.annotate(member.id, value);
      cue(value === 'Avoided' ? 'worked' : 'tick');
    }
  }

  if (confirm && !locked) return (
    <View style={{ gap: 10 }}>
      <Label weight="heavy">Log that you did this habit today?</Label>
      <Label color={colors.muted} size={14}>{connected
        ? 'This files a permanent report. It can reset mission credits or reopen the case.'
        : 'This reopens the case. You can clear the check-in until you start a recovery mission.'}</Label>
      <View style={row}>
        <Button style={s.action} onPress={() => ask(false)}><Label weight="bold">Cancel</Label></Button>
        <Button style={[s.action, { backgroundColor: '#ffb4a6' }]} disabled={!!busy} onPress={report}>
          <Label weight="heavy" color={colors.ink}>Log it</Label>
        </Button>
      </View>
    </View>
  );

  return (
    <>
      <View style={s.list}>
        {choices.map(({ value, label, detail, color }, index) => {
          const selected = value === status;
          return (
            <Button key={value} accessibilityLabel={label} accessibilityState={{ selected }}
              accessibilityHint={selected && !locked ? 'Tap again to clear today’s check-in' : detail}
              disabled={locked || !!busy} onPress={() => choose(value)}
              style={[s.item, !!index && s.divider, selected && { backgroundColor: color + '1e' }]}>
              <View style={s.copy}>
                <Label weight="heavy" color={selected ? color : colors.paper}>{label}</Label>
                <Label size={13} color={colors.muted}>{detail}</Label>
              </View>
              <View style={[center, s.mark, selected && { backgroundColor: color, borderColor: color }]}>
                {selected && <Icon name="check" size={16} color={colors.ink} />}
              </View>
            </Button>
          );
        })}
      </View>
      {!!status && <Label accessibilityLiveRegion="polite" color={colors.muted} size={13} style={{ textAlign: 'center' }}>
        {locked ? connected ? 'Report filed. This check-in is permanent.' : 'Linked to a recovery mission. This check-in is locked.'
          : 'Tap the selected answer again to clear it.'}
      </Label>}
    </>
  );
}

function CalendarActions({ member, calendar, close }: { member: Member; calendar: boolean; close: () => void }) {
  const { pins, setPins, shift, cue, planner: { reminders } } = useSession();
  const [section, show] = useState<'tip' | 'days'>();
  const { id } = member;
  const pinned = pins.includes(id);
  const weekly = shift.goal(id).weekly;
  const tip = section === 'tip';
  const days = section === 'days';
  function schedule() {
    if (!pinned) {
      shift.watchDaily(id, shift.weekdays[id] ?? []);
      cue('watch');
      show('days');
    } else show(days ? undefined : 'days');
  }
  return (
    <>
      <View style={[row, { gap: 8 }]}>
        {member.kind === 'jail' && (
          <Button style={s.action} accessibilityState={{ expanded: tip }} onPress={() => show(tip ? undefined : 'tip')}>
            <Icon name="idea" color={colors.gold} size={18} />
            <Label weight="bold" color={colors.blue} size={14}>{tip ? 'Hide tip' : 'Show tip'}</Label>
          </Button>
        )}
        <Button style={[s.action, { flex: 1.38 }]} accessibilityState={{ expanded: days }} onPress={schedule}>
          <Icon name="calendar" color={colors.blue} size={17} />
          <Label weight="bold" color={colors.blue} size={14} style={s.wrap}>
            {pinned ? 'Schedule' : 'Add to calendar'}
          </Label>
        </Button>
      </View>
      {tip && <Label size={15} style={s.note}>{member.tip || 'What could you put out of reach for a minute?'}</Label>}
      {pinned && days && (
        <View style={s.list}>
          <View style={{ padding: 10 }}>
            {weekly ? <Label size={14}>Flexible schedule · {weekly} days per week</Label> :
              <DayPicker days={shift.weekdays[id] ?? []} select={value => shift.setWeekdays(old => ({ ...old, [id]: value }))} />}
            <View style={row}>
              <Label style={{ flex: 1 }} color={colors.muted} size={14}>Reminder</Label>
              <Label size={14}>{reminders.times['habit:' + id] ?? 'Off'}</Label>
              <ReminderButton member={member} />
            </View>
          </View>
          <Button style={[center, s.divider]} onPress={() => {
            setPins(old => old.filter(pin => pin !== id));
            show(undefined);
            cue('tick');
          }}>
            <Label size={14} weight="bold" color={colors.blue}>Remove from calendar</Label>
          </Button>
        </View>
      )}
      {calendar && <Button style={center} onPress={() => {
        close();
        router.push({ pathname: '/character', params: { id } });
      }}><Label size={14} weight="bold" color={colors.blue}>Habit details</Label></Button>}
    </>
  );
}

export function HabitMenu({ id, calendar, afterSave }: { id: string; calendar: boolean; afterSave?: () => void }) {
  const { roster, shift, setHabitMenu, caseFailure, busy, motion, connected, cue, logPractice, appearance } = useSession();
  const [editing, edit] = useState(false);
  const [confirm, ask] = useState(false);
  const member = roster.find(m => m.id === id);
  const close = () => setHabitMenu(undefined);
  if (!member || member.archived) return null;
  const status = shift.status(member);
  const goal = shift.goal(id);
  const entry = shift.entry(id);
  const amount = entry?.amount ?? 0;
  const measured = goal.unit !== 'Check';
  const step = measured && entry?.note !== 'Rest' ? nextStep(goal, amount, shift.pace) : 0;
  const filed = status === 'Practiced' || status === 'Credit earned';
  const today = calendar && shift.dailyRows.find(r => r.item.id === id);
  const canUndo = shift.canUndo(member);
  const saving = busy === id;
  const jail = member.kind === 'jail';
  const small = status === 'Small step';
  const credited = !jail && (member.source === 'server' ? member.lastPractice === shift.day : trainedOn(id, shift.today));
  return (
    <Modal transparent animationType={motion ? 'fade' : 'none'} onRequestClose={close}>
      <View style={s.shade}>
        <Pressable style={StyleSheet.absoluteFill} accessible={false} focusable={false} onPress={close} />
        <ScrollView accessibilityViewIsModal style={s.sheet} contentContainerStyle={{ padding: 16, gap: 12 }}
          keyboardShouldPersistTaps="handled">
          <View style={row}>
            <CasePortrait member={member} size={40} />
            <View style={s.copy}>
              <Label color={colors.muted} size={13} weight="bold">{jail ? 'Today’s check-in' : 'Habit options'}</Label>
              <Label accessibilityRole="header" weight="heavy" size={19}>{member.habit}</Label>
            </View>
            <Button accessibilityLabel="Close habit menu" style={[center, { width: 44 }]} onPress={close}>
              <Icon name="close" size={21} color={colors.muted} />
            </Button>
          </View>
          {jail ? <CheckIn member={member} afterSave={afterSave} /> : (
            <View style={s.list}>
              {!!step && (
                <Button style={s.item} onPress={() => shift.logAmount(member, shift.day, amount + step)}>
                  <Icon name="plus" color={colors.gold} size={19} />
                  <View style={s.copy}>
                    <Label weight="bold">Log {step} {unitName(goal, step)}</Label>
                    <Label color={colors.muted} size={13}>{amount} of {goal.target} {unitName(goal, goal.target)}</Label>
                  </View>
                </Button>
              )}
              {today && goal.unit === 'Minutes' && <View style={{ paddingHorizontal: 10, paddingBottom: 6 }}>
                <FocusButton row={today} />
              </View>}
              {!measured && !filed && !small && (
                <Button style={s.item} disabled={!!busy} onPress={() => {
                  shift.annotate(id, 'Small step');
                  cue('tick');
                }}>
                  <Icon name="target" color="#89edd0" size={20} />
                  <View style={s.copy}>
                    <Label weight="bold">Log a small step</Label>
                    <Label color={colors.muted} size={13}>Save progress without checking it off.</Label>
                  </View>
                </Button>
              )}
              {measured && connected && achieved(entry) && !filed && (
                <Button style={s.item} disabled={!!busy} onPress={async () => {
                  if (!confirm) return ask(true);
                  ask(false);
                  if (await logPractice(id)) afterSave?.();
                }}>
                  <Label style={s.wrap}>{confirm ? 'Confirm permanent practice report' : 'File practice'}</Label>
                </Button>
              )}
              {canUndo && <Button style={s.item} disabled={!!busy} onPress={() => shift.undo(member)}>
                <Icon name="undo" color={colors.blue} size={19} />
                <View style={s.copy}>
                  <Label weight="bold">{small ? 'Clear small step' : 'Undo today’s practice'}</Label>
                  {filed && <Label size={13} color={colors.muted}>
                    {credited ? 'Your training credit stays.' : appearance.showXP ? 'Restores your previous XP and streak.' : 'Restores your previous streak.'}
                  </Label>}
                </View>
              </Button>}
              {filed && !canUndo && <Label color={colors.muted} size={14} style={s.note}>Today’s practice is on your record.</Label>}
              <Button style={[s.item, s.divider]} onPress={() => edit(true)}>
                <Icon name="settings" size={19} color={colors.blue} />
                <Label weight="bold" style={{ flex: 1 }}>{measured ? 'Edit amount, goal or rest day' : 'Goal or rest day'}</Label>
                <Icon name="right" size={16} color={colors.muted} />
              </Button>
              {editing && <AmountSheet member={member} day={shift.day} close={() => edit(false)} />}
            </View>
          )}
          {!!goal.weekly && <Label color={colors.muted} size={13}>{shift.week(id)} of {goal.weekly} days this week</Label>}
          {saving && <Label color={colors.muted}>Saving…</Label>}
          {caseFailure?.id === id && <Label color={colors.gold}>{caseFailure.text}</Label>}
          <CalendarActions member={member} calendar={calendar} close={close} />
        </ScrollView>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  shade: { ...center, flex: 1, paddingHorizontal: 14, paddingVertical: 40, backgroundColor: '#060d1bce' },
  sheet: { flexGrow: 0, width: '100%', maxWidth: 378, borderRadius: 22, backgroundColor: '#1d2e46',
    borderWidth: 1, borderColor: '#3c506e' },
  list: { borderRadius: 15, overflow: 'hidden', backgroundColor: '#142339' },
  item: { ...row, minHeight: 54, paddingVertical: 11, paddingHorizontal: 14 },
  copy: { flex: 1, gap: 2 },
  mark: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: '#7589a5' },
  divider: { borderTopWidth: 1, borderColor: '#ffffff14' },
  action: { ...row, ...center, flex: 1, gap: 5, borderRadius: 12, paddingHorizontal: 4, backgroundColor: '#ffffff0b' },
  wrap: { flexShrink: 1, textAlign: 'center' },
  note: { padding: 12, lineHeight: 21 },
});
