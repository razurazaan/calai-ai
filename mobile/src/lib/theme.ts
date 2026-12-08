import { useColorScheme } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useGender } from './auth';

// Same palettes as the web client (client/src/styles.css): default, dark, and the pink theme
// used when the logged-in user's gender is female (light and dark).
const light = {
  bg: '#f5f5f7',
  card: '#ffffff',
  text: '#111114',
  muted: '#8a8a93',
  line: '#ececf0',
  primary: '#111114',
  onPrimary: '#ffffff',
  soft: '#f0f0f3',
  protein: '#e5604d',
  carbs: '#e9a23b',
  fat: '#4a86e8',
  good: '#2fa866',
  danger: '#d93a3a',
  errorBg: '#fdecec',
  // dark brown, matches the coffee bean in the logo (tab bar, add button, fitness accents)
  icon: '#4a2c1d',
  onIcon: '#ffffff',
  shadow: 0.05,
  // dark "hero" cards (fitness, steps) and the steps scene
  hero: '#0f2a3d',
  hero2: '#133a50',
  heroText: '#dbe4ea',
  stepAccent: '#a6f08a',
  stepAccent2: '#4fd1a5',
  stepLabel: '#9fd8c0',
  stepBar: '#4fa3c4',
  hillFar: '#1f5f78',
  hillNear: '#2b8a86',
  hillFront: '#33a08f',
  tree: '#3aa58c',
  sun: '#ffd27a',
  // plans page
  accent: '#5b5bf0',
  accentSoft: 'rgba(91, 91, 240, 0.12)',
  planBg: '#ffffff',
  planLine: '#ececf0',
  // water card, avatar, streak pill
  water: '#3b9eff',
  water2: '#8fd0ff',
  avatarFrom: '#c08a5f',
  avatarTo: '#4a2c1d',
  streak: '#ea6a12',
  streakBg: 'rgba(249, 115, 22, 0.13)',
  dark: false,
};

export type Palette = typeof light;

const dark: Palette = {
  ...light,
  bg: '#0c0c0e',
  card: '#18181c',
  text: '#f3f3f5',
  muted: '#8d8d97',
  line: '#2a2a30',
  primary: '#f3f3f5',
  onPrimary: '#111114',
  soft: '#222228',
  errorBg: '#3a1616',
  icon: '#a8714d', // lighter coffee brown so icons stay visible on the dark background
  shadow: 0,
  accent: '#8183ff',
  accentSoft: 'rgba(129, 131, 255, 0.16)',
  planBg: '#15151b',
  planLine: '#2c2c36',
  water: '#4fb0ff',
  avatarFrom: '#d9a274',
  avatarTo: '#7a4a2e',
  streak: '#ff8a3d',
  streakBg: 'rgba(249, 115, 22, 0.18)',
  dark: true,
};

const female: Palette = {
  ...light,
  bg: '#fdf4f8',
  card: '#ffffff',
  text: '#2b1621',
  muted: '#9b7f8c',
  line: '#f4dde8',
  primary: '#e0558c',
  onPrimary: '#ffffff',
  soft: '#fbe8f0',
  icon: '#c93b77',
  shadow: 0.08,
  accent: '#e0558c',
  accentSoft: 'rgba(224, 85, 140, 0.13)',
  planLine: '#f4dde8',
  hero: '#4a1d3c',
  hero2: '#6e2a58',
  heroText: '#f7dcea',
  stepAccent: '#ff9ccb',
  stepAccent2: '#ff6fa8',
  stepLabel: '#ffc4dd',
  stepBar: '#f08cb7',
  hillFar: '#7b2f63',
  hillNear: '#a4457f',
  hillFront: '#c45d95',
  tree: '#e690bd',
  sun: '#ffd6a8',
  avatarFrom: '#ff9ccb',
  avatarTo: '#c93b77',
};

const femaleDark: Palette = {
  ...female,
  bg: '#140a10',
  card: '#22131c',
  text: '#fbedf4',
  muted: '#ad8f9d',
  line: '#3b2330',
  primary: '#ff7eb3',
  onPrimary: '#2a0d1c',
  soft: '#2f1a26',
  errorBg: '#3a1616',
  icon: '#ff8cc0',
  onIcon: '#2a0d1c', // white is too faint on this light pink
  shadow: 0,
  accent: '#ff8cc0',
  accentSoft: 'rgba(255, 140, 192, 0.16)',
  planBg: '#1d1018',
  planLine: '#3e2432',
  water: '#4fb0ff',
  avatarFrom: '#ffb3d6',
  avatarTo: '#a4457f',
  streak: '#ff8a3d',
  streakBg: 'rgba(249, 115, 22, 0.18)',
  dark: true,
};

export function useColors(): Palette {
  const isDark = useColorScheme() === 'dark';
  const isFemale = useGender() === 'female';
  if (isFemale) return isDark ? femaleDark : female;
  return isDark ? dark : light;
}

// Soft card shadow (the web's --shadow); none in dark mode
export const shadow = (c: Palette) =>
  c.shadow
    ? {
        shadowColor: '#000',
        shadowOpacity: c.shadow * 2,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 2 },
        elevation: 2,
      }
    : {};

export const RADIUS = 20;

// Floating tab bar (components/tab-bar.tsx): bar height and the gap under it
export const TAB_BAR_HEIGHT = 66;
export const TAB_BAR_GAP = 10;

// Bottom padding for tab screens so the last card scrolls clear of the floating bar
export function useTabBarSpace() {
  const insets = useSafeAreaInsets();
  return TAB_BAR_HEIGHT + TAB_BAR_GAP + insets.bottom + 24;
}
