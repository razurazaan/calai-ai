// Floating bottom tab bar, matching the web client's BottomNav: four tabs with a round "Log food"
// button in the middle. The active tab's pill pops in with a springy bounce while small particles
// pull into it (the web version's "goo" effect, adapted from React Bits' GooeyNav, MIT + Commons
// Clause, see client/src/components/REACT-BITS-LICENSE.md). Motion is skipped with reduced motion.
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, ICONS } from '@/components/icons';
import { Sheet } from '@/components/sheet';
import { Card, Row, Txt } from '@/components/ui';
import { haptic } from '@/lib/haptics';
import { getSelectedDate } from '@/lib/selected-date';
import { TAB_BAR_GAP, TAB_BAR_HEIGHT, useColors, type Palette } from '@/lib/theme';

const TABS = [
  { name: 'home', label: 'Home', icon: ICONS.home },
  { name: 'progress', label: 'Progress', icon: ICONS.progress },
  { name: 'fitness', label: 'Fitness', icon: ICONS.fitness },
  { name: 'settings', label: 'Settings', icon: ICONS.settings },
] as const;

const MODES = [
  ['scan', '📸', 'Scan food'],
  ['describe', '✍️', 'Describe'],
  ['manual', '🔢', 'Manual'],
] as const;

export function TabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const activeName = state.routes[state.index]?.name;

  // Counts tab changes, so the pill only pops when the tab changes (not when the app opens)
  const [last, setLast] = useState(activeName);
  const [burst, setBurst] = useState(0);
  if (activeName !== last) {
    setLast(activeName);
    setBurst(burst + 1);
  }

  // Same as the built-in bar. Pressing the focused tab again pops its stack to the top
  // (e.g. from a muscle page back to the Fitness list), which the nested stack handles on `tabPress`.
  const go = (name: string) => {
    const route = state.routes.find((r) => r.name === name);
    if (!route) return;
    const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
    if (name !== activeName && !event.defaultPrevented) navigateToTab(route.key);
  };

  const add = (mode: string) => {
    setOpen(false);
    router.push({ pathname: '/add/[mode]', params: { mode, date: getSelectedDate() } });
  };

  const tab = (t: (typeof TABS)[number]) => (
    <TabButton
      key={t.name}
      label={t.label}
      icon={t.icon}
      active={t.name === activeName}
      burst={t.name === activeName ? burst : 0}
      onPress={() => go(t.name)}
      c={c}
    />
  );

  return (
    <>
      <View pointerEvents="box-none" style={[styles.wrap, { paddingBottom: insets.bottom + TAB_BAR_GAP }]}>
        {/* Opaque: the website blurs what's behind its see-through bar, which React Native can't
            do without a native blur module, and unblurred text showing through looks broken */}
        <View style={[styles.bar, { backgroundColor: c.card, borderColor: c.line }]}>
          {TABS.slice(0, 2).map(tab)}
          <Pressable
            onPress={() => {
              haptic.light();
              setOpen(true);
            }}
            accessibilityRole="button"
            accessibilityLabel="Log food"
            style={({ pressed }) => [
              styles.fab,
              { backgroundColor: c.icon, shadowColor: c.icon, transform: [{ scale: pressed ? 0.92 : 1 }] },
            ]}>
            <Text style={[styles.fabPlus, { color: c.onIcon }]}>+</Text>
          </Pressable>
          {TABS.slice(2).map(tab)}
        </View>
      </View>

      <Sheet visible={open} onClose={() => setOpen(false)}>
        <Txt variant="h2" style={{ marginBottom: 4 }}>Log food</Txt>
        <Row style={{ gap: 10 }}>
          {MODES.map(([mode, emoji, label]) => (
            <Card key={mode} onPress={() => add(mode)} style={{ flex: 1, alignItems: 'center', gap: 8, paddingVertical: 18, paddingHorizontal: 8 }}>
              <Txt style={{ fontSize: 28 }}>{emoji}</Txt>
              <Txt variant="small" bold>{label}</Txt>
            </Card>
          ))}
        </Row>
      </Sheet>
    </>
  );
}

type TabButtonProps = { label: string; icon: string; active: boolean; burst: number; onPress: () => void; c: Palette };

function TabButton({ label, icon, active, burst, onPress, c }: TabButtonProps) {
  const reduced = useReducedMotion();
  const scale = useSharedValue(active ? 1 : 0);

  useEffect(() => {
    if (!active) {
      scale.value = withTiming(0, { duration: 120 });
    } else if (reduced || burst === 0) {
      scale.value = 1;
    } else {
      // springy overshoot, like GooeyNav's pop
      scale.value = 0;
      scale.value = withSpring(1, { damping: 7, stiffness: 260, mass: 0.6 });
    }
  }, [active, burst, reduced, scale]);

  const pill = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }], opacity: Math.min(1, scale.value * 1.5) }));

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      accessibilityLabel={label}
      style={({ pressed }) => [styles.tab, pressed && { transform: [{ scale: 0.94 }] }]}>
      <View style={styles.iconWrap}>
        {burst > 0 && active && !reduced && <Particles key={burst} color={c.icon} />}
        <Animated.View style={[styles.pill, { backgroundColor: c.icon }, pill]} />
        <Icon d={icon} color={active ? c.onIcon : c.icon + '99'} />
      </View>
      <Text numberOfLines={1} style={[styles.label, { color: active ? c.icon : c.icon + '99', fontWeight: active ? '700' : '500' }]}>
        {label}
      </Text>
    </Pressable>
  );
}

// ---- Particles: start in a ring around the icon and pull into the pill -----------------------
const COUNT = 10;
const noise = (n = 1) => n / 2 - Math.random() * n;

function mix(hex: string, other: string, amount: number) {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [a, b] = [p(hex), p(other)];
  return `rgb(${a.map((v, i) => Math.round(v * (1 - amount) + b[i] * amount)).join(',')})`;
}

function Particles({ color }: { color: string }) {
  const parts = useMemo(() => {
    const shades = [color, mix(color, '#ffffff', 0.3), mix(color, '#ffffff', 0.55), mix(color, '#000000', 0.25)];
    return Array.from({ length: COUNT }, (_, i) => {
      const angle = ((360 + noise(8)) / COUNT) * i * (Math.PI / 180);
      const far = 40;
      const near = 4 + noise(6);
      return {
        start: [far * Math.cos(angle), far * Math.sin(angle) * 0.6] as const,
        end: [near * Math.cos(angle), near * Math.sin(angle) * 0.6] as const,
        time: 700 + noise(300),
        size: 7 + noise(3),
        color: shades[i % shades.length],
      };
    });
  }, [color]);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {parts.map((p, i) => (
        <Particle key={i} {...p} />
      ))}
    </View>
  );
}

function Particle({ start, end, time, size, color }: { start: readonly [number, number]; end: readonly [number, number]; time: number; size: number; color: string }) {
  const t = useSharedValue(0);
  const fade = useSharedValue(0);
  useEffect(() => {
    t.value = withTiming(1, { duration: time, easing: Easing.bezier(0.55, 0, 0.45, 1) });
    fade.value = withSequence(withTiming(1, { duration: time * 0.3 }), withDelay(time * 0.4, withTiming(0, { duration: time * 0.3 })));
  }, [t, fade, time]);
  const style = useAnimatedStyle(() => particleStyle(t, fade, start, end));
  return (
    <Animated.View
      style={[
        { position: 'absolute', left: 28 - size / 2, top: 16 - size / 2, width: size, height: size, borderRadius: size / 2, backgroundColor: color },
        style,
      ]}
    />
  );
}

function particleStyle(t: SharedValue<number>, fade: SharedValue<number>, start: readonly [number, number], end: readonly [number, number]) {
  'worklet';
  const x = start[0] + (end[0] - start[0]) * t.value;
  const y = start[1] + (end[1] - start[1]) * t.value;
  return { opacity: fade.value, transform: [{ translateX: x }, { translateY: y }, { scale: fade.value }] };
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 12, alignItems: 'center' },
  bar: {
    width: '100%',
    maxWidth: 456,
    height: TAB_BAR_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    borderRadius: 26,
    borderWidth: StyleSheet.hairlineWidth * 2,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 15,
    shadowOffset: { width: 0, height: 10 },
    elevation: 12,
  },
  tab: { flex: 1, minWidth: 0, alignItems: 'center', gap: 2 },
  iconWrap: { width: 56, height: 32, alignItems: 'center', justifyContent: 'center' },
  pill: { ...StyleSheet.absoluteFill, borderRadius: 999 },
  label: { fontSize: 11 },
  fab: {
    width: 56,
    height: 56,
    borderRadius: 28,
    marginTop: -30,
    marginHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOpacity: 0.45,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  fabPlus: { fontSize: 30, lineHeight: 34, fontWeight: '400', marginTop: -2 },
});
