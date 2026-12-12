import { motion, useReducedMotion } from 'motion/react';

const EXPO = [0.16, 1, 0.3, 1] as const;

/**
 * Progress as one threshold line, strung through every dot like a thread (it sags a little between them). When a
 * detail is collected, the line ties a turmeric loop around its dot; a skipped detail keeps a bare dot. When every
 * detail is in, the line closes with a short flourish: one last loop around a turmeric dot.
 */
export function KolamProgress({ total, done, current }: { total: number; done: boolean[]; current: number }) {
  const reduce = useReducedMotion();
  const gap = 34;
  const r = 9;
  const end = gap * total;
  const width = end + 30;
  const base = 30;
  const cy = base - r - 2;
  const complete = total > 0 && done.slice(0, total).every(Boolean);
  // The thread: from the first dot to the last, dipping 3px between dots.
  let thread = `M2 ${base}`;
  for (let i = 0; i <= total; i++) {
    const x = i === total ? end - 2 : gap * i + gap / 2;
    const px = i === 0 ? 2 : gap * (i - 1) + gap / 2;
    thread += ` Q${(px + x) / 2} ${base + 3} ${x} ${base}`;
  }
  const flourish = `M${end - 2} ${base} C${end + 10} ${base} ${end + 18} ${base - 4} ${end + 18} ${cy - 2} a7 7 0 1 0 -14 0 c0 6 6 ${base - cy} 22 ${base - cy + 2}`;
  return (
    <svg
      viewBox={`0 0 ${width} 40`}
      width="100%"
      height="40"
      preserveAspectRatio="xMinYMid meet"
      className="max-w-[min(100%,28rem)] overflow-visible"
      aria-hidden="true"
    >
      <path d={thread} stroke="var(--color-muted)" strokeOpacity="0.5" strokeWidth="1.5" strokeLinecap="round" fill="none" />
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
                transition={{ duration: 0.6, ease: EXPO }}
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
      {complete && (
        <g>
          <motion.path
            d={flourish}
            fill="none"
            stroke="var(--color-haldi)"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: reduce ? 1 : 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.8, delay: reduce ? 0 : 0.3, ease: EXPO }}
          />
          <motion.circle
            cx={end + 11}
            cy={cy - 2}
            r={2.8}
            fill="var(--color-haldi)"
            initial={{ opacity: reduce ? 1 : 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: reduce ? 0 : 0.9 }}
          />
        </g>
      )}
    </svg>
  );
}
