// Daily steps card (the web client's StepsCard): numbers on the left, an illustrated trail on the
// right whose footprints light up as the day's steps grow. Tapping it opens the steps sheet.
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Ellipse, Line, Path } from 'react-native-svg';

import { useCountUp } from '@/components/count-up';
import { Fill, Gradient, rgba } from '@/components/hero';
import { Sheet } from '@/components/sheet';
import { Button, Card, ErrorText, Field, Input, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { fmtSteps, stepStats, type StepDay } from '@/lib/steps';
import { RADIUS, shadow, useColors, type Palette } from '@/lib/theme';
import type { Profile } from '@/lib/types';
import { parseDate } from '@/lib/utils';

// Footprints along the trail, from the bottom-left to the flag
const PRINTS = [
  [86, 151, -1], [99, 145, 1], [110, 139, -1], [122, 134, 1],
  [135, 130, -1], [150, 126, 1], [165, 120, -1], [179, 114, 1],
] as const;

function TrailScene({ pct, done, c }: { pct: number; done: boolean; c: Palette }) {
  const lit = pct > 0 ? Math.max(1, Math.floor(pct * PRINTS.length)) : 0;
  return (
    <Fill style={styles.sceneBox}>
      <Svg style={styles.scene} viewBox="0 0 220 160" preserveAspectRatio="xMaxYMax slice">
        {[[118, 22], [168, 14], [206, 34], [140, 50], [96, 40]].map(([x, y]) => (
          <Circle key={x} cx={x} cy={y} r={1.1} fill="#fff" opacity={0.5} />
        ))}
        <Circle cx={170} cy={52} r={32} fill={c.sun} opacity={0.1} />
        <Circle cx={170} cy={52} r={22} fill={c.sun} opacity={0.16} />
        <Circle cx={170} cy={52} r={14} fill={c.sun} />
        <Path d="M40 116 C90 80 138 88 172 100 S210 90 220 86 V160 H40 Z" fill={c.hillFar} />
        <Path d="M146 100 l7 -19 l7 19 z M135 104 l6 -14 l6 14 z M206 92 l5 -13 l5 13 z" fill={c.tree} />
        <Path d="M0 160 V138 C50 120 92 126 132 117 S200 110 220 118 V160 Z" fill={c.hillNear} />
        <Path d="M0 160 V152 C60 142 120 150 220 140 V160 Z" fill={c.hillFront} opacity={0.6} />
        <Path
          d="M70 160 C100 147 96 137 128 131 S176 121 196 109"
          fill="none" stroke="#fff" strokeOpacity={0.3} strokeWidth={2} strokeLinecap="round" strokeDasharray="0.5 6"
        />
        {PRINTS.map(([x, y, side], i) => (
          <Ellipse
            key={i}
            cx={x} cy={y + side * 2.5} rx={2.8} ry={4.6}
            rotation={62} originX={x} originY={y + side * 2.5}
            fill={i < lit ? c.stepAccent : 'rgba(255,255,255,0.28)'}
          />
        ))}
        <Line x1={196} y1={109} x2={196} y2={88} stroke="#e8eef2" strokeWidth={1.6} strokeLinecap="round" />
        <Path d="M196 88 l14 4.5 l-14 4.5 z" fill={done ? c.stepAccent : c.sun} />
      </Svg>
    </Fill>
  );
}

type CardProps = { date: string; today: string; entry?: StepDay; goal: number; profile: Profile; onOpen: () => void };

export function StepsCard({ date, today, entry, goal, profile, onOpen }: CardProps) {
  const c = useColors();
  const steps = entry?.steps || 0;
  const shown = useCountUp(steps);
  const pct = goal > 0 ? Math.min(1, steps / goal) : 0;
  const done = steps >= goal;
  const { km, kcal } = stepStats(steps, profile);

  return (
    <Pressable
      onPress={onOpen}
      accessibilityRole="button"
      accessibilityLabel={`${fmtSteps(steps)} steps ${date === today ? 'today' : 'on this day'}. Open steps`}
      style={({ pressed }) => [styles.card, shadow(c), { backgroundColor: c.hero, transform: [{ scale: pressed ? 0.99 : 1 }] }]}>
      <Gradient diagonal stops={[[0, c.hero], [1, c.hero2]]} style={{ borderRadius: RADIUS }} />
      <TrailScene pct={pct} done={done} c={c} />
      <Gradient stops={[[0, c.hero], [0.36, rgba(c.hero, 0.92)], [0.72, rgba(c.hero, 0)]]} />
      <View style={styles.body}>
        <View style={styles.labelRow}>
          <Txt bold color={c.stepLabel} style={{ fontSize: 13 }}>👟 {date === today ? 'Steps today' : 'Steps'}</Txt>
          {entry?.source === 'manual' && (
            <View style={styles.badge}>
              <Txt bold color="#e8f5ee" style={{ fontSize: 10.5, letterSpacing: 0.3 }}>MANUAL</Txt>
            </View>
          )}
        </View>
        <Txt color="#fff" style={styles.count}>{fmtSteps(shown)}</Txt>
        <Txt bold color={done ? c.stepAccent : 'rgba(255,255,255,0.68)'} style={{ fontSize: 13 }}>
          {done ? 'Goal reached 🎉' : `of ${fmtSteps(goal)} goal`}
        </Txt>
        <View style={styles.bar}>
          <View style={{ width: `${pct * 100}%`, height: '100%', borderRadius: 4, overflow: 'hidden' }}>
            <Gradient stops={[[0, c.stepAccent2], [1, c.stepAccent]]} />
          </View>
        </View>
        <View style={styles.meta}>
          <Txt color="rgba(255,255,255,0.78)" style={{ fontSize: 12 }}>📍 {km} km</Txt>
          <Txt color="rgba(255,255,255,0.78)" style={{ fontSize: 12 }}>🔥 {kcal} kcal</Txt>
        </View>
      </View>
    </Pressable>
  );
}

type SheetProps = {
  visible: boolean;
  date: string;
  today: string;
  weekDays: string[];
  days: Record<string, StepDay>;
  goal: number;
  onChanged: () => Promise<void> | void;
  onClose: () => void;
};

// Bottom sheet: last 7 days and manual entry
export function StepsSheet(props: SheetProps) {
  return (
    <Sheet visible={props.visible} onClose={props.onClose}>
      {/* Mounted only while open, so the form starts from the saved count each time */}
      {props.visible && <StepsForm {...props} />}
    </Sheet>
  );
}

function StepsForm({ date, today, weekDays, days, goal, onChanged, onClose }: SheetProps) {
  const c = useColors();
  const entry = days[date];
  const [value, setValue] = useState(entry?.steps ? String(entry.steps) : '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const label =
    date === today ? 'today' : parseDate(date).toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'short' });
  const max = Math.max(goal, ...weekDays.map((d) => days[d]?.steps || 0));

  async function save() {
    const n = Number(value);
    if (value.trim() === '' || !Number.isFinite(n) || n < 0) return setError('Enter a step count');
    setBusy(true);
    setError('');
    try {
      await api(`/steps/${date}`, { method: 'PUT', body: { steps: Math.round(n) } });
      await onChanged();
      onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Txt variant="h2">👟 Steps</Txt>

      <Card>
        <View style={styles.week}>
          {weekDays.map((d) => {
            const s = days[d]?.steps || 0;
            const active = d === date;
            return (
              <View key={d} style={styles.weekDay}>
                <View style={[styles.track, { backgroundColor: c.soft }, active && { borderWidth: 2, borderColor: c.line }]}>
                  <View
                    style={{
                      width: '100%',
                      height: `${max > 0 ? (s / max) * 100 : 0}%`,
                      borderRadius: 8,
                      backgroundColor: s >= goal ? c.good : c.stepBar,
                    }}
                  />
                </View>
                <Txt variant="small" bold={active} color={active ? c.text : c.muted} style={{ fontSize: 12 }}>
                  {parseDate(d).toLocaleDateString([], { weekday: 'narrow' })}
                </Txt>
              </View>
            );
          })}
        </View>
        <Txt variant="small" muted center style={{ marginTop: 8 }}>Last 7 days · goal {fmtSteps(goal)}</Txt>
      </Card>

      <ErrorText>{error}</ErrorText>

      <Card style={{ gap: 10 }}>
        <Field label={`Steps ${label}`}>
          <Input keyboardType="number-pad" placeholder="e.g. 6500" value={value} onChangeText={setValue} />
        </Field>
        <Button title="Save steps" busy={busy} onPress={save} />
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  card: { minHeight: 160, borderRadius: RADIUS, overflow: 'hidden', paddingVertical: 20, paddingHorizontal: 22, justifyContent: 'center' },
  // the scene sits in the bottom-right 64% of the card (see Fill for why it's wrapped)
  sceneBox: { alignItems: 'flex-end', justifyContent: 'flex-end' },
  scene: { width: '64%', height: '100%' },
  body: { maxWidth: '60%', gap: 2 },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  badge: { paddingVertical: 2, paddingHorizontal: 8, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.14)' },
  count: { fontSize: 40, fontWeight: '800', letterSpacing: -1.5, lineHeight: 46, fontVariant: ['tabular-nums'] },
  bar: { height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.14)', overflow: 'hidden', marginTop: 12 },
  meta: { flexDirection: 'row', gap: 14, marginTop: 10 },
  week: { flexDirection: 'row', gap: 8 },
  weekDay: { flex: 1, alignItems: 'center', gap: 6 },
  track: { width: '100%', maxWidth: 26, height: 90, borderRadius: 8, justifyContent: 'flex-end', overflow: 'hidden' },
});
