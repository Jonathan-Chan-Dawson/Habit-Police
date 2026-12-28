import { typeface } from '@/constants/precinct';
import { useEffect, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { clock } from '@/services/timer';
import { changeFocus, readFocus, type Focus } from './focus';
import { accent, ink, muted, soft, surface } from './minimal-theme';

type Props = {
  focus: Focus;
  onChange: (value: Focus | undefined) => void;
  onSave: (minutes: number) => void;
};

function Action({ label, onPress, primary, disabled }: {
  label: string;
  onPress: () => void;
  primary?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [s.button, primary && s.primary, (disabled || pressed) && s.faded]}
    >
      <Text style={[s.buttonText, primary && s.primaryText]}>{label}</Text>
    </Pressable>
  );
}

export function RoutineFocus({ focus, onChange, onSave }: Props) {
  const [now, tick] = useState(Date.now);
  const [discard, confirm] = useState(false);
  const { status, elapsedMs, remainingMs, suggestedMinutes } = readFocus(focus, now);
  const review = status === 'review';
  const paused = status === 'paused';
  const value = focus.reviewMinutes ?? (suggestedMinutes ? String(suggestedMinutes) : '');
  const date = new Date(focus.day + 'T12:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

  useEffect(() => {
    if (focus.status !== 'running') return;
    let timer: ReturnType<typeof setTimeout>;
    function refresh() {
      const time = Date.now();
      tick(time);
      const { remainingMs } = readFocus(focus, time);
      if (remainingMs) timer = setTimeout(refresh, remainingMs % 1000 || 1000);
    }
    timer = setTimeout(refresh, 0);
    const listener = AppState.addEventListener('change', (state) => {
      clearTimeout(timer);
      if (state === 'active') refresh();
    });
    return () => {
      clearTimeout(timer);
      listener.remove();
    };
  }, [focus]);

  function change(action: 'pause' | 'resume' | 'finish') {
    const time = Date.now();
    tick(time);
    onChange(changeFocus(focus, action, time));
  }
  return (
    <View style={s.panel}>
      <View style={s.row}>
        <View style={s.title}>
          <Text style={s.name}>{focus.title}</Text>
          <Text style={s.caption} accessibilityLiveRegion="polite">
            {review
              ? (remainingMs ? 'Time tracked' : 'Time’s up') + ' · ' + date
              : (paused ? 'Paused' : 'Focus') + ' · ' + focus.minutes + ' min'}
          </Text>
        </View>
        <Text style={s.timer} accessibilityRole="timer">
          {clock(review ? Math.floor(elapsedMs / 1000) : Math.ceil(remainingMs / 1000))}
        </Text>
      </View>
      {discard ? (
        <View style={s.row}>
          <Action label="Keep session" primary onPress={() => confirm(false)} />
          <Action label="Discard session" onPress={() => onChange(undefined)} />
        </View>
      ) : (
        <View style={s.row}>
          {review ? (
            <>
              <View style={s.inputGroup}>
                <TextInput
                  accessibilityLabel={'Minutes to add on ' + date}
                  keyboardType="number-pad"
                  value={value}
                  maxLength={4}
                  selectTextOnFocus
                  placeholder="0"
                  placeholderTextColor={muted}
                  style={s.input}
                  onChangeText={(text) => onChange({ ...focus, reviewMinutes: text.replace(/\D/g, '').slice(0, 4) })}
                />
                <Text style={s.caption}>min</Text>
              </View>
              <Action label="Save time" primary disabled={!Number(value)} onPress={() => onSave(Number(value))} />
            </>
          ) : (
            <>
              <Action label={paused ? 'Resume' : 'Pause'} primary onPress={() => change(paused ? 'resume' : 'pause')} />
              <Action label="Finish" onPress={() => change('finish')} />
            </>
          )}
          <Action label="Discard" onPress={() => confirm(true)} />
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  panel: { padding: 12, borderRadius: 16, backgroundColor: soft, gap: 10 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  title: { flexGrow: 1, flexBasis: 124, gap: 3 },
  name: { color: ink, fontSize: 16, fontFamily: typeface.bold },
  caption: { fontFamily: typeface.body, color: muted, fontSize: 13 },
  timer: { color: accent, fontFamily: typeface.bold, fontSize: 28, fontVariant: ['tabular-nums'] },
  inputGroup: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  input: { fontFamily: typeface.body, width: 60, borderRadius: 10, backgroundColor: surface, color: ink, fontSize: 16, minHeight: 44, textAlign: 'center' },
  button: { minHeight: 44, paddingHorizontal: 9, paddingVertical: 6, borderRadius: 11, backgroundColor: surface, flexGrow: 1, alignItems: 'center', justifyContent: 'center' },
  buttonText: { color: accent, fontSize: 14, fontFamily: typeface.bold },
  primary: { backgroundColor: accent },
  primaryText: { color: surface },
  faded: { opacity: 0.55 },
});
