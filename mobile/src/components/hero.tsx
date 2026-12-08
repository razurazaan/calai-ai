import { Image } from 'expo-image';
import { useId, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import type { MuscleGroup } from '@/lib/fitness';

// '#0f2a3d' -> 'rgba(15,42,61,a)'
export function rgba(hex: string, a: number) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `rgba(${r},${g},${b},${a})`;
}

// Covers the parent's whole box, padding included. Percentage sizes inside it are measured against
// that full box. (Directly on an absolutely positioned child of a padded card, React Native measures
// them inside the padding, which left the cards' fade and photo short of the right edge.)
export function Fill({ children, style }: { children?: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }, style]}>{children}</View>;
}

// react-native-svg replaces a gradient stop colour's own alpha with `stopOpacity` (default 1), so an
// rgba() colour would come out fully opaque. Split the alpha off and pass it as `stopOpacity` instead.
function splitAlpha(color: string): [string, number] {
  const m = /^rgba\(([^,]+),([^,]+),([^,]+),([^)]+)\)$/.exec(color.replace(/\s/g, ''));
  return m ? [`rgb(${m[1]},${m[2]},${m[3]})`, Number(m[4])] : [color, 1];
}

// A gradient filling its parent. `stops` are [offset 0..1, color]. Horizontal by default.
export function Gradient({
  stops,
  vertical,
  diagonal,
  style,
}: {
  stops: [number, string][];
  vertical?: boolean;
  diagonal?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const id = 'g' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const [x2, y2] = diagonal ? ['1', '1'] : vertical ? ['0', '1'] : ['1', '0'];
  return (
    <Fill style={style}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2={x2} y2={y2}>
            {stops.map(([offset, color], i) => {
              const [stopColor, stopOpacity] = splitAlpha(color);
              return <Stop key={i} offset={offset} stopColor={stopColor} stopOpacity={stopOpacity} />;
            })}
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </Fill>
  );
}

// CSS background-position word or percentage -> percentage string for expo-image
const pct = (v: string | undefined, axis: 'x' | 'y') => {
  if (!v || v === 'center') return '50%';
  if (v === (axis === 'x' ? 'left' : 'top')) return '0%';
  if (v === (axis === 'x' ? 'right' : 'bottom')) return '100%';
  return v;
};

// A muscle group's photo, framed like the website's CSS background ("center 30%", size "72% auto")
export function GroupPhoto({ image }: { image: NonNullable<MuscleGroup['image']> }) {
  const [px, py] = (image.position ?? 'center').split(/\s+/);
  const x = pct(px, 'x') as `${number}%`;
  const y = pct(py ?? 'center', 'y') as `${number}%`;
  const photo = <Image source={image.src} style={{ flex: 1 }} contentFit="cover" contentPosition={{ left: x, top: y }} transition={150} />;

  // `size: "72% auto"`: the photo is 72% of the card wide, on the side `position` names
  const width = image.size?.split(/\s+/)[0];
  if (!width?.endsWith('%')) return <Fill>{photo}</Fill>;
  const side = px === 'right' ? { right: 0 } : px === 'left' ? { left: 0 } : { left: `${(100 - parseFloat(width)) / 2}%` as const };
  return (
    <Fill>
      <View style={{ position: 'absolute', top: 0, bottom: 0, width: width as `${number}%`, ...side }}>{photo}</View>
    </Fill>
  );
}
