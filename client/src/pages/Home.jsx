import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api.js";
import { useAuth } from "../App.jsx";
import { claimMoments, STREAK_MILESTONES } from "../celebrate.js";
import { useCelebrations } from "../components/Celebration.jsx";
import Ring from "../components/Ring.jsx";
import logo from "../assets/logo.png";
import FoodEditor from "../components/FoodEditor.jsx";
import Sheet from "../components/Sheet.jsx";
import { HomeSkeleton } from "../components/Skeleton.jsx";
import StepsCard, { StepsSheet } from "../components/StepsCard.jsx";
import WaterCard from "../components/WaterCard.jsx";
import { haptic } from "../haptics.js";
import { healthConnected, syncHealthSteps } from "../steps.js";
import { addDays, dateStr, MACROS, parseDate, timeOf } from "../utils.js";

const MAX_WATER_ML = 10_000;

export default function Home() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const today = dateStr();
  const weekStart = addDays(today, -6);
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  const [date, setDate] = useState(() => {
    const saved = sessionStorage.getItem("calsnap_date");
    return saved && weekDays.includes(saved) ? saved : today;
  });
  const [data, setData] = useState({ entries: [], totals: { calories: 0, protein: 0, carbs: 0, fat: 0 } });
  const [loadedDate, setLoadedDate] = useState(null);
  const [week, setWeek] = useState({});
  const [streak, setStreak] = useState(0);
  const [water, setWater] = useState({});
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState("");
  const loadIdRef = useRef(0);
  const { celebrate, node: celebration } = useCelebrations();

  const load = useCallback(async () => {
    const reqId = ++loadIdRef.current;
    try {
      setError("");
      const [day, summary, streakRes, waterRes] = await Promise.all([
        api(`/logs?date=${date}`),
        api(`/logs/summary?from=${weekStart}&to=${today}`),
        api(`/logs/streak?today=${today}`).catch(() => null), // not worth failing the screen over
        api(`/water?from=${weekStart}&to=${today}`).catch(() => null),
      ]);
      if (reqId !== loadIdRef.current) return;
      setData(day);
      setLoadedDate(date);
      setWeek(summary.days);
      if (streakRes) setStreak(streakRes.streak);
      if (waterRes) setWater(waterRes.days);
    } catch (err) {
      if (reqId !== loadIdRef.current) return;
      setError(err.message);
    }
  }, [date, weekStart, today]);

  useEffect(() => {
    sessionStorage.setItem("calsnap_date", date);
    load();
  }, [date, load]);

  // Steps for the week: pulled from Health Connect / Apple Health when connected, then read back from the server
  const [steps, setSteps] = useState({});
  const [stepsOpen, setStepsOpen] = useState(false);
  const [healthOn, setHealthOn] = useState(healthConnected);

  const loadSteps = useCallback(async () => {
    if (healthConnected()) {
      await syncHealthSteps(weekStart, today).catch((err) => {
        console.warn("Step sync failed:", err.message);
        setHealthOn(healthConnected());
      });
    }
    const res = await api(`/steps?from=${weekStart}&to=${today}`).catch(() => null);
    if (res) setSteps(res.days);
  }, [weekStart, today]);

  useEffect(() => {
    loadSteps();
    // Coming back to the app (steps have changed since): refresh
    const onVisible = () => document.visibilityState === "visible" && loadSteps();
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [loadSteps]);

  const { goals } = user;
  const stepGoal = goals.steps || 10000;
  const waterGoal = goals.water || 2500;
  const t = data.totals;
  const left = goals.calories - t.calories;

  // Celebrate today's reached goals and streak milestones, each once (celebrate.js)
  const todayLoaded = loadedDate === today && date === today;
  const todaySteps = steps[today]?.steps || 0;
  const todayWater = water[today] || 0;
  useEffect(() => {
    if (!loadedDate) return;
    const moments = [];
    if (todayLoaded) {
      if (t.calories >= goals.calories * 0.95 && t.calories <= goals.calories * 1.05) {
        moments.push({
          key: "calories",
          emoji: "🎯",
          title: "Calorie goal reached!",
          subtitle: `${t.calories.toLocaleString()} kcal today. Right on target.`,
        });
      }
      if (goals.protein > 0 && t.protein >= goals.protein) {
        moments.push({
          key: "protein",
          emoji: "💪",
          title: "Protein goal reached!",
          subtitle: `${t.protein} g of protein today`,
        });
      }
    }
    if (todaySteps >= stepGoal) {
      moments.push({
        key: "steps",
        emoji: "👟",
        title: "Step goal reached!",
        subtitle: `${todaySteps.toLocaleString()} steps today`,
      });
    }
    if (todayWater >= waterGoal) {
      moments.push({
        key: "water",
        emoji: "💧",
        title: "Water goal reached!",
        subtitle: `${todayWater.toLocaleString()} ml today. Nicely hydrated.`,
      });
    }
    if (STREAK_MILESTONES.includes(streak)) {
      moments.push({
        key: `streak-${streak}`,
        emoji: "🔥",
        title: `${streak}-day streak!`,
        subtitle: `You've logged food ${streak} days in a row`,
      });
    }
    if (moments.length) celebrate(claimMoments(moments, today));
  }, [loadedDate, todayLoaded, t.calories, t.protein, goals.calories, goals.protein, todaySteps, stepGoal, todayWater, waterGoal, streak, today, celebrate]);

  const pickDay = (d) => {
    if (d !== date) haptic.tap();
    setDate(d);
  };

  async function addWater(ml) {
    haptic.light();
    const forDate = date;
    setWater((w) => ({ ...w, [forDate]: Math.min(MAX_WATER_ML, Math.max(0, (w[forDate] || 0) + ml)) }));
    try {
      await api(`/water/${forDate}`, { method: "POST", body: { add: ml } });
    } catch (err) {
      setError(err.message);
      api(`/water?from=${forDate}&to=${forDate}`)
        .then((r) => setWater((w) => ({ ...w, [forDate]: r.days[forDate] || 0 })))
        .catch(() => {});
    }
  }

  return (
    <div className="app stack" style={{ gap: 16 }}>
      <div className="row between">
        <h1 className="row" style={{ gap: 8 }}><img src={logo} alt="" width="34" height="34" />CalSnap</h1>
        <div className="muted small">{streak}🔥</div>
      </div>

      <div className="week">
        {weekDays.map((d) => {
          const cal = week[d]?.calories || 0;
          const cls = [
            "day",
            d === date && "active",
            cal > 0 && (cal > goals.calories * 1.1 ? "over" : "logged"),
          ].filter(Boolean).join(" ");
          return (
            <button key={d} className={cls} onClick={() => pickDay(d)}>
              {parseDate(d).toLocaleDateString([], { weekday: "short" })}
              <div className="num">{parseDate(d).getDate()}</div>
            </button>
          );
        })}
      </div>

      {error && <div className="error">{error}</div>}

      {!loadedDate ? (
        !error && <HomeSkeleton />
      ) : (
        <>
          <div className="card row between" style={{ padding: "22px 22px" }}>
            <div>
              <div style={{ fontSize: 44, fontWeight: 800, letterSpacing: -1.5 }}>{Math.abs(left)}</div>
              <div className="muted">{left >= 0 ? "Calories left" : "Calories over"}</div>
              <div className="small muted" style={{ marginTop: 8 }}>
                {t.calories} eaten · {goals.calories} goal
              </div>
            </div>
            <Ring value={t.calories} max={goals.calories} size={110} stroke={10}>
              <span style={{ fontSize: 30 }}>🔥</span>
            </Ring>
          </div>

          <StepsCard
            date={date}
            today={today}
            entry={steps[date]}
            goal={stepGoal}
            profile={user.profile}
            healthOn={healthOn}
            onOpen={() => setStepsOpen(true)}
          />

          <div className="macros">
            {MACROS.map((m) => {
              const left = goals[m.key] - t[m.key];
              return (
                <div key={m.key} className="card macro">
                  <div>
                    <div className="val">{Math.abs(left)}g</div>
                    <div className="small muted">{m.label} {left >= 0 ? "left" : "over"}</div>
                  </div>
                  <Ring value={t[m.key]} max={goals[m.key]} size={64} stroke={7} color={m.color}>
                    <span className="small" style={{ fontWeight: 700 }}>{m.label[0]}</span>
                  </Ring>
                </div>
              );
            })}
          </div>

          <WaterCard ml={water[date] || 0} goal={waterGoal} isToday={date === today} onAdd={addWater} />

          <div className="row between" style={{ marginTop: 6 }}>
            <h2>{date === today ? "Recently eaten" : parseDate(date).toLocaleDateString([], { weekday: "long", day: "numeric", month: "short" })}</h2>
          </div>

          {data.entries.length === 0 ? (
            <button className="card center stack" style={{ alignItems: "center", padding: 28 }} onClick={() => navigate("/add/scan")}>
              <div style={{ fontSize: 40 }}>📸</div>
              <div style={{ fontWeight: 600 }}>No food logged yet</div>
              <div className="muted small">Tap + to snap your first meal</div>
            </button>
          ) : (
            data.entries.map((e) => (
              <button key={e._id} className="card food" onClick={() => setEditing(e)}>
                {e.image ? <img className="thumb" src={e.image} alt="" /> : <div className="thumb">🍽️</div>}
                <div className="grow stack" style={{ gap: 6 }}>
                  <div className="row between">
                    <div style={{ fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{e.name}</div>
                    <div className="small muted" style={{ flexShrink: 0 }}>{timeOf(e.createdAt)}</div>
                  </div>
                  <div style={{ fontWeight: 700 }}>🔥 {Math.round(e.calories * (e.servings ?? 1))} kcal</div>
                  <div className="chips">
                    {MACROS.map((m) => (
                      <span key={m.key}><i className="dot" style={{ background: m.color }} />{Math.round(e[m.key] * (e.servings ?? 1))}g</span>
                    ))}
                  </div>
                </div>
              </button>
            ))
          )}
        </>
      )}

      {stepsOpen && (
        <StepsSheet
          date={date}
          today={today}
          weekDays={weekDays}
          days={steps}
          goal={stepGoal}
          healthOn={healthOn}
          onHealthChange={setHealthOn}
          onChanged={loadSteps}
          onClose={() => setStepsOpen(false)}
        />
      )}

      {editing && (
        <Sheet onClose={() => setEditing(null)}>
          <FoodEditor
            initial={editing}
            onSaved={() => { setEditing(null); load(); }}
            onDeleted={() => { setEditing(null); load(); }}
          />
        </Sheet>
      )}

      {celebration}
    </div>
  );
}
