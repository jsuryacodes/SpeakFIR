import { motion, useReducedMotion } from 'motion/react';

/**
 * Progress as a threshold line: one dot per detail. When a detail is collected,
 * the line ties a turmeric loop around its dot.
 */
export function KolamProgress({ total, done, current }: { total: number; done: boolean[]; current: number }) {
  const reduce = useReducedMotion();
  const gap = 34;
  const r = 9;
  const width = gap * total;
  const base = 30;
  const cy = base - r - 2;
  return (
    <svg
      viewBox={`0 0 ${width} 40`}
      width="100%"
      height="40"
      preserveAspectRatio="xMinYMid meet"
      className="max-w-[min(100%,26rem)] overflow-visible"
      aria-hidden="true"
    >
      <path d={`M2 ${base} H${width - 2}`} stroke="var(--color-muted)" strokeOpacity="0.45" strokeWidth="1.5" strokeLinecap="round" fill="none" />
      {Array.from({ length: total }, (_, i) => {
        const cx = gap * i + gap / 2;
        // A teardrop loop that leaves the line, circles the dot and crosses back onto the line.
        const loop = `M${cx - 9} ${base} C${cx + 13} ${base} ${cx + 13} ${cy - r - 3} ${cx} ${cy - r - 3} C${cx - 13} ${cy - r - 3} ${cx - 13} ${base} ${cx + 9} ${base}`;
        return (
          <g key={i}>
            {done[i] && (
              <motion.path
                d={loop}
                fill="none"
                stroke="var(--color-haldi)"
                strokeWidth="1.75"
                strokeLinecap="round"
                initial={{ pathLength: reduce ? 1 : 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
              />
            )}
            <circle
              cx={cx}
              cy={cy}
              r={i === current && !done[i] ? 3.6 : 2.6}
              fill={done[i] ? 'var(--color-chalk)' : i === current ? 'var(--color-haldi)' : 'var(--color-muted)'}
            />
          </g>
        );
      })}
    </svg>
  );
}
