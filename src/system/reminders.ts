import * as Notifications from 'expo-notifications';
import type { Settings } from '../db/db';
import type { Player } from '../state/derive';
import { planReminders } from './plan-reminders';

const CHANNEL = 'quests';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

/** Asks once. Android needs the channel before it shows the question. */
export async function askForReminders(): Promise<boolean> {
  await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Daily quests', importance: Notifications.AndroidImportance.DEFAULT });
  return (await Notifications.requestPermissionsAsync()).granted;
}

let queue = Promise.resolve();
/** Replaces every planned reminder with the current plan. Calls run one after another so plans never mix. */
export function syncReminders(player: Player, settings: Settings) {
  queue = queue.then(async () => {
    if (!(await Notifications.getPermissionsAsync()).granted) return;
    await Notifications.cancelAllScheduledNotificationsAsync();
    for (const r of planReminders(player.day, player.doneToday.length > 0, settings, new Date()))
      await Notifications.scheduleNotificationAsync({
        content: { title: r.title, body: r.body },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.at, channelId: CHANNEL },
      });
  });
}
