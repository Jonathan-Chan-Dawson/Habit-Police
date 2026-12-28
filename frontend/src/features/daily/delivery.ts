import type { Reminder } from './reminders';

let timers: ReturnType<typeof setTimeout>[] = [];
export async function allow() {
  return typeof Notification !== 'undefined' && await Notification.requestPermission() === 'granted';
}

export async function schedule(alerts: Reminder[]) {
  timers.forEach(clearTimeout);
  timers = [];
  if (!alerts.length) return;
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') throw Error('Permission required');
  for (const item of alerts) {
    const delay = item.at - Date.now();
    if (delay <= 0 || delay > 2147483647) continue;
    timers.push(setTimeout(() => {
      if (Date.now() - item.at < 60000 && Notification.permission === 'granted') {
        new Notification('Habit Police', { body: item.title, tag: item.id });
      }
    }, delay));
  }
}
