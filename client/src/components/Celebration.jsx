// "Goal reached!" moments: confetti falling over the screen and a card sliding in at the top
// (styles.css: .celebrate). Motion is turned off when the user prefers reduced motion.
import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { haptic } from "../haptics.js";

const PIECES = 44;
const SHOW_MS = 3400; // keep in step with the toast-out delay in styles.css
const COLORS = ["var(--protein)", "var(--carbs)", "var(--fat)", "var(--good)", "var(--water)", "var(--sun)", "var(--avatar-from)"];

function Celebration({ moment, onDismiss }) {
  const pieces = useMemo(
    () =>
      Array.from({ length: PIECES }, (_, i) => {
        const round = Math.random() < 0.3;
        const w = 6 + Math.random() * 5;
        return {
          "--x": `${Math.random() * 100}vw`,
          "--w": `${w}px`,
          "--h": `${round ? w : w + 4 + Math.random() * 6}px`,
          "--r": round ? "50%" : "2px",
          "--c": COLORS[i % COLORS.length],
          "--delay": `${Math.random() * 500}ms`,
          "--d": `${2000 + Math.random() * 1300}ms`,
          "--drift": `${(Math.random() - 0.5) * 140}px`,
          "--spin": `${(Math.random() < 0.5 ? -1 : 1) * (300 + Math.random() * 500)}deg`,
        };
      }),
    []
  );
  return createPortal(
    <div className="celebrate">
      <div className="confetti" aria-hidden="true">
        {pieces.map((style, i) => <i key={i} style={style} />)}
      </div>
      <button className="toast" role="status" onClick={onDismiss}>
        <span className="toast-emoji">{moment.emoji}</span>
        <span className="grow">
          <b>{moment.title}</b>
          <span className="small muted">{moment.subtitle}</span>
        </span>
      </button>
    </div>,
    document.body
  );
}

// Queue of moments to celebrate, shown one at a time. Render `node` anywhere on the page.
export function useCelebrations() {
  const [queue, setQueue] = useState([]);
  const current = queue[0];
  const next = useCallback(() => setQueue((q) => q.slice(1)), []);

  useEffect(() => {
    if (!current) return;
    haptic.success();
    const t = setTimeout(next, SHOW_MS);
    return () => clearTimeout(t);
  }, [current, next]);

  const celebrate = useCallback((moments) => {
    if (moments.length) setQueue((q) => [...q, ...moments]);
  }, []);

  const node = current ? <Celebration key={current.key} moment={current} onDismiss={next} /> : null;
  return { celebrate, node };
}
