import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { isSnowSeason } from '../lib/snowSeason';
import './ChristmasLights.css';

// A string of lights hanging in scallops under the navbar, during snow season.
// Hovering a bulb makes it flare; clicking one pops it (it comes back later).

const COLORS = ['#ef4444', '#facc15', '#22c55e', '#3b82f6', '#f472b6'];
const SPAN = 130; // px between the hooks the wire hangs from
const SAG = 14; // px the wire dips in the middle of a span
const PER_SPAN = 3; // bulbs on each span
const TOP = 1; // wire's hook height inside the svg

// Point on the quadratic curve of one span at t (0..1).
function spanPoint(x0, x1, t) {
  const cx = (x0 + x1) / 2;
  const cy = TOP + SAG * 2;
  const x = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t ** 2 * x1;
  const y = (1 - t) ** 2 * TOP + 2 * (1 - t) * t * cy + t ** 2 * TOP;
  // Slope, so the bulb hangs along the wire's normal.
  const dx = 2 * (1 - t) * (cx - x0) + 2 * t * (x1 - cx);
  const dy = 2 * (1 - t) * (cy - TOP) + 2 * t * (TOP - cy);
  return { x, y, angle: (Math.atan2(dy, dx) * 180) / Math.PI };
}

function layout(width) {
  const spans = Math.max(2, Math.round(width / SPAN));
  const step = width / spans;
  let d = `M 0 ${TOP}`;
  const bulbs = [];
  for (let i = 0; i < spans; i += 1) {
    const x0 = i * step;
    const x1 = x0 + step;
    d += ` Q ${(x0 + x1) / 2} ${TOP + SAG * 2} ${x1} ${TOP}`;
    for (let j = 0; j < PER_SPAN; j += 1) {
      const t = (j + 1) / (PER_SPAN + 1);
      const p = spanPoint(x0, x1, t);
      const n = bulbs.length;
      bulbs.push({
        ...p,
        color: COLORS[n % COLORS.length],
        // Three twinkle groups out of step, with a little per-bulb jitter.
        delay: -((n % 3) * 0.9 + ((n * 7) % 5) * 0.13),
      });
    }
  }
  return { d, bulbs };
}

const noopSubscribe = () => () => {};
const serverSnapshot = () => false;

export default function ChristmasLights() {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);
  const [popped, setPopped] = useState(() => new Set());
  // Rendered only on the client and in season: the server snapshot is false,
  // so SSR and hydration output stay the same.
  const active = useSyncExternalStore(noopSubscribe, isSnowSeason, serverSnapshot);

  useEffect(() => {
    if (!active || !ref.current) return undefined;
    const el = ref.current;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [active]);

  if (!active) return null;

  const { d, bulbs } = width ? layout(width) : { d: '', bulbs: [] };

  const pop = (i) => {
    if (popped.has(i)) return;
    setPopped((s) => new Set(s).add(i));
    setTimeout(() => {
      setPopped((s) => {
        const next = new Set(s);
        next.delete(i);
        return next;
      });
    }, 4000 + ((i * 997) % 3000)); // 4–7 s, different per bulb
  };

  return (
    <div ref={ref} className="xmas-lights" aria-hidden="true">
      {width > 0 && (
        <svg width={width} height={TOP + SAG + 26} className="xmas-lights__svg">
          <path d={d} className="xmas-lights__wire" />
          {bulbs.map((b, i) => (
            <g
              key={i}
              transform={`translate(${b.x} ${b.y}) rotate(${b.angle})`}
              className="xmas-lights__hang"
            >
              <g
                className={`xmas-lights__bulb${popped.has(i) ? ' is-popped' : ''}`}
                style={{ '--c': b.color, '--d': `${b.delay}s` }}
                onPointerDown={() => pop(i)}
              >
                <rect x="-2.5" y="0" width="5" height="4" rx="1" className="xmas-lights__cap" />
                <ellipse cx="0" cy="9.5" rx="4" ry="6" className="xmas-lights__glass" />
                <ellipse cx="-1.3" cy="7.5" rx="1" ry="2" className="xmas-lights__shine" />
              </g>
            </g>
          ))}
        </svg>
      )}
    </div>
  );
}
