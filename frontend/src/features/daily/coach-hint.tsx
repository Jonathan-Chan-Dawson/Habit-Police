import { typeface } from '@/constants/precinct';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSession } from '../session';
import { coachHint } from './coaching';
import { accent, ink, muted, soft } from './minimal-theme';

type Props = { openDate: (date: string) => void; dismiss: () => void };

export function CoachHint({ openDate, dismiss }: Props) {
  const { planner, shift, preferences } = useSession();
  if (planner.focus) return null;
  const hint = coachHint(planner.personal, planner.routines, shift.journal, shift.day, preferences.sunday);
  if (!hint) return null;
  const { title, message, source } = hint;
  const date = source && new Date(source.date + 'T12:00:00').toLocaleDateString('en', {
    month: 'short', day: 'numeric',
  });
  return (
    <View style={s.box}>
      <View style={s.heading}>
        <Text style={s.title}>Bean · {title}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Dismiss suggestion"
          onPress={dismiss} style={({ pressed }) => [s.action, pressed && s.pressed]}>
          <Text style={s.dismiss}>Dismiss</Text>
        </Pressable>
      </View>
      <Text style={s.body}>{message}</Text>
      {source && (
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
  );
}

const s = StyleSheet.create({
  box: { backgroundColor: soft, borderRadius: 16, paddingHorizontal: 14, paddingBottom: 12 },
  heading: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  title: { flex: 1, color: accent, fontSize: 15, fontFamily: typeface.bold },
  action: { minHeight: 44, justifyContent: 'center' },
  body: { fontFamily: typeface.body, color: ink, fontSize: 15, lineHeight: 21 },
  dismiss: { fontSize: 14, color: muted, fontFamily: typeface.body },
  link: { fontSize: 14, color: accent, fontFamily: typeface.bold },
  pressed: { opacity: 0.65 },
});
