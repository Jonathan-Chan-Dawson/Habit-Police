import { colors, typeface } from '@/constants/precinct';
import { StyleSheet } from 'react-native';
import { Pressable, Text, View } from '@/components/themed';
import { useSession } from '../session';
import { useState, type ReactNode } from 'react';
import { Icon } from '@/components/art/symbols';
import { Button, Label, row } from '@/components/ui';
import type { Mission } from '@/services/precinct';
import { coachHint, remainingPractice, suggestionsForToday, suggestionAction } from './coaching';
import { FocusButton } from './focus-button';
import { dailyList, type AgendaRow } from './schedule';
import { accent, ink, muted, soft } from './theme';

type Props = { heading?: ReactNode; inChat?: boolean; reveal: (id: string) => void; openDate: (date: string) => void; dismiss: () => void; rows: AgendaRow[]; assignments: Mission[] };

export function CoachHint({ heading, inChat, reveal, openDate, dismiss, rows, assignments }: Props) {
  const { planner, shift, preferences, openMission, setDraft } = useSession();
  const [requested, request] = useState(!!inChat);
  const [index, choose] = useState(0);
  const [short, fiveMinutes] = useState(!!inChat);
  const auto = (preferences.coaching ?? preferences.viewMode === 'Coach') && preferences.coachHiddenOn !== shift.day;
  const list = dailyList(rows, assignments, planner.reminders.times);
  const options = suggestionsForToday(list, preferences.groupLabels ?? {}, new Date().toTimeString().slice(0, 5), short ? 5 : undefined);
  const next = options[index] ?? options[0];
  if (!next || planner.focus) return inChat ? (
    <Label color={colors.muted}>{planner.focus ? 'Your timer is still open on Today.' : 'Nothing else is due today. Enjoy the breather.'}</Label>
  ) : heading ?? null;
  if (!auto && !requested) return (
    <View style={[row, { flexWrap: 'wrap', justifyContent: 'space-between', marginVertical: -5, rowGap: 0 }]}>
      {heading}
      <Button onPress={() => request(true)} style={[row, { gap: 5, paddingHorizontal: 4 }]}>
        <Icon name="idea" color={colors.gold} size={17} />
        <Label size={14} color={colors.blue} weight="bold">What’s next?</Label>
      </Button>
    </View>
  );
  const action = suggestionAction(next);
  const mission = 'mission' in next ? next.mission : undefined;
  const task = 'row' in next ? next.row : undefined;
  const hint = task && !task.member
    ? coachHint([task.item], planner.routines, shift.journal, shift.day, preferences.sunday)
    : undefined;
  const title = mission?.title ?? task?.item.title;
  const step = task?.item.steps?.find((_, i) => !task.entry?.checked?.includes(i));
  const source = hint?.source;
  const progress = task && remainingPractice(task, shift.light);
  const remaining = task && task.item.goal.unit === 'Minutes' ? task.item.goal.target - (task.entry?.amount ?? 0) : 0;
  const message = short && remaining > 5 ? 'Start with five minutes. Log the time you actually spend.'
    : mission ? 'Open your mission to see the next step.'
    : step ? 'Next step · ' + step
    : task?.member?.kind === 'jail' ? task.member.tip || 'Check in when you know how today went.'
    : progress ? progress + '.'
    : action.minutes ? undefined
    : hint?.message ?? (task?.member?.tip || 'Start with one small step.');
  const date = source && new Date(source.date + 'T12:00:00').toLocaleDateString('en', {
    month: 'short', day: 'numeric',
  });
  return (
    <>
      <View style={s.box}>
        <View style={s.heading}>
          <Text style={s.title}>Bean · {title}</Text>
          {options.length > 1 && (
            <Button accessibilityLabel="Prioritize five-minute ideas" accessibilityState={{ selected: short }}
              style={[row, { gap: 4 }]} onPress={() => { fiveMinutes(!short); choose(0); }}>
              <Icon name={short ? 'check' : 'clock'} color={short ? accent : colors.blue} size={15} />
              <Label color={short ? accent : colors.blue} size={13} weight="bold">Quick picks</Label>
            </Button>
          )}
          <Pressable accessibilityRole="button" accessibilityLabel="Dismiss suggestion"
            onPress={() => { request(false); choose(0); fiveMinutes(false); if (auto || inChat) dismiss(); }} style={({ pressed }) => [s.action, { width: 44, alignItems: 'center', marginRight: -10 }, pressed && s.pressed]}>
            <Icon name="close" size={18} color={muted} />
          </Pressable>
        </View>
        {!!message && <Text style={s.body}>{message}</Text>}
        <View style={[row, { marginTop: message ? 8 : 0, flexWrap: 'wrap', gap: 8 }]}>
          {action.minutes && task ? (
            <FocusButton row={task} suggested={action.minutes} onStart={inChat ? () => setDraft('') : undefined} />
          ) : (
            <Button style={[row, { backgroundColor: accent, paddingHorizontal: 12, borderRadius: 12, gap: 5 }]}
              onPress={() => {
                if (mission) {
                  if (inChat) setDraft('');
                  openMission(mission.id);
                }
                else if (task) {
                  reveal(task.item.id);
                  request(false);
                  if (auto && !inChat) dismiss();
                }
              }}>
              <Label size={14} color={colors.ink} weight="heavy">{action.label}</Label>
              <Icon name={mission ? 'right' : 'down'} size={16} color={colors.ink} />
            </Button>
          )}
          {options.length > 1 && (
            <Button style={{ flexGrow: 1, alignItems: 'center', paddingHorizontal: 4 }}
              onPress={() => choose((index + 1) % options.length)}>
              <Label color={colors.blue} size={14} weight="bold">Another idea</Label>
            </Button>
          )}
        </View>
        {source && !inChat && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={'Open ' + title + ' in Calendar, ' + date + ', ' + source.label}
            onPress={() => openDate(source.date)}
            style={({ pressed }) => [s.action, pressed && s.pressed]}
          >
            <Text style={s.link}>{date} · {source.label}  ›</Text>
          </Pressable>
        )}
      </View>
      {heading}
    </>
  );
}

const s = StyleSheet.create({
  box: { backgroundColor: soft, borderRadius: 16, paddingHorizontal: 14, paddingBottom: 12 },
  heading: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  title: { flex: 1, color: accent, fontSize: 15, fontFamily: typeface.bold },
  action: { minHeight: 44, justifyContent: 'center' },
  body: { fontFamily: typeface.body, color: ink, fontSize: 15, lineHeight: 21 },
  link: { fontSize: 14, color: accent, fontFamily: typeface.bold },
  pressed: { opacity: 0.65 },
});
