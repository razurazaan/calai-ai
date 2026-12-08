// Water tracker: a glass that fills up as the user taps "+250 ml".
import { useEffect, useId } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { ClipPath, Defs, Path, Rect } from 'react-native-svg';

import { useCountUp } from '@/components/count-up';
import { Card, Row, Txt } from '@/components/ui';
import { useColors } from '@/lib/theme';

export const GLASS_ML = 250;
const AnimatedPath = Animated.createAnimatedComponent(Path);

// Glass outline in a 64 x 84 box; the water fills between TOP and BOTTOM
const GLASS = 'M6 4 H58 L51.5 77 Q51 81 47 81 H17 Q13 81 12.5 77 Z';
const TOP = 10;
const BOTTOM = 81;

// The water's surface: a sine wave at `level` (0..1), shifted by `phase`
function wave(level: number, phase: number, amp: number) {
  'worklet';
  const y0 = BOTTOM - level * (BOTTOM - TOP);
  const a = level <= 0 ? 0 : amp;
  let d = `M0 ${y0 + a * Math.sin(phase)}`;
  for (let x = 4; x <= 64; x += 4) d += ` L${x} ${y0 + a * Math.sin(phase + (x / 64) * Math.PI * 2)}`;
  return `${d} L64 90 L0 90 Z`;
}

function Glass({ pct }: { pct: number }) {
  const c = useColors();
  const id = 'glass' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const reduced = useReducedMotion();
  const level = useSharedValue(0);
  const phase = useSharedValue(0);

  useEffect(() => {
    level.set(withTiming(pct, { duration: 800, easing: Easing.out(Easing.cubic) }));
  }, [pct, level]);
  useEffect(() => {
    if (reduced) return;
    phase.set(withRepeat(withTiming(Math.PI * 2, { duration: 2400, easing: Easing.linear }), -1, false));
  }, [reduced, phase]);

  const back = useAnimatedProps(() => ({ d: wave(level.get(), phase.get() + 1.6, 2.2) }));
  const front = useAnimatedProps(() => ({ d: wave(level.get(), phase.get(), 2.8) }));

  return (
    <Svg width={64} height={84} viewBox="0 0 64 84">
      <Defs>
        <ClipPath id={id}>
          <Path d={GLASS} />
        </ClipPath>
      </Defs>
      <Path d={GLASS} fill={c.dark ? 'rgba(255,255,255,0.04)' : 'rgba(59,158,255,0.06)'} />
      <AnimatedPath clipPath={`url(#${id})`} fill={c.water2} opacity={0.55} animatedProps={back} />
      <AnimatedPath clipPath={`url(#${id})`} fill={c.water} animatedProps={front} />
      <Rect x={13} y={12} width={4} height={56} rx={2} fill="#fff" opacity={0.35} clipPath={`url(#${id})`} />
      <Path d={GLASS} fill="none" stroke={c.dark ? 'rgba(255,255,255,0.25)' : 'rgba(59,158,255,0.45)'} strokeWidth={2} strokeLinejoin="round" />
    </Svg>
  );
}

type Props = { ml: number; goal: number; isToday: boolean; onAdd: (ml: number) => void };

export function WaterCard({ ml, goal, isToday, onAdd }: Props) {
  const c = useColors();
  const shown = useCountUp(ml);
  const pct = goal > 0 ? Math.min(1, ml / goal) : 0;
  const done = goal > 0 && ml >= goal;
  const glasses = Math.round(ml / GLASS_ML);

  return (
    <Card style={{ paddingVertical: 16 }}>
      <Row style={{ gap: 16 }}>
        <Glass pct={pct} />
        <View style={{ flex: 1, gap: 2 }}>
          <Txt bold color={c.water} style={{ fontSize: 13 }}>💧 {isToday ? 'Water today' : 'Water'}</Txt>
          <Txt style={{ fontSize: 26, fontWeight: '800', letterSpacing: -0.8 }}>
            {shown.toLocaleString()} <Txt variant="small" muted>ml</Txt>
          </Txt>
          <Txt variant="small" bold={done} color={done ? c.good : c.muted}>
            {done ? 'Goal reached 🎉' : `of ${goal.toLocaleString()} ml · ${glasses} ${glasses === 1 ? 'glass' : 'glasses'}`}
          </Txt>
          <Row style={{ gap: 8, marginTop: 8 }}>
            <Pressable
              onPress={() => onAdd(-GLASS_ML)}
              disabled={ml <= 0}
              accessibilityRole="button"
              accessibilityLabel={`Remove ${GLASS_ML} ml`}
              hitSlop={6}
              style={({ pressed }) => [
                styles.minus,
                { backgroundColor: c.soft, opacity: ml <= 0 ? 0.4 : 1, transform: [{ scale: pressed ? 0.92 : 1 }] },
              ]}>
              <Txt bold style={{ fontSize: 18, lineHeight: 20 }}>−</Txt>
            </Pressable>
            <Pressable
              onPress={() => onAdd(GLASS_ML)}
              accessibilityRole="button"
              accessibilityLabel={`Add ${GLASS_ML} ml of water`}
              style={({ pressed }) => [styles.add, { backgroundColor: c.water, transform: [{ scale: pressed ? 0.95 : 1 }] }]}>
              <Txt bold color="#fff" style={{ fontSize: 14 }}>+ {GLASS_ML} ml</Txt>
            </Pressable>
          </Row>
        </View>
      </Row>
    </Card>
  );
}

const styles = StyleSheet.create({
  minus: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  add: { height: 36, paddingHorizontal: 16, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
});
