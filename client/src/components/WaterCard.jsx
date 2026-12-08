// Water tracker: a glass that fills up as the user taps "+250 ml" (styles.css: .water-*)
import { useEffect, useId, useState } from "react";
import { CountUp } from "./fx.jsx";

export const GLASS_ML = 250;

// Glass outline in a 64 x 84 box; the water fills between TOP and BOTTOM
const GLASS = "M6 4 H58 L51.5 77 Q51 81 47 81 H17 Q13 81 12.5 77 Z";
const TOP = 10;
const BOTTOM = 81;

// The water's surface when full: a sine wave twice the glass wide, slid sideways by CSS
function wavePath(amp, shift) {
  let d = `M-64 ${TOP}`;
  for (let x = -64; x <= 128; x += 4) d += ` L${x} ${(TOP + amp * Math.sin(shift + (x / 64) * Math.PI * 2)).toFixed(2)}`;
  return `${d} L128 ${BOTTOM + 90} L-64 ${BOTTOM + 90} Z`;
}
const FRONT = wavePath(2.8, 0);
const BACK = wavePath(2.2, 1.6);

function Glass({ pct }) {
  const id = `glass${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  // Start empty, then fill to the level on the next frame so it animates in
  const [level, setLevel] = useState(0);
  useEffect(() => {
    const raf = requestAnimationFrame(() => setLevel(pct));
    return () => cancelAnimationFrame(raf);
  }, [pct]);
  return (
    <svg className="water-glass" width="64" height="84" viewBox="0 0 64 84" aria-hidden="true">
      <defs>
        <clipPath id={id}><path d={GLASS} /></clipPath>
      </defs>
      <path d={GLASS} className="water-glass-bg" />
      <g clipPath={`url(#${id})`}>
        <g className="water-level" style={{ transform: `translateY(${(1 - level) * (BOTTOM - TOP)}px)`, opacity: pct > 0 ? 1 : 0 }}>
          <path className="water-wave back" d={BACK} />
          <path className="water-wave" d={FRONT} />
        </g>
        <rect x="13" y="12" width="4" height="56" rx="2" fill="#fff" opacity="0.35" />
      </g>
      <path d={GLASS} className="water-glass-line" />
    </svg>
  );
}

export default function WaterCard({ ml, goal, isToday, onAdd }) {
  const pct = goal > 0 ? Math.min(1, ml / goal) : 0;
  const done = goal > 0 && ml >= goal;
  const glasses = Math.round(ml / GLASS_ML);
  return (
    <div className="card row water-card">
      <Glass pct={pct} />
      <div className="grow stack" style={{ gap: 2 }}>
        <div className="water-label">💧 {isToday ? "Water today" : "Water"}</div>
        <div className="water-amount">
          <CountUp value={ml} format={(n) => n.toLocaleString()} /> <span className="small muted">ml</span>
        </div>
        <div className={`small ${done ? "water-done" : "muted"}`}>
          {done ? "Goal reached 🎉" : `of ${goal.toLocaleString()} ml · ${glasses} ${glasses === 1 ? "glass" : "glasses"}`}
        </div>
        <div className="row" style={{ gap: 8, marginTop: 8 }}>
          <button className="water-minus" onClick={() => onAdd(-GLASS_ML)} disabled={ml <= 0} aria-label={`Remove ${GLASS_ML} ml`}>−</button>
          <button className="water-add" onClick={() => onAdd(GLASS_ML)} aria-label={`Add ${GLASS_ML} ml of water`}>+ {GLASS_ML} ml</button>
        </div>
      </div>
    </div>
  );
}
