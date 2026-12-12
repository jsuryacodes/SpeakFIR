import { motion, useReducedMotion } from 'motion/react';

/**
 * The closed figure for one complaint. The reference number seeds it (6, 8, 10 or 12 loops, their size and turn),
 * so every complaint gets its own drawing, and the same one wherever it appears.
 */
export function figure(seed: string, size: number) {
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
  return { path: `M${pts.join('L')}Z`, dots, loops };
}

/**
 * The threshold line closes into a complete figure around the reference number, in one continuous stroke at a pen's
 * steady pace. Each dot starts faint and lights in turmeric as the line passes it. `delay` and `duration` are in
 * seconds; `still` (or reduced motion) draws it complete at once.
 */
export function ClosingKolam({ seed, size = 280, delay = 0, duration = 1.6, still = false }: { seed: string; size?: number; delay?: number; duration?: number; still?: boolean }) {
  const reduce = useReducedMotion() || still;
  const { path, dots, loops } = figure(seed, size);
  return (
    <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} className="absolute inset-0 m-auto" aria-hidden="true">
      {dots.map(([x, y], i) => (
        <motion.circle
          key={i}
          cx={x}
          cy={y}
          r={size / 100}
          initial={reduce ? false : { fill: 'var(--color-muted)', opacity: 0.3, scale: 1 }}
          animate={{ fill: 'var(--color-haldi)', opacity: 1, scale: [1, 1.7, 1] }}
          // The pen reaches inner loop i at (2i + 1) / (2 * loops) of the way round.
          transition={{ delay: reduce ? 0 : delay + ((2 * i + 1) / (2 * loops)) * duration, duration: 0.35, ease: 'easeOut' }}
          style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
        />
      ))}
      <motion.path
        d={path}
        fill="none"
        stroke="var(--color-chalk)"
        strokeWidth={size >= 280 ? 2 : 1.8}
        strokeLinejoin="round"
        strokeLinecap="round"
        initial={reduce ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ delay, duration, ease: 'linear' }}
      />
    </svg>
  );
}

/** A small, still kolam for quiet moments: nothing saved yet, the microphone blocked, a slow connection. */
export function QuietKolam({ size = 64 }: { size?: number }) {
  return (
    <span aria-hidden="true" className="relative inline-grid shrink-0 opacity-80" style={{ width: size, height: size }}>
      <ClosingKolam seed="284613" size={size} still />
    </span>
  );
}

/**
 * The same figure, small and still, inked on the letter like a stamp. Prints as a plain line drawing.
 * `press` stamps it on: it lands from 1.15 to 1 as the ink spreads and settles (`delay` in seconds). It stamps when it
 * comes into view, so on a phone, where the letter is further down, it is pressed as you reach it.
 */
export function KolamSeal({ seed, size = 56, press = false, delay = 0, onPressed }: { seed: string; size?: number; press?: boolean; delay?: number; onPressed?: () => void }) {
  const { path, dots } = figure(seed, 100);
  const reduce = useReducedMotion();
  const animate = !reduce && press;
  const t = { delay, duration: 0.32, ease: [0.3, 0, 0.2, 1] as const };
  return (
    <motion.svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      aria-hidden="true"
      className="seal shrink-0 -rotate-6 text-link"
      initial={animate ? { scale: 1.15, opacity: 0 } : false}
      whileInView={{ scale: 1, opacity: 1 }}
      viewport={{ once: true, amount: 0.8 }}
      transition={t}
      onAnimationComplete={animate ? onPressed : undefined}
    >
      <motion.path
        d={path}
        fill="none"
        stroke="currentColor"
        strokeLinejoin="round"
        initial={animate ? { strokeWidth: 5, strokeOpacity: 0.55 } : { strokeWidth: 2.4 }}
        whileInView={{ strokeWidth: 2.4, strokeOpacity: 1 }}
        viewport={{ once: true, amount: 0.8 }}
        transition={{ ...t, duration: 0.5 }}
      />
      {dots.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={2.4} fill="currentColor" />
      ))}
    </motion.svg>
  );
}
