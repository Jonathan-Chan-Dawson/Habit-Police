import { useEffect } from 'react';
import { Modal } from 'react-native';
import { View } from '@/components/themed';
import { Icon } from '@/components/art/symbols';
import { Button, Label, center } from '@/components/ui';
import { colors } from '@/constants/precinct';
import { useSession } from '../session';

export function TimerAlarm() {
  const { alarm, setAlarm, planner, missions, openMission, cue, stopAlarmSound, preferences, appearance } = useSession();
  const audible = !appearance.minimal && preferences.timerAlarm && preferences.effects > 0;
  useEffect(() => {
    if (!alarm || !audible) return;
    cue('alarm');
    const repeat = setInterval(() => cue('alarm'), 2600);
    return () => {
      clearInterval(repeat);
      stopAlarmSound();
    };
  }, [alarm, audible, cue, stopAlarmSound]);

  if (!alarm) return null;
  const canOpen = missions.some(m => m.id === alarm.id && m.active && m.startedAt);
  const stop = () => setAlarm(undefined);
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
            {alarm.title}
          </Label>
          {canOpen && (
            <Button silent onPress={() => { stop(); openMission(alarm.id); }} style={center}>
              <Label color={colors.blue} weight="bold">{alarm.id.startsWith('focus:') ? planner.focusReviewLabel : 'Open mission'}</Label>
            </Button>
          )}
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
