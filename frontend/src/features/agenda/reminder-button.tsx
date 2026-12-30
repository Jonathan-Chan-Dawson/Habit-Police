import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform } from 'react-native';
import { ScrollView, TextInput, View, paint, usePalette } from '@/components/themed';
import Svg, { Path } from 'react-native-svg';
import { Button, Label, center, row } from '@/components/ui';
import { colors, palette, typeface } from '@/constants/precinct';
import { missionDue } from '@/services/attempt';
import type { Member, Mission } from '@/services/precinct';
import { useSession } from '../session';
import { missionReminderAt, normalizeTime } from './reminders';

type Target = { member: Member; mission?: never } | { mission: Mission; member?: never };

export function ReminderButton({ member, mission }: Target) {
  const theme = usePalette();
  const { planner: { reminders, cloud }, pins, shift } = useSession();
  const [draft, edit] = useState<string>();
  const [openedAt, updateClock] = useState(Date.now);
  const [saving, busy] = useState(false);
  if (member && (member.archived || !pins.includes(member.id))) return null;
  if (mission && (!mission.active || mission.startedAt || mission.cancelled || mission.local?.cancelled)) return null;
  const key = mission ? 'mission:' + mission.id : 'habit:' + member.id;
  const title = mission ? mission.title : member.habit;
  const existing = reminders.times[key];
  const now = Math.max(openedAt, +shift.today);
  const scheduled = mission && existing ? Date.parse(existing) : 0;
  const active = mission ? scheduled > now : !!existing;
  const color = paint(theme, active ? colors.gold : colors.muted);
  const time = normalizeTime(draft ?? '');
  const validTime = /^([01]\d|2[0-3]):[0-5]\d$/.test(time);
  const at = mission && validTime ? missionReminderAt(mission, time, now) : undefined;
  const valid = validTime && (!mission || !!at);
  const close = () => edit(undefined);

  function open() {
    if (!mission) return edit(existing || '09:00');
    const start = Date.now();
    updateClock(start);
    const due = missionDue(mission);
    const suggested = scheduled > start ? scheduled : due > start ? due : start + 30 * 60_000;
    edit(new Date(suggested).toTimeString().slice(0, 5));
  }
  async function save(start: number, otherDevices = false) {
    if (!valid || saving) return;
    if (at && at <= start) return updateClock(start);
    busy(true);
    const allowed = otherDevices || (reminders.enabled && !reminders.problem) || await reminders.toggle(true);
    busy(false);
    if (!allowed) return;
    reminders.setTime(key, at ? new Date(at).toISOString() : time);
    close();
  }
  return (
    <>
      <Button accessibilityLabel={(active ? 'Edit reminder for ' : 'Set reminder for ') + title}
        onPress={open} style={[center, { width: 44 }]}>
        <Svg width={20} height={20} viewBox="0 0 24 24">
          <Path d="M5.5 9a6.5 6.5 0 0 1 13 0c0 4 1 5.8 2 7.3a1.1 1.1 0 0 1-1 1.7h-15a1.1 1.1 0 0 1-1-1.7c1-1.5 2-3.3 2-7.3Z M10 21q2 2 4 0"
            stroke={color} strokeWidth={1.9} strokeLinecap="round" fill={active ? color : 'none'} />
        </Svg>
      </Button>
      {draft !== undefined && (
        <Modal transparent onRequestClose={close}>
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={[center, { flex: 1, backgroundColor: '#060d1bd9', padding: 18 }]}>
            <ScrollView keyboardShouldPersistTaps="handled" accessibilityViewIsModal
              style={{ width: '100%', maxWidth: 360, flexGrow: 0, backgroundColor: palette.hq.panel, borderRadius: 20 }}
              contentContainerStyle={{ padding: 18, gap: 12 }}>
              <View style={row}>
                <Label accessibilityRole="header" weight="heavy" size={20} style={{ flex: 1 }}>Reminder</Label>
                <Button disabled={saving} onPress={close}><Label color={colors.blue}>Cancel</Label></Button>
              </View>
              <Label weight="bold">{title}</Label>
              <TextInput accessibilityLabel="Reminder time, 24-hour clock" keyboardType="number-pad"
                value={draft} onChangeText={edit} editable={!saving}
                onBlur={() => edit(value => value === undefined ? value : normalizeTime(value))}
                selectTextOnFocus maxLength={5} placeholder="HH:mm" placeholderTextColor={colors.muted}
                style={{ backgroundColor: colors.ink, color: colors.paper, fontFamily: typeface.heavy,
                  textAlign: 'center', fontSize: 26, padding: 10, borderRadius: 13 }} />
              <Label size={14} color={colors.muted}>
                {!validTime ? 'Enter a time like 09:30 or 1730.' : !valid ? 'Choose a future time on the scheduled date.'
                  : at ? 'Once on ' + new Date(at).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }) + ' at ' + time
                    : 'On scheduled days at ' + time + '. No alerts after you finish or skip.'}
              </Label>
              {Platform.OS === 'web' && <Label size={13} color={colors.muted}>Keep this tab open for browser alerts.</Label>}
              {!!reminders.problem && <Label accessibilityRole="alert" color={colors.gold} size={14}>{reminders.problem}</Label>}
              <Button disabled={!valid || saving} onPress={() => save(Date.now())}
                style={[center, { backgroundColor: colors.gold, opacity: valid && !saving ? 1 : 0.5, borderRadius: 13 }]}>
                <Label weight="heavy" color={colors.ink}>{reminders.enabled ? 'Save reminder' : 'Allow alerts and save'}</Label>
              </Button>
              {!!reminders.problem && cloud.available && valid && (
                <Button disabled={saving} style={center} onPress={() => save(Date.now(), true)}>
                  <Label color={colors.blue} weight="bold">Save for other devices</Label>
                </Button>
              )}
              {active && <Button disabled={saving} style={center} onPress={() => { reminders.setTime(key); close(); }}>
                <Label color="#ffab92" weight="bold">Remove reminder</Label>
              </Button>}
            </ScrollView>
          </KeyboardAvoidingView>
        </Modal>
      )}
    </>
  );
}
