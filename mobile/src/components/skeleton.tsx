// Grey placeholder shapes with a light sweeping across them, shown while a screen's data loads.
import { useEffect, useState } from 'react';
import { View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { Gradient } from '@/components/hero';
import { Card, Row } from '@/components/ui';
import { RADIUS, useColors } from '@/lib/theme';

type SkeletonProps = { width?: DimensionValue; height: DimensionValue; radius?: number; style?: StyleProp<ViewStyle> };

export function Skeleton({ width = '100%', height, radius = 10, style }: SkeletonProps) {
  const c = useColors();
  const reduced = useReducedMotion();
  const [w, setW] = useState(0);
  const sweep = useSharedValue(0);

  useEffect(() => {
    if (reduced || !w) return;
    sweep.set(0);
    sweep.set(withRepeat(withTiming(1, { duration: 1300, easing: Easing.inOut(Easing.ease) }), -1, false));
  }, [reduced, w, sweep]);

  const band = Math.max(60, w * 0.6);
  const bandStyle = useAnimatedStyle(() => ({ transform: [{ translateX: -band + sweep.get() * (w + band) }] }));
  const shine = c.dark ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.65)';

  return (
    <View
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
      style={[{ width, height, borderRadius: radius, backgroundColor: c.soft, overflow: 'hidden' }, style]}>
      {!reduced && w > 0 && (
        <Animated.View style={[{ position: 'absolute', top: 0, bottom: 0, left: 0, width: band }, bandStyle]}>
          <Gradient stops={[[0, 'rgba(255,255,255,0)'], [0.5, shine], [1, 'rgba(255,255,255,0)']]} />
        </Animated.View>
      )}
    </View>
  );
}

// The home screen's cards while today's numbers load
export function HomeSkeleton() {
  return (
    <View style={{ gap: 16 }} accessibilityLabel="Loading" accessibilityRole="progressbar">
      <Card style={{ padding: 22 }}>
        <Row between>
          <View style={{ gap: 10 }}>
            <Skeleton width={120} height={44} />
            <Skeleton width={100} height={14} />
            <Skeleton width={150} height={12} />
          </View>
          <Skeleton width={110} height={110} radius={55} />
        </Row>
      </Card>
      <Skeleton height={160} radius={RADIUS} />
      <Row style={{ gap: 10 }}>
        {[0, 1, 2].map((i) => (
          <Card key={i} style={{ flex: 1, paddingVertical: 14, paddingHorizontal: 12, gap: 8 }}>
            <Skeleton width={48} height={18} />
            <Skeleton width={70} height={12} />
            <Skeleton width={64} height={64} radius={32} style={{ marginTop: 4 }} />
          </Card>
        ))}
      </Row>
      <Card>
        <Row>
          <Skeleton width={64} height={84} radius={14} />
          <View style={{ flex: 1, gap: 10 }}>
            <Skeleton width={70} height={12} />
            <Skeleton width={120} height={26} />
            <Skeleton width={140} height={34} radius={17} />
          </View>
        </Row>
      </Card>
      <Skeleton width={160} height={22} style={{ marginTop: 6 }} />
      {[0, 1].map((i) => <FoodRowSkeleton key={i} />)}
    </View>
  );
}

function FoodRowSkeleton() {
  return (
    <Card style={{ flexDirection: 'row', gap: 12, padding: 10, alignItems: 'center' }}>
      <Skeleton width={72} height={72} radius={14} />
      <View style={{ flex: 1, gap: 8 }}>
        <Skeleton width="70%" height={14} />
        <Skeleton width="40%" height={14} />
        <Skeleton width="60%" height={12} />
      </View>
    </Card>
  );
}
