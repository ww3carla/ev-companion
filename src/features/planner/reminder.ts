import * as Notifications from 'expo-notifications';

// Show the reminder even when the app is open at the time it fires.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/**
 * Schedules one local notification for the planned start. The app sends no
 * other notifications, so any earlier charging reminder is replaced.
 */
export async function scheduleChargeReminder(start: Date, body: string) {
  if (start.getTime() <= Date.now())
    throw new Error('The planned start has already passed.');
  const permission = await Notifications.requestPermissionsAsync();
  if (!permission.granted)
    throw new Error(
      'Notifications are turned off for EV Companion. Allow them in Settings to get a reminder.',
    );
  await Notifications.cancelAllScheduledNotificationsAsync();
  await Notifications.scheduleNotificationAsync({
    content: { title: 'Time to plug in', body },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: start,
    },
  });
}
