import { motion, useReducedMotion } from 'motion/react';

/**
 * The threshold line closes into a complete figure around the reference number.
 * The reference number seeds it, so every complaint gets its own drawing.
 */
export function ClosingKolam({ seed, size = 280 }: { seed: string; size?: number }) {
  const reduce = useReducedMotion();
  const d = seed.replace(/\D/g, '').slice(-6).padStart(6, '0').split('').map(Number);
  const loops = [6, 8, 10, 12][d[0] % 4];
  const c = size / 2;
  const R = size * 0.34;
  const r = R * (0.3 + (d[1] / 9) * 0.12);
  const turn = (d[2] / 10) * ((2 * Math.PI) / loops);
  const pts: string[] = [];
  for (let i = 0; i <= 720; i++) {
    const t = (i / 720) * Math.PI * 2;
    const x = c + R * Math.cos(t + turn) + r * Math.cos((loops + 1) * t + turn);
    const y = c + R * Math.sin(t + turn) + r * Math.sin((loops + 1) * t + turn);
    pts.push(`${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  const dots = Array.from({ length: loops }, (_, j) => {
    const a = ((2 * j + 1) * Math.PI) / loops + turn;
    return [c + (R - r * 0.55) * Math.cos(a), c + (R - r * 0.55) * Math.sin(a)];
  });
  return (
    <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} className="absolute inset-0 m-auto" aria-hidden="true">
      {dots.map(([x, y], i) => (
        <motion.circle
          key={i}
          cx={x}
          cy={y}
          r={2.8}
          fill="var(--color-haldi)"
          initial={{ opacity: reduce ? 1 : 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: reduce ? 0 : 1.2 + i * 0.04, duration: 0.3 }}
        />
      ))}
      <motion.path
        d={`M${pts.join('L')}Z`}
        fill="none"
        stroke="var(--color-chalk)"
        strokeWidth={1.8}
        strokeLinejoin="round"
        initial={{ pathLength: reduce ? 1 : 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: reduce ? 0 : 1.6, ease: [0.16, 1, 0.3, 1] }}
      />
    </svg>
  );
}
