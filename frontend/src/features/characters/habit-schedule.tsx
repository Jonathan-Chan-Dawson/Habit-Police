import { useState } from 'react';
import { Platform, Switch } from 'react-native';
import { TextInput, View } from '@/components/themed';
import { ActionDialog, Button, Label, center, row } from '@/components/ui';
import { colors } from '@/constants/precinct';
import type { Member } from '@/services/precinct';
import { field } from '../agenda/goal-editor';
import { normalizeTime } from '../agenda/reminders';
import { useSession } from '../session';
import { DayPicker } from './add-habit';

export function HabitSchedule({ member, close }: { member: Member; close: () => void }) {
  const { pins, setPins, shift, cue, confirmChange, planner: { reminders, cloud } } = useSession();
  const { id, habit } = member;
  const key = 'habit:' + id;
  const pinned = pins.includes(id);
  const weekly = shift.goal(id).weekly;
  const existing = reminders.times[key];
  const [scheduled, schedule] = useState(true);
  const [days, select] = useState(shift.weekdays[id] ?? []);
  const [notify, enable] = useState(!!existing);
  const [draft, edit] = useState(existing ?? '09:00');
  const [saving, busy] = useState(false);
  const time = scheduled && notify ? normalizeTime(draft) : undefined;
  const valid = time === undefined || /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(time);
  const request = !!time && time !== existing && (!reminders.enabled || !!reminders.problem);

  async function save(otherDevices = false) {
    if (!valid || saving) return;
    if (request && !otherDevices) {
      busy(true);
      const allowed = await reminders.toggle(true);
      busy(false);
      if (!allowed) return;
    }
    if (!scheduled) setPins(old => old.filter(pin => pin !== id));
    else if (!pinned) shift.watchDaily(id, weekly ? [] : days);
    else if (!weekly) shift.setWeekdays(old => ({ ...old, [id]: days }));
    if (time !== existing) reminders.setTime(key, time);
    cue(scheduled ? 'watch' : 'tick');
    confirmChange(habit + (scheduled ? ' · Schedule saved' : ' · Removed from calendar'));
    close();
  }
  return (
    <ActionDialog title={'Schedule · ' + habit} onCancel={() => { if (!saving) close(); }}>
      <View pointerEvents={saving ? 'none' : 'auto'} style={{ gap: 12 }}>
        {pinned && <View style={row}>
          <Label weight="bold" style={{ flex: 1 }}>Show on calendar</Label>
          <Switch accessibilityLabel="Show on calendar" value={scheduled} onValueChange={schedule} />
        </View>}
        {scheduled ? <>
          {weekly ? <Label>{weekly} days a week · Choose any days</Label> : <>
            <Label color={colors.muted} size={14}>When should this appear on Today?</Label>
            <DayPicker days={days} select={select} />
          </>}
          <View style={[row, { borderTopWidth: 1, borderColor: '#ffffff22', paddingTop: 12 }]}>
            <Label weight="bold" style={{ flex: 1 }}>Remind me</Label>
            <Switch accessibilityLabel="Remind me" value={notify} onValueChange={enable} />
          </View>
          {notify && <>
            <TextInput accessibilityLabel="Reminder time, 24-hour clock" keyboardType="number-pad"
              value={draft} onChangeText={edit} onBlur={() => edit(normalizeTime(draft))}
              selectTextOnFocus maxLength={5} placeholder="HH:mm" placeholderTextColor={colors.muted}
              style={[field, { textAlign: 'center', fontSize: 21 }]} />
            <Label color={colors.muted} size={14}>{!valid ? 'Use a time like 09:30 or 1730.'
              : 'On scheduled days at ' + time + '.' + (Platform.OS === 'web' ? ' Keep this tab open for alerts.' : '')}</Label>
            {!!reminders.problem && <Label accessibilityRole="alert" color={colors.gold} size={14}>{reminders.problem}</Label>}
          </>}
        </> : <Label color={colors.muted}>Remove this habit and its reminder from the calendar. Your habit and history stay in Habits.</Label>}
        <View style={row}>
          <Button style={[center, { paddingHorizontal: 8 }]} onPress={close}><Label color={colors.blue}>Cancel</Label></Button>
          <Button disabled={!valid || saving} onPress={() => save()}
            style={[center, { flex: 1, padding: 8, borderRadius: 14, backgroundColor: colors.gold, opacity: valid && !saving ? 1 : 0.5 }]}>
            <Label style={{ textAlign: 'center' }} color={colors.ink} weight="heavy">{!scheduled ? 'Remove from calendar' :
              request ? 'Allow alerts and save' : pinned ? 'Save schedule' : 'Add to calendar'}</Label>
          </Button>
        </View>
        {!!reminders.problem && cloud.available && request && valid && (
          <Button style={center} onPress={() => save(true)}><Label color={colors.blue}>Save for other devices</Label></Button>
        )}
      </View>
    </ActionDialog>
  );
}
