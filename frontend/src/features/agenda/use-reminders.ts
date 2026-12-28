import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useEffectEvent, useState, type Dispatch, type SetStateAction } from 'react';
import { AppState } from 'react-native';
import { allow, schedule } from './delivery';
import { shiftAlerts, upcoming, type ReminderScope } from './reminders';
import type { Journal } from './model';
import type { Routines } from './routines';

let queue = Promise.resolve();
function replace(alerts: ReturnType<typeof upcoming>) {
  queue = queue.catch(() => {}).then(() => schedule(alerts));
  return queue;
}

export function useReminders(
  owner: string, ready: boolean, routines: Routines, journal: Journal, sunday: boolean,
  scope: ReminderScope & { setReminderTimes: Dispatch<SetStateAction<Record<string, string>>> },
) {
  const key = 'habit-police:notifications:' + owner;
  const [enabled, enable] = useState<boolean>();
  const [problem, warn] = useState('');
  const [revision, refresh] = useState(0);
  // Session rebuilds the roster on every keystroke. Only changes to actual
  // reminder targets should reschedule notifications on the device.
  const shift = shiftAlerts(scope);
  const targets = JSON.stringify(shift);
  const current = useEffectEvent(() => upcoming(routines, journal, sunday, Date.now(), shift));
  useEffect(() => {
    let live = true;
    AsyncStorage.getItem(key).then(value => { if (live) enable(value === 'yes'); },
      () => { if (live) warn('Could not load alert settings.'); });
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') refresh(n => n + 1);
    });
    return () => {
      live = false;
      sub.remove();
      void replace([]).catch(() => {});
    };
  }, [key]);
  useEffect(() => {
    if (!ready || enabled === undefined) return;
    let live = true;
    const update = () => {
      void replace(enabled ? current() : []).then(
        () => { if (live && enabled) warn(''); },
        () => { if (live) warn('Check notification permission on this device and try again.'); },
      );
    };
    update();
    const timer = setInterval(update, 3600000);
    return () => { live = false; clearInterval(timer); };
  }, [ready, enabled, revision, routines, journal, sunday, targets]);

  async function toggle(on: boolean) {
    try {
      if (on && !(await allow())) {
        warn('Notifications are unavailable or blocked. Allow them in device settings.');
        return false;
      }
      await AsyncStorage.setItem(key, on ? 'yes' : 'no');
      enable(on);
      warn('');
      refresh(n => n + 1);
      return true;
    } catch {
      warn('Could not change reminders on this device.');
      return false;
    }
  }
  function setTime(key: string, value?: string) {
    scope.setReminderTimes(previous => {
      const next = { ...previous };
      if (value) next[key] = value;
      else delete next[key];
      return next;
    });
  }
  return { enabled, problem, toggle, setTime, times: scope.reminderTimes };
}
