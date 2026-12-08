import { Stack } from 'expo-router';

import { useColors } from '@/lib/theme';

// The list is always under a muscle page, even when one is opened directly, so Back works
export const unstable_settings = { initialRouteName: 'index' };

// Fitness tab: the exercise list and each muscle group's page. Nested here so the tab bar stays visible.
export default function FitnessLayout() {
  const c = useColors();
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }} />;
}
