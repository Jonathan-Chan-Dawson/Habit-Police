import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { allow, schedule } from './delivery';
import { upcoming } from './reminders';
import type { Journal } from './model';
import type { Routines } from './routines';

let queue = Promise.resolve();
function replace(alerts: ReturnType<typeof upcoming>) {
  queue = queue.catch(() => {}).then(() => schedule(alerts));
  return queue;
}

export function useReminders(owner: string, ready: boolean, routines: Routines, journal: Journal, sunday: boolean) {
  const key = 'habit-police:notifications:' + owner;
  const [enabled, enable] = useState<boolean>();
  const [problem, warn] = useState('');
  const [revision, refresh] = useState(0);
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
      void replace(enabled ? upcoming(routines, journal, sunday) : []).then(
        () => { if (live && enabled) warn(''); },
        () => { if (live) warn('Check notification permission on this device and try again.'); },
      );
    };
    update();
    const timer = setInterval(update, 3600000);
    return () => { live = false; clearInterval(timer); };
  }, [ready, enabled, revision, routines, journal, sunday]);

  async function toggle(on: boolean) {
    try {
      if (on && !(await allow())) {
        warn('Notifications are unavailable or blocked. Allow them in device settings.');
        return;
      }
      await AsyncStorage.setItem(key, on ? 'yes' : 'no');
      enable(on);
      warn('');
      refresh(n => n + 1);
    } catch {
      warn('Could not change reminders on this device.');
    }
  }
  return { enabled, problem, toggle };
}
