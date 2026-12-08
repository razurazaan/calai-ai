import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useId, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop, Text as SvgText } from 'react-native-svg';

import { useCountUp } from '@/components/count-up';
import { Gradient, rgba } from '@/components/hero';
import { Skeleton } from '@/components/skeleton';
import { Bar, Button, Card, ErrorText, Input, Row, Screen, Segmented, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth, useUser } from '@/lib/auth';
import type { StepDay } from '@/lib/steps';
import { RADIUS, shadow, useColors, useTabBarSpace, type Palette } from '@/lib/theme';
import type { Badge, Nutrition, User } from '@/lib/types';
import { addDays, dateStr, parseDate } from '@/lib/utils';

type Week = { days: Record<string, Nutrition>; steps: Record<string, StepDay> };
type Achievements = { badges: Badge[]; unlocked: number; total: number };

export default function Progress() {
  const user = useUser();
  const { setUser } = useAuth();
  const router = useRouter();
  const c = useColors();
  const bottom = useTabBarSpace();
  const today = dateStr();
  const [range, setRange] = useState<7 | 30>(7);
  const [days, setDays] = useState<Record<string, Nutrition>>({});
  const [week, setWeek] = useState<Week | null>(null);
  const [achievements, setAchievements] = useState<Achievements | null>(null);
  const [kg, setKg] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useFocusEffect(
    useCallback(() => {
      api<{ days: Record<string, Nutrition> }>(`/logs/summary?from=${addDays(today, -(range - 1))}&to=${today}`)
        .then((r) => setDays(r.days))
        .catch((e) => setError(e.message));
    }, [range, today])
  );

  // This week's summary and the badges: refreshed each time the tab is shown
  useFocusEffect(
    useCallback(() => {
      const from = addDays(today, -6);
      Promise.all([
        api<{ days: Record<string, Nutrition> }>(`/logs/summary?from=${from}&to=${today}`),
        api<{ days: Record<string, StepDay> }>(`/steps?from=${from}&to=${today}`).catch(() => ({ days: {} })),
      ])
        .then(([s, st]) => setWeek({ days: s.days, steps: st.days }))
        .catch((e) => setError(e.message));
      api<Achievements>('/stats/achievements')
        .then(setAchievements)
        .catch(() => {}); // the rest of the screen still works without badges
    }, [today])
  );

  async function logWeight() {
    setBusy(true);
    setError('');
    try {
      setUser(await api<User>('/auth/weight', { method: 'POST', body: { kg: Number(kg.replace(',', '.')), date: today } }));
      setKg('');
      api<Achievements>('/stats/achievements').then(setAchievements).catch(() => {});
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const { profile, goals, weights } = user;
  const bmi = profile.weightKg && profile.heightCm ? profile.weightKg / (profile.heightCm / 100) ** 2 : null;
  const dates = Array.from({ length: range }, (_, i) => addDays(today, -(range - 1 - i)));
  const logged = dates.filter((d) => days[d]?.calories);
  const avg = logged.length ? Math.round(logged.reduce((s, d) => s + days[d].calories, 0) / logged.length) : 0;
  const maxCal = Math.max(goals.calories * 1.3, ...dates.map((d) => days[d]?.calories || 0));
  const gap = range === 7 ? 10 : 3;

  return (
    <Screen bottomInset={bottom} contentStyle={{ gap: 16 }}>
      <Txt variant="h1">Progress</Txt>
      <ErrorText>{error}</ErrorText>

      {week ? <WeeklySummary week={week} goal={goals.calories} today={today} /> : <Skeleton height={176} radius={RADIUS} />}

      <Row style={{ gap: 10, alignItems: 'stretch' }}>
        <Card style={{ flex: 1 }}>
          <Txt variant="small" muted>Current weight</Txt>
          <Txt style={{ fontSize: 26, fontWeight: '800' }}>
            {profile.weightKg ?? '–'} <Txt variant="small" muted>kg</Txt>
          </Txt>
          {!!profile.targetWeightKg && <Txt variant="small" muted>Goal: {profile.targetWeightKg} kg</Txt>}
        </Card>
        <Card style={{ flex: 1 }}>
          <Txt variant="small" muted>BMI</Txt>
          <Txt style={{ fontSize: 26, fontWeight: '800' }}>{bmi ? bmi.toFixed(1) : '–'}</Txt>
          {bmi && <Txt variant="small" color={bmiColor(c, bmi)}>{bmiLabel(bmi)}</Txt>}
        </Card>
      </Row>

      <WeightGoal user={user} onSetTarget={() => router.navigate('/settings')} />

      <Card style={{ gap: 12 }}>
        <Txt variant="h3">Weight</Txt>
        <WeightChart weights={weights} target={profile.targetWeightKg} />
        <Row>
          <Input
            style={{ flex: 1 }}
            keyboardType="decimal-pad"
            placeholder="Today's weight (kg)"
            value={kg}
            onChangeText={setKg}
            returnKeyType="done"
            onSubmitEditing={() => kg && logWeight()}
          />
          <Button title="Log" small disabled={!kg} busy={busy} onPress={logWeight} style={{ height: 52 }} />
        </Row>
      </Card>

      <Card style={{ gap: 12 }}>
        <Row between>
          <Txt variant="h3">Calories</Txt>
          <Segmented
            style={{ width: 150 }}
            options={[
              { value: 7, label: '7d' },
              { value: 30, label: '30d' },
            ]}
            value={range}
            onChange={setRange}
          />
        </Row>
        <Txt variant="small" muted>Average {avg} kcal on logged days · goal {goals.calories}</Txt>
        <View style={{ height: 160, flexDirection: 'row', alignItems: 'flex-end', gap }}>
          <View
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: `${(goals.calories / maxCal) * 100}%`,
              borderTopWidth: 1.5,
              borderStyle: 'dashed',
              borderColor: c.muted,
              opacity: 0.6,
            }}
          />
          {dates.map((d) => {
            const cal = days[d]?.calories || 0;
            return (
              <View
                key={d}
                accessibilityLabel={`${d}: ${cal} kcal`}
                style={{
                  flex: 1,
                  height: `${Math.max(2, (cal / maxCal) * 100)}%`,
                  backgroundColor: cal === 0 ? c.soft : cal > goals.calories * 1.1 ? c.protein : c.primary,
                  borderRadius: range === 7 ? 6 : 3,
                }}
              />
            );
          })}
        </View>
        {range === 7 && (
          <Row style={{ gap }}>
            {dates.map((d) => (
              <Txt key={d} variant="small" muted center style={{ flex: 1 }}>
                {parseDate(d).toLocaleDateString([], { weekday: 'narrow' })}
              </Txt>
            ))}
          </Row>
        )}
      </Card>

      {achievements ? <AchievementsCard data={achievements} /> : <AchievementsSkeleton />}
    </Screen>
  );
}

// 52340 -> "52.3k"; smaller numbers with thousands separators
const compact = (n: number) => (n >= 10_000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k` : n.toLocaleString());
const shortDate = (d: string) => parseDate(d).toLocaleDateString([], { day: 'numeric', month: 'short' });

// ---- This week ----------------------------------------------------------------------------
function WeeklySummary({ week, goal, today }: { week: Week; goal: number; today: string }) {
  const c = useColors();
  const from = addDays(today, -6);
  const dates = Array.from({ length: 7 }, (_, i) => addDays(from, i));
  const logged = dates.filter((d) => (week.days[d]?.calories || 0) > 0);
  const avg = logged.length ? Math.round(logged.reduce((s, d) => s + week.days[d].calories, 0) / logged.length) : 0;
  const totalSteps = dates.reduce((s, d) => s + (week.steps[d]?.steps || 0), 0);
  // Best day: the logged day that ended closest to the calorie goal
  const best = logged.reduce<string | null>(
    (b, d) => (!b || Math.abs(week.days[d].calories - goal) < Math.abs(week.days[b].calories - goal) ? d : b),
    null
  );
  const avgShown = useCountUp(avg);
  const stepsShown = useCountUp(totalSteps);
  const daysShown = useCountUp(logged.length);

  return (
    <View style={[styles.hero, shadow(c), { backgroundColor: c.hero }]}>
      <Gradient diagonal stops={[[0, c.hero], [1, c.hero2]]} style={{ borderRadius: RADIUS }} />
      <Row between>
        <Txt bold color={c.stepLabel} style={{ fontSize: 13 }}>📅 This week</Txt>
        <Txt color="rgba(255,255,255,0.6)" style={{ fontSize: 12 }}>{shortDate(from)} – {shortDate(today)}</Txt>
      </Row>
      <Row style={{ marginTop: 14, gap: 0, alignItems: 'stretch' }}>
        <HeroStat label="Avg calories" value={avg ? avgShown.toLocaleString() : '–'} unit={avg ? 'kcal' : ''} />
        <View style={styles.divider} />
        <HeroStat label="Total steps" value={compact(stepsShown)} />
        <View style={styles.divider} />
        <HeroStat label="Days logged" value={String(daysShown)} unit="/ 7" />
      </Row>
      <View style={styles.best}>
        <Txt color="#fff" style={{ fontSize: 13 }} numberOfLines={2}>
          {best ? (
            <>
              ⭐ <Txt bold color="#fff" style={{ fontSize: 13 }}>Best day: {parseDate(best).toLocaleDateString([], { weekday: 'long' })}</Txt>
              {` · ${week.days[best].calories.toLocaleString()} kcal, closest to your goal`}
            </>
          ) : (
            '⭐ Log your meals to find your best day of the week'
          )}
        </Txt>
      </View>
    </View>
  );
}

function HeroStat({ label, value, unit }: { label: string; value: string; unit?: string }) {
  const c = useColors();
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <Txt color="rgba(255,255,255,0.65)" style={{ fontSize: 12 }}>{label}</Txt>
      <Txt color="#fff" style={{ fontSize: 22, fontWeight: '800', letterSpacing: -0.6 }}>
        {value}
        {!!unit && <Txt color={c.stepLabel} style={{ fontSize: 12, fontWeight: '600' }}> {unit}</Txt>}
      </Txt>
    </View>
  );
}

// ---- Weight goal --------------------------------------------------------------------------
function AnimatedBar({ pct, from, to }: { pct: number; from: string; to: string }) {
  const c = useColors();
  const p = useSharedValue(0);
  useEffect(() => {
    p.set(withTiming(pct, { duration: 900, easing: Easing.out(Easing.cubic) }));
  }, [pct, p]);
  const style = useAnimatedStyle(() => ({ width: `${p.get() * 100}%` }));
  return (
    <View style={[styles.track, { backgroundColor: c.soft }]}>
      <Animated.View style={[{ height: '100%', borderRadius: 6, overflow: 'hidden' }, style]}>
        <Gradient stops={[[0, from], [1, to]]} />
      </Animated.View>
    </View>
  );
}

const kgText = (n: number) => `${Math.round(n * 10) / 10}`;

function WeightGoal({ user, onSetTarget }: { user: User; onSetTarget: () => void }) {
  const c = useColors();
  const { weightKg: current, targetWeightKg: target, goal } = user.profile;
  const first = user.weights[0]?.kg ?? current;
  const allKg = user.weights.map((w) => w.kg);
  const losing = goal === 'lose' ? true : goal === 'gain' ? false : Boolean(target && first && target < first);
  const start =
    current && target && first
      ? losing
        ? first > target
          ? first
          : Math.max(current, ...allKg)
        : first < target
          ? first
          : Math.min(current, ...allKg)
      : first;

  let pct = 0;
  let line = '';
  if (current && target && start) {
    const total = Math.abs(start - target);
    if (total < 0.05) {
      // Keeping a weight: on target within half a kilo
      const off = Math.abs(current - target);
      pct = off <= 0.5 ? 1 : 0;
      line = off <= 0.5 ? `Right on your ${kgText(target)} kg target 🎉` : `${kgText(off)} kg away from ${kgText(target)} kg`;
    } else {
      const moved = losing ? start - current : current - start; // towards the goal; negative = the wrong way
      const toGo = losing ? current - target : target - current;
      pct = toGo <= 0 ? 1 : Math.max(0, Math.min(1, moved / total));
      const movedText = moved >= 0 ? `${kgText(moved)} kg ${losing ? 'lost' : 'gained'}` : `${kgText(-moved)} kg ${losing ? 'up' : 'down'} since you started`;
      line = toGo <= 0 ? `Goal reached! You're at ${kgText(current)} kg 🎉` : `${movedText} · ${kgText(toGo)} kg to go`;
    }
  }
  const pctShown = useCountUp(Math.round(pct * 100));

  if (!current) return null;
  if (!target) {
    return (
      <Card onPress={onSetTarget} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Txt style={{ fontSize: 28 }}>🎯</Txt>
        <View style={{ flex: 1 }}>
          <Txt bold>Set a target weight</Txt>
          <Txt variant="small" muted>Add it in Settings to track your progress here</Txt>
        </View>
        <Txt muted style={{ fontSize: 20 }}>›</Txt>
      </Card>
    );
  }
  return (
    <Card style={{ gap: 10 }}>
      <Row between>
        <Txt variant="h3">🎯 Weight goal</Txt>
        <Txt style={{ fontSize: 22, fontWeight: '800', letterSpacing: -0.5 }} color={pct >= 1 ? c.good : c.text}>{pctShown}%</Txt>
      </Row>
      <AnimatedBar pct={pct} from={c.good} to={c.dark ? '#7ee0a6' : '#5fd08e'} />
      <Txt bold style={{ fontSize: 15 }}>{line}</Txt>
      <Row between>
        <Txt variant="small" muted>Start {kgText(start ?? current)} kg</Txt>
        <Txt variant="small" muted>Goal {kgText(target)} kg</Txt>
      </Row>
    </Card>
  );
}

// ---- Weight chart -------------------------------------------------------------------------
function WeightChart({ weights, target }: { weights: User['weights']; target?: number }) {
  const c = useColors();
  const id = 'wg' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const [W, setW] = useState(0);
  const pts = weights.slice(-30);
  if (pts.length < 2) return <Txt variant="small" muted>Log your weight on a few days to see the trend.</Txt>;

  const H = 130, pad = 10, top = 18;
  const vals = pts.map((p) => p.kg);
  const all = target ? [...vals, target] : vals;
  const min = Math.min(...all) - 0.5;
  const max = Math.max(...all) + 0.5;
  const x = (i: number) => pad + (i / (pts.length - 1)) * (W - pad * 2);
  const y = (v: number) => top + (1 - (v - min) / (max - min)) * (H - top - pad);
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i)},${y(p.kg)}`).join(' ');
  const area = `${line} L${x(pts.length - 1)},${H} L${x(0)},${H} Z`;
  const diff = vals[vals.length - 1] - vals[0];
  const ty = target ? y(target) : 0;

  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ gap: 6 }}>
      {W > 0 && (
        <Svg width={W} height={H}>
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={c.icon} stopOpacity={c.dark ? 0.35 : 0.25} />
              <Stop offset="1" stopColor={c.icon} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Path d={area} fill={`url(#${id})`} />
          {!!target && (
            <>
              <Line x1={pad} x2={W - pad} y1={ty} y2={ty} stroke={c.good} strokeWidth={1.5} strokeDasharray="3 5" strokeLinecap="round" />
              <SvgText x={W - pad} y={ty < top + 2 ? ty + 14 : ty - 6} textAnchor="end" fontSize={11} fontWeight="700" fill={c.good}>
                Goal {target} kg
              </SvgText>
            </>
          )}
          <Path d={line} fill="none" stroke={c.icon} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
          {pts.map((p, i) => {
            const last = i === pts.length - 1;
            return (
              <Circle key={p.date} cx={x(i)} cy={y(p.kg)} r={last ? 5 : 3} fill={c.icon} stroke={last ? c.card : 'none'} strokeWidth={last ? 2.5 : 0} />
            );
          })}
        </Svg>
      )}
      <Txt variant="small" muted>
        {diff === 0 ? 'No change' : `${diff > 0 ? '+' : ''}${diff.toFixed(1)} kg`} since {shortDate(pts[0].date)}
      </Txt>
    </View>
  );
}

// ---- Achievements -------------------------------------------------------------------------
const badgeNum = (n: number) => (n >= 1000 ? `${Math.round(n / 100) / 10}k` : String(n));

function AchievementsCard({ data }: { data: Achievements }) {
  const c = useColors();
  const [selected, setSelected] = useState<string | null>(null);
  const sel = data.badges.find((b) => b.id === selected);
  return (
    <Card style={{ gap: 12 }}>
      <Row between>
        <Txt variant="h3">🏅 Achievements</Txt>
        <Txt variant="small" muted bold>{data.unlocked} of {data.total}</Txt>
      </Row>
      <View style={styles.grid}>
        {data.badges.map((b) => (
          <BadgeTile key={b.id} b={b} c={c} active={b.id === selected} onPress={() => setSelected(b.id === selected ? null : b.id)} />
        ))}
      </View>
      {sel ? (
        <View style={[styles.detail, { backgroundColor: c.soft }]}>
          <Txt style={{ fontSize: 26 }}>{sel.emoji}</Txt>
          <View style={{ flex: 1 }}>
            <Txt bold>{sel.title}</Txt>
            <Txt variant="small" muted>{sel.desc}</Txt>
          </View>
          <Txt variant="small" bold color={sel.unlocked ? c.good : c.muted}>
            {sel.unlocked ? 'Earned ✓' : `${badgeNum(sel.value)} / ${badgeNum(sel.target)}`}
          </Txt>
        </View>
      ) : (
        <Txt variant="small" muted center>Tap a badge to see how to earn it</Txt>
      )}
    </Card>
  );
}

function BadgeTile({ b, c, active, onPress }: { b: Badge; c: Palette; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${b.title}. ${b.desc}. ${b.unlocked ? 'Earned' : `${b.value} of ${b.target}`}`}
      style={({ pressed }) => [
        styles.tile,
        {
          backgroundColor: b.unlocked ? rgba(c.carbs, c.dark ? 0.16 : 0.13) : c.soft,
          borderColor: active ? (b.unlocked ? c.carbs : c.muted) : 'transparent',
          transform: [{ scale: pressed ? 0.96 : 1 }],
        },
      ]}>
      <Txt style={{ fontSize: 30, opacity: b.unlocked ? 1 : 0.3 }}>{b.emoji}</Txt>
      <Txt bold center numberOfLines={1} style={{ fontSize: 12 }} color={b.unlocked ? c.text : c.muted}>{b.title}</Txt>
      {b.unlocked ? (
        <Txt bold color={c.carbs} style={{ fontSize: 11 }}>Earned</Txt>
      ) : (
        <View style={{ width: '100%', gap: 3, alignItems: 'center' }}>
          <Bar pct={(b.value / b.target) * 100} color={c.muted} style={{ height: 4, width: '80%', backgroundColor: c.line }} />
          <Txt muted style={{ fontSize: 10.5 }}>{badgeNum(b.value)}/{badgeNum(b.target)}</Txt>
        </View>
      )}
      {!b.unlocked && <Txt style={styles.lock}>🔒</Txt>}
    </Pressable>
  );
}

function AchievementsSkeleton() {
  return (
    <Card style={{ gap: 12 }}>
      <Row between>
        <Skeleton width={140} height={18} />
        <Skeleton width={50} height={14} />
      </Row>
      <View style={styles.grid}>
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} width="30%" height={98} radius={16} style={{ flexGrow: 1 }} />
        ))}
      </View>
    </Card>
  );
}

const bmiLabel = (b: number) => (b < 18.5 ? 'Underweight' : b < 25 ? 'Healthy' : b < 30 ? 'Overweight' : 'Obese');
const bmiColor = (c: Palette, b: number) => (b < 18.5 ? c.fat : b < 25 ? c.good : b < 30 ? c.carbs : c.protein);

const styles = StyleSheet.create({
  hero: { borderRadius: RADIUS, padding: 20, overflow: 'hidden' },
  divider: { width: 1, backgroundColor: 'rgba(255,255,255,0.14)', marginHorizontal: 12 },
  best: { marginTop: 16, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.1)' },
  track: { height: 12, borderRadius: 6, overflow: 'hidden' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: {
    flexBasis: '30%',
    flexGrow: 1,
    alignItems: 'center',
    gap: 4,
    paddingVertical: 12,
    paddingHorizontal: 6,
    borderRadius: 16,
    borderWidth: 1.5,
  },
  lock: { position: 'absolute', top: 6, right: 7, fontSize: 10, opacity: 0.6 },
  detail: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 14 },
});
