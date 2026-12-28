import { useEffect } from 'react';
import { Modal, View } from 'react-native';
import { Icon } from '@/components/art/symbols';
import { Button, Label, center } from '@/components/ui';
import { colors } from '@/constants/precinct';
import { useSession } from '../session';

export function TimerAlarm() {
  const { alarmTitle, setAlarmTitle, cue, stopAlarmSound, preferences, appearance } = useSession();
  const audible = !appearance.minimal && preferences.timerAlarm && preferences.effects > 0;
  useEffect(() => {
    if (!alarmTitle || !audible) return;
    cue('alarm');
    const repeat = setInterval(() => cue('alarm'), 2600);
    return () => {
      clearInterval(repeat);
      stopAlarmSound();
    };
  }, [alarmTitle, audible, cue, stopAlarmSound]);

  if (!alarmTitle) return null;
  const stop = () => setAlarmTitle(undefined);
  return (
    <Modal transparent onRequestClose={stop}>
      <View style={[center, { flex: 1, padding: 20, backgroundColor: '#060e1cd9' }]}>
        <View
          style={[
            center,
            {
              width: '100%',
              maxWidth: 360,
              padding: 22,
              gap: 12,
              borderRadius: 22,
              backgroundColor: '#20334c',
            },
          ]}
        >
          <Icon name="history" color={colors.gold} size={36} />
          <Label weight="heavy" size={24} accessibilityRole="alert">
            Time’s up!
          </Label>
          <Label weight="bold" style={{ textAlign: 'center' }} numberOfLines={3}>
            {alarmTitle}
          </Label>
          <Label size={14} color={colors.muted}>
            Review your session when you’re ready.
          </Label>
          <Button
            silent
            onPress={stop}
            style={[
              center,
              {
                alignSelf: 'stretch',
                minHeight: 50,
                borderRadius: 14,
                backgroundColor: colors.gold,
              },
            ]}
          >
            <Label weight="heavy" color={colors.ink}>
              {audible ? 'Stop alarm' : 'Dismiss'}
            </Label>
          </Button>
        </View>
      </View>
    </Modal>
  );
}
