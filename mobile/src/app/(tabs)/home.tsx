import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useCelebrations } from '@/components/celebration';
import { useCountUp } from '@/components/count-up';
import { FoodEditor } from '@/components/food-editor';
import { HomeHeader } from '@/components/home-header';
import { Ring } from '@/components/ring';
import { Sheet } from '@/components/sheet';
import { HomeSkeleton } from '@/components/skeleton';
import { StepsCard, StepsSheet } from '@/components/steps-card';
import { Card, Dot, ErrorText, Row, Screen, Txt } from '@/components/ui';
import { WaterCard } from '@/components/water-card';
import { api } from '@/lib/api';
import { useUser } from '@/lib/auth';
import { claimMoments, STREAK_MILESTONES, type Moment } from '@/lib/celebrate';
import { haptic } from '@/lib/haptics';
import { setSelectedDate } from '@/lib/selected-date';
import { fmtSteps, type StepDay } from '@/lib/steps';
import { shadow, useColors, useTabBarSpace, type Palette } from '@/lib/theme';
import type { FoodLog, MacroKey, Nutrition } from '@/lib/types';
import { addDays, dateStr, MACROS, parseDate, timeOf } from '@/lib/utils';

type DayData = { entries: FoodLog[]; totals: Nutrition };

const MAX_WATER_ML = 10_000;

export default function Home() {
  const user = useUser();
  const { goals } = user;
  const router = useRouter();
  const c = useColors();
  const bottom = useTabBarSpace();
  const today = dateStr();
  const [date, setDate] = useState(today);
  const [data, setData] = useState<DayData>({ entries: [], totals: { calories: 0, protein: 0, carbs: 0, fat: 0 } });
  const [loadedDate, setLoadedDate] = useState<string | null>(null); // the day `data` belongs to
  const [week, setWeek] = useState<Record<string, Nutrition>>({});
  const [streak, setStreak] = useState(0);
  const [steps, setSteps] = useState<Record<string, StepDay>>({});
  const [water, setWater] = useState<Record<string, number>>({});
  const [stepsOpen, setStepsOpen] = useState(false);
  const [editing, setEditing] = useState<FoodLog | null>(null);
  const [error, setError] = useState('');
  const loadIdRef = useRef(0);
  const { celebrate, node: celebration } = useCelebrations();

  const weekStart = addDays(today, -6);
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  // The tab bar's "+" logs food to the day picked here
  useEffect(() => setSelectedDate(date), [date]);

  const load = useCallback(async () => {
    const reqId = ++loadIdRef.current;
    const to = dateStr();
    const from = addDays(to, -6);
    try {
      setError('');
      const [day, summary, streakRes, stepsRes, waterRes] = await Promise.all([
        api<DayData>(`/logs?date=${date}`),
        api<{ days: Record<string, Nutrition> }>(`/logs/summary?from=${from}&to=${to}`),
        // not worth failing the screen over
        api<{ streak: number }>(`/logs/streak?today=${to}`).catch(() => null),
        api<{ days: Record<string, StepDay> }>(`/steps?from=${from}&to=${to}`).catch(() => null),
        api<{ days: Record<string, number> }>(`/water?from=${from}&to=${to}`).catch(() => null),
      ]);
      if (reqId !== loadIdRef.current) return;
      setData(day);
      setLoadedDate(date);
      setWeek(summary.days);
      if (streakRes) setStreak(streakRes.streak);
      if (stepsRes) setSteps(stepsRes.days);
      if (waterRes) setWater(waterRes.days);
    } catch (err) {
      if (reqId !== loadIdRef.current) return;
      setError((err as Error).message);
    }
  }, [date]);

  // Reload whenever the tab is shown again (e.g. after logging food on the add screen)
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const t = data.totals;
  const left = goals.calories - t.calories;
  const stepGoal = goals.steps || 10000;
  const waterGoal = goals.water || 2500;
  const leftShown = useCountUp(Math.abs(left));

  // Celebrate today's reached goals and streak milestones, each once (lib/celebrate.ts)
  const todayLoaded = loadedDate === today && date === today;
  const todaySteps = steps[today]?.steps || 0;
  const todayWater = water[today] || 0;
  useEffect(() => {
    if (!loadedDate) return;
    const moments: Moment[] = [];
    if (todayLoaded) {
      if (t.calories >= goals.calories * 0.95 && t.calories <= goals.calories * 1.05)
        moments.push({ key: 'calories', emoji: '🎯', title: 'Calorie goal reached!', subtitle: `${t.calories.toLocaleString()} kcal today. Right on target.` });
      if (goals.protein > 0 && t.protein >= goals.protein)
        moments.push({ key: 'protein', emoji: '💪', title: 'Protein goal reached!', subtitle: `${t.protein} g of protein today` });
    }
    if (todaySteps >= stepGoal)
      moments.push({ key: 'steps', emoji: '👟', title: 'Step goal reached!', subtitle: `${fmtSteps(todaySteps)} steps today` });
    if (todayWater >= waterGoal)
      moments.push({ key: 'water', emoji: '💧', title: 'Water goal reached!', subtitle: `${todayWater.toLocaleString()} ml today. Nicely hydrated.` });
    if (STREAK_MILESTONES.includes(streak))
      moments.push({ key: `streak-${streak}`, emoji: '🔥', title: `${streak}-day streak!`, subtitle: `You've logged food ${streak} days in a row` });
    if (moments.length) claimMoments(moments, today).then(celebrate).catch(() => {});
  }, [loadedDate, todayLoaded, t.calories, t.protein, goals.calories, goals.protein, todaySteps, stepGoal, todayWater, waterGoal, streak, today, celebrate]);

  const pickDay = (d: string) => {
    if (d !== date) haptic.tap();
    setDate(d);
  };

  async function addWater(ml: number) {
    haptic.light();
    const forDate = date;
    setWater((w) => ({ ...w, [forDate]: Math.min(MAX_WATER_ML, Math.max(0, (w[forDate] || 0) + ml)) }));
    try {
      await api(`/water/${forDate}`, { method: 'POST', body: { add: ml } });
    } catch (err) {
      setError((err as Error).message);
      // Put back what the server has
      api<{ days: Record<string, number> }>(`/water?from=${forDate}&to=${forDate}`)
        .then((r) => setWater((w) => ({ ...w, [forDate]: r.days[forDate] || 0 })))
        .catch(() => {});
    }
  }

  const closeEditor = () => {
    setEditing(null);
    load();
  };

  return (
    <View style={{ flex: 1 }}>
      <Screen bottomInset={bottom} contentStyle={{ gap: 16 }}>
        <HomeHeader name={user.name} streak={streak} onAvatar={() => router.navigate('/settings')} />

        <Row style={{ gap: 4, justifyContent: 'space-between' }}>
          {weekDays.map((d) => {
            const cal = week[d]?.calories || 0;
            const active = d === date;
            const ring = cal > 0 ? (cal > goals.calories * 1.1 ? c.protein : c.good) : c.line;
            return (
              <Pressable
                key={d}
                onPress={() => pickDay(d)}
                style={[styles.day, active && [{ backgroundColor: c.card }, shadow(c)]]}>
                <Txt color={active ? c.text : c.muted} style={{ fontSize: 12 }}>
                  {parseDate(d).toLocaleDateString([], { weekday: 'short' })}
                </Txt>
                <View style={[styles.dayNum, { borderColor: ring, borderStyle: cal > 0 ? 'solid' : 'dashed' }]}>
                  <Txt bold style={{ fontSize: 14 }}>{parseDate(d).getDate()}</Txt>
                </View>
              </Pressable>
            );
          })}
        </Row>

        <ErrorText>{error}</ErrorText>

        {!loadedDate ? (
          !error && <HomeSkeleton />
        ) : (
          <>
            <Card style={{ padding: 22 }}>
              <Row between>
                <View>
                  <Txt style={{ fontSize: 44, fontWeight: '800', letterSpacing: -1.5 }}>{leftShown}</Txt>
                  <Txt muted>{left >= 0 ? 'Calories left' : 'Calories over'}</Txt>
                  <Txt variant="small" muted style={{ marginTop: 8 }}>
                    {t.calories} eaten · {goals.calories} goal
                  </Txt>
                </View>
                <Ring value={t.calories} max={goals.calories} size={110} stroke={10}>
                  <Txt style={{ fontSize: 30 }}>🔥</Txt>
                </Ring>
              </Row>
            </Card>

            <StepsCard
              date={date}
              today={today}
              entry={steps[date]}
              goal={stepGoal}
              profile={user.profile}
              onOpen={() => setStepsOpen(true)}
            />

            <Row style={{ gap: 10, alignItems: 'stretch' }}>
              {MACROS.map((m) => (
                <MacroCard key={m.key} label={m.label} macro={m.key} eaten={t[m.key]} goal={goals[m.key]} color={m.color(c)} />
              ))}
            </Row>

            <WaterCard ml={water[date] || 0} goal={waterGoal} isToday={date === today} onAdd={addWater} />

            <Txt variant="h2" style={{ marginTop: 6 }}>
              {date === today
                ? 'Recently eaten'
                : parseDate(date).toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'short' })}
            </Txt>

            {data.entries.length === 0 ? (
              <Card
                onPress={() => router.push({ pathname: '/add/[mode]', params: { mode: 'scan', date } })}
                style={{ alignItems: 'center', padding: 28, gap: 6 }}>
                <Txt style={{ fontSize: 40 }}>📸</Txt>
                <Txt bold>No food logged yet</Txt>
                <Txt variant="small" muted>Tap + to snap your first meal</Txt>
              </Card>
            ) : (
              data.entries.map((e) => <FoodRow key={e._id} e={e} c={c} onPress={() => setEditing(e)} />)
            )}
          </>
        )}
      </Screen>

      <StepsSheet
        visible={stepsOpen}
        date={date}
        today={today}
        weekDays={weekDays}
        days={steps}
        goal={stepGoal}
        onChanged={load}
        onClose={() => setStepsOpen(false)}
      />

      <Sheet visible={!!editing} onClose={() => setEditing(null)}>
        {editing && <FoodEditor key={editing._id} initial={editing} onSaved={closeEditor} onDeleted={closeEditor} />}
      </Sheet>

      {celebration}
    </View>
  );
}

type MacroCardProps = { label: string; macro: MacroKey; eaten: number; goal: number; color: string };

function MacroCard({ label, macro, eaten, goal, color }: MacroCardProps) {
  const left = goal - eaten;
  const shown = useCountUp(Math.abs(left));
  return (
    <Card style={{ flex: 1, paddingVertical: 14, paddingHorizontal: 12, gap: 10 }}>
      <View accessibilityLabel={`${Math.abs(left)} grams of ${macro} ${left >= 0 ? 'left' : 'over'}`}>
        <Txt style={{ fontSize: 18, fontWeight: '700' }}>{shown}g</Txt>
        <Txt variant="small" muted>{label} {left >= 0 ? 'left' : 'over'}</Txt>
      </View>
      <Ring value={eaten} max={goal} size={64} stroke={7} color={color}>
        <Txt variant="small" bold>{label[0]}</Txt>
      </Ring>
    </Card>
  );
}

function FoodRow({ e, c, onPress }: { e: FoodLog; c: Palette; onPress: () => void }) {
  return (
    <Card onPress={onPress} style={{ flexDirection: 'row', gap: 12, padding: 10, alignItems: 'center' }}>
      {e.image ? (
        <Image source={{ uri: e.image }} style={styles.thumb} contentFit="cover" />
      ) : (
        <View style={[styles.thumb, { backgroundColor: c.soft, alignItems: 'center', justifyContent: 'center' }]}>
          <Txt style={{ fontSize: 30 }}>🍽️</Txt>
        </View>
      )}
      <View style={{ flex: 1, gap: 6, justifyContent: 'center' }}>
        <Row between>
          <Txt bold numberOfLines={1} style={{ flex: 1 }}>{e.name}</Txt>
          <Txt variant="small" muted>{timeOf(e.createdAt)}</Txt>
        </Row>
        <Txt bold>🔥 {Math.round(e.calories * e.servings)} kcal</Txt>
        <Row style={{ gap: 10 }}>
          {MACROS.map((m) => (
            <Row key={m.key} style={{ gap: 4 }}>
              <Dot color={m.color(c)} />
              <Txt variant="small" muted>{Math.round(e[m.key] * e.servings)}g</Txt>
            </Row>
          ))}
        </Row>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  day: { flex: 1, alignItems: 'center', gap: 6, paddingVertical: 8, borderRadius: 14 },
  dayNum: { width: 34, height: 34, borderRadius: 17, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  thumb: { width: 72, height: 72, borderRadius: 14 },
});
