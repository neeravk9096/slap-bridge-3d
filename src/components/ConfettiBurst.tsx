import { useMemo } from 'react';

const COLORS = ['#facc15', '#22d3ee', '#ef4444', '#4ade80', '#f472b6', '#fb923c'];

export function ConfettiBurst({ triggerKey }: { triggerKey: number }) {
  const pieces = useMemo(() => {
    if (!triggerKey) return [];
    return Array.from({ length: 28 }).map((_, i) => ({
      id: `${triggerKey}-${i}`,
      left: `${5 + Math.random() * 90}%`,
      color: COLORS[i % COLORS.length],
      dur: `${1.35 + Math.random() * 0.9}s`,
      delay: `${Math.random() * 0.22}s`,
      w: 8 + Math.random() * 6,
      h: 10 + Math.random() * 8,
    }));
  }, [triggerKey]);

  if (!pieces.length) return null;

  return (
    <div className="fixed inset-0 pointer-events-none z-[70] overflow-hidden" aria-hidden="true">
      {pieces.map((p) => (
        <span
          key={p.id}
          className="confetti-piece absolute top-0 rounded-sm"
          style={{
            left: p.left,
            width: `${p.w}px`,
            height: `${p.h}px`,
            backgroundColor: p.color,
            // @ts-expect-error custom css props
            '--dur': p.dur,
            '--delay': p.delay,
          }}
        />
      ))}
    </div>
  );
}
