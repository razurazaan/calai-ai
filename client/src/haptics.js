// Light vibrations for taps, logging food and reached goals (Capacitor Haptics plugin).
// In a browser it falls back to the Vibration API where there is one. On an installed app built
// before the plugin was added, or a phone without a vibration motor, the calls fail: ignore that.
import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";

const quiet = (fn) => {
  try {
    Promise.resolve(fn()).catch(() => {});
  } catch { /* plugin missing */ }
};

export const haptic = {
  // picking something (a day in the week strip)
  tap: () => quiet(() => Haptics.impact({ style: ImpactStyle.Light })),
  // pressing a button (add water, the + button)
  light: () => quiet(() => Haptics.impact({ style: ImpactStyle.Light })),
  // something worked (food logged, goal reached)
  success: () => quiet(() => Haptics.notification({ type: NotificationType.Success })),
};
