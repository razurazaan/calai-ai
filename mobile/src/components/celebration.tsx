// "Goal reached!" moments: confetti falling over the screen and a card sliding in at the top.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  FadeInUp,
  FadeOutUp,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Txt } from '@/components/ui';
import type { Moment } from '@/lib/celebrate';
import { haptic } from '@/lib/haptics';
import { shadow, useColors } from '@/lib/theme';

const PIECES = 44;
const SHOW_MS = 3400;

// Small seeded random number generator (mulberry32): the same seed always gives the same confetti
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hash = (s: string) => [...s].reduce((h, ch) => (Math.imul(h, 31) + ch.charCodeAt(0)) | 0, 7);

type Piece = { x: number; w: number; h: number; color: string; round: boolean; delay: number; duration: number; drift: number; spin: number };

function ConfettiPiece({ p, height }: { p: Piece; height: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(withDelay(p.delay, withTiming(1, { duration: p.duration, easing: Easing.bezier(0.3, 0.1, 0.6, 1) })));
  }, [p, t]);
  const style = useAnimatedStyle(() => {
    const v = t.get();
    return {
      opacity: v < 0.8 ? 1 : (1 - v) / 0.2,
      transform: [
        { translateX: p.x + p.drift * v + Math.sin(v * Math.PI * 4) * 12 },
        { translateY: -24 + v * (height + 48) },
        { rotate: `${p.spin * v}deg` },
      ],
    };
  });
  return (
    <Animated.View
      style={[
        { position: 'absolute', top: 0, left: 0, width: p.w, height: p.h, backgroundColor: p.color, borderRadius: p.round ? p.w / 2 : 2 },
        style,
      ]}
    />
  );
}

export function Confetti({ seed }: { seed: number }) {
  const c = useColors();
  const { width, height } = useWindowDimensions();
  const pieces = useMemo<Piece[]>(() => {
    const colors = [c.protein, c.carbs, c.fat, c.good, c.water, c.sun, c.avatarFrom];
    const random = seeded(seed);
    return Array.from({ length: PIECES }, (_, i) => {
      const round = random() < 0.3;
      const w = 6 + random() * 5;
      return {
        x: random() * width,
        w,
        h: round ? w : w + 4 + random() * 6,
        color: colors[i % colors.length],
        round,
        delay: random() * 500,
        duration: 2000 + random() * 1300,
        drift: (random() - 0.5) * 140,
        spin: (random() < 0.5 ? -1 : 1) * (300 + random() * 500),
      };
    });
  }, [c, width, seed]);
  return (
    <View style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }]}>
      {pieces.map((p, i) => <ConfettiPiece key={i} p={p} height={height} />)}
    </View>
  );
}

function Toast({ moment, onDismiss }: { moment: Moment; onDismiss: () => void }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  return (
    <Animated.View
      entering={FadeInUp.springify().damping(14)}
      exiting={FadeOutUp.duration(250)}
      style={[styles.toastWrap, { top: insets.top + 8 }]}>
      <Pressable
        onPress={onDismiss}
        accessibilityRole="alert"
        accessibilityLabel={`${moment.title} ${moment.subtitle}`}
        style={[styles.toast, shadow(c), { backgroundColor: c.card, borderColor: c.line }]}>
        <View style={[styles.emoji, { backgroundColor: c.soft }]}>
          <Txt style={{ fontSize: 26 }}>{moment.emoji}</Txt>
        </View>
        <View style={{ flex: 1 }}>
          <Txt bold style={{ fontSize: 16 }}>{moment.title}</Txt>
          <Txt variant="small" muted>{moment.subtitle}</Txt>
        </View>
      </Pressable>
    </Animated.View>
  );
}

// Queue of moments to celebrate, shown one at a time. Render `node` on top of the screen.
export function useCelebrations() {
  const reduced = useReducedMotion();
  const [queue, setQueue] = useState<Moment[]>([]);
  const current = queue[0];
  const next = useCallback(() => setQueue((q) => q.slice(1)), []);

  useEffect(() => {
    if (!current) return;
    haptic.success();
    const t = setTimeout(next, SHOW_MS);
    return () => clearTimeout(t);
  }, [current, next]);

  const celebrate = useCallback((moments: Moment[]) => {
    if (moments.length) setQueue((q) => [...q, ...moments]);
  }, []);

  const node = current ? (
    <View key={current.key} style={[StyleSheet.absoluteFill, { pointerEvents: 'box-none', zIndex: 50 }]}>
      {!reduced && <Confetti seed={hash(current.key)} />}
      <Toast moment={current} onDismiss={next} />
    </View>
  ) : null;

  return { celebrate, node };
}

const styles = StyleSheet.create({
  toastWrap: { position: 'absolute', left: 16, right: 16, alignItems: 'center' },
  toast: {
    width: '100%',
    maxWidth: 488,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    paddingRight: 16,
    borderRadius: 20,
    borderWidth: 1,
    elevation: 6,
  },
  emoji: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
});
