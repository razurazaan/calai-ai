import * as Haptics from 'expo-haptics';

// Light vibrations for taps, logging food and reached goals. On a build without the haptics module
// (an older install) or a device without a vibration motor the calls reject: ignore that.
const quiet = (p: Promise<void>) => {
  p.catch(() => {});
};

export const haptic = {
  // picking something (a day in the week strip)
  tap: () => quiet(Haptics.selectionAsync()),
  // pressing a button (add water, the + button)
  light: () => quiet(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  // something worked (food logged, goal reached)
  success: () => quiet(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
};
