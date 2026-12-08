// Grey placeholder shapes with a light sweeping across them, shown while a screen's data loads
// (styles.css: .skel).
export const Skeleton = ({ w = "100%", h, r = 10, style }) => (
  <div className="skel" style={{ width: w, height: h, borderRadius: r, ...style }} />
);

// The home screen's cards while the day's numbers load
export function HomeSkeleton() {
  return (
    <div className="stack" style={{ gap: 16 }} aria-busy="true" aria-label="Loading">
      <div className="card row between" style={{ padding: 22 }}>
        <div className="stack" style={{ gap: 10 }}>
          <Skeleton w={120} h={44} />
          <Skeleton w={100} h={14} />
          <Skeleton w={150} h={12} />
        </div>
        <Skeleton w={110} h={110} r="50%" />
      </div>
      <Skeleton h={160} r="var(--radius)" />
      <div className="macros">
        {[0, 1, 2].map((i) => (
          <div key={i} className="card macro" style={{ gap: 8 }}>
            <Skeleton w={48} h={18} />
            <Skeleton w={70} h={12} />
            <Skeleton w={64} h={64} r="50%" style={{ marginTop: 4 }} />
          </div>
        ))}
      </div>
      <div className="card row">
        <Skeleton w={64} h={84} r={14} style={{ flexShrink: 0 }} />
        <div className="stack grow" style={{ gap: 10 }}>
          <Skeleton w={70} h={12} />
          <Skeleton w={120} h={26} />
          <Skeleton w={140} h={34} r={17} />
        </div>
      </div>
      <Skeleton w={160} h={22} style={{ marginTop: 6 }} />
      {[0, 1].map((i) => (
        <div key={i} className="card food">
          <Skeleton w={72} h={72} r={14} style={{ flexShrink: 0 }} />
          <div className="stack grow" style={{ gap: 8 }}>
            <Skeleton w="70%" h={14} />
            <Skeleton w="40%" h={14} />
            <Skeleton w="60%" h={12} />
          </div>
        </div>
      ))}
    </div>
  );
}
