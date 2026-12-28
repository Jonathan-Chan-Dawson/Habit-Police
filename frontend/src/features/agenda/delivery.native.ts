import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';
import { prefix, type Reminder } from './reminders';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true, shouldShowList: true, shouldSetBadge: false, shouldPlaySound: false,
  }),
});

export async function allow() {
  if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync('routines', {
    name: 'Daily routines', importance: AndroidImportance.DEFAULT,
  });
  return (await Notifications.requestPermissionsAsync()).granted;
}

export async function schedule(alerts: Reminder[]) {
  const existing = await Notifications.getAllScheduledNotificationsAsync();
  const wanted = new Map(alerts.map(item => [item.id, item]));
  for (const current of existing) {
    if (!current.identifier.startsWith(prefix)) continue;
    const item = wanted.get(current.identifier);
    if (item && current.content.body === item.title && Number(current.content.data?.at) === item.at) {
      wanted.delete(item.id);
    } else await Notifications.cancelScheduledNotificationAsync(current.identifier);
  }
  if (alerts.length && !(await Notifications.getPermissionsAsync()).granted) throw Error('Permission required');
  for (const item of wanted.values()) {
    if (item.at <= Date.now()) continue;
    await Notifications.scheduleNotificationAsync({
      identifier: item.id,
      content: { title: 'Habit Police', body: item.title, data: { at: String(item.at) } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(item.at), channelId: 'routines' },
    });
  }
}
