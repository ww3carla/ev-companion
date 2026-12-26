import * as Haptics from 'expo-haptics';

// Feedback is optional: a phone without a vibration motor must not fail a save.
const ignore = () => {};

export const haptics = {
  success: () =>
    void Haptics.notificationAsync(
      Haptics.NotificationFeedbackType.Success,
    ).catch(ignore),
  error: () =>
    void Haptics.notificationAsync(
      Haptics.NotificationFeedbackType.Error,
    ).catch(ignore),
  selection: () => void Haptics.selectionAsync().catch(ignore),
};
