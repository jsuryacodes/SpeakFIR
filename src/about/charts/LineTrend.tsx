import { motion } from 'motion/react';
import { WOMEN } from '../data.ts';
import { Frame, useReveal } from './Frame.tsx';

// viewBox units are close to CSS pixels at 360px wide, so 14-unit labels never render below 12px.
const W = 320, H = 220, L = 10, R = 36, T = 28, B = 30, MAX = 5;
const x = (year: number) => L + ((year - 2014) / 10) * (W - L - R);
const y = (v: number) => T + (1 - v / MAX) * (H - T - B);
const line = (pts: [number, number][]) => pts.map(([a, v], i) => `${i ? 'L' : 'M'}${x(a).toFixed(1)} ${y(v).toFixed(1)}`).join('');

/** Chart 1: crimes against women registered, in lakh. The years with no figure are a dashed gap, never a guess. */
export function LineTrend() {
  const reveal = useReveal();
  const p = WOMEN.points;
  const before = p.filter(([a]) => a <= 2015);
  const after = p.filter(([a]) => a >= 2019);
  const gap: [number, number][] = [before.at(-1)!, after[0]];
  const labelled: Record<number, 'above' | 'below'> = { 2014: 'above', 2020: 'below', 2024: 'above' };
  const label = `Crimes against women registered in India, in lakh: ${p.map(([a, v]) => `${a}, ${v}`).join('; ')}. No figures shown for 2016 to 2018.`;

  return (
    <Frame
      title={WOMEN.title}
      label={label}
      table={{ head: ['Year', 'Crimes against women registered (lakh)'], rows: p }}
      sources={WOMEN.sources}
      after={<p className="text-sm text-muted">{WOMEN.footnote}</p>}
    >
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" aria-hidden="true" className="block overflow-visible" fontSize={14}>
        <line x1={L} x2={W - R} y1={y(0)} y2={y(0)} stroke="var(--color-muted)" strokeOpacity={0.4} />
        <line x1={L} x2={W - R} y1={y(MAX)} y2={y(MAX)} stroke="var(--color-muted)" strokeOpacity={0.2} strokeDasharray="2 4" />
        <text x={L} y={y(MAX) - 8} fill="var(--color-muted)">5 lakh</text>
        <text x={W - R + 6} y={y(0) + 5} fill="var(--color-muted)">0</text>

        <motion.path d={line(before)} fill="none" stroke="var(--color-haldi)" strokeWidth={3} strokeLinecap="round" {...reveal({ pathLength: 0 }, { pathLength: 1 }, { duration: 0.4, ease: 'linear' })} />
        <motion.path d={line(gap)} fill="none" stroke="var(--color-muted)" strokeWidth={2} strokeDasharray="4 5" {...reveal({ opacity: 0 }, { opacity: 1 }, { delay: 0.4 })} />
        <motion.path d={line(after)} fill="none" stroke="var(--color-haldi)" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" {...reveal({ pathLength: 0 }, { pathLength: 1 }, { delay: 0.6, duration: 1.2, ease: 'linear' })} />
        <motion.text x={x(2017)} y={y(2.6)} textAnchor="middle" fill="var(--color-muted)" {...reveal({ opacity: 0 }, { opacity: 1 }, { delay: 0.5 })}>
          2016–18: no data
        </motion.text>

        {p.map(([a, v], i) => (
          <motion.circle key={a} cx={x(a)} cy={y(v)} r={4} fill="var(--color-chalk)" {...reveal({ opacity: 0 }, { opacity: 1 }, { delay: 0.3 + i * 0.15, duration: 0.3 })} />
        ))}
        {p.filter(([a]) => labelled[a]).map(([a, v]) => (
          <motion.text
            key={a}
            x={x(a)}
            y={y(v) + (labelled[a] === 'above' ? -12 : 24)}
            textAnchor={a === 2014 ? 'start' : 'middle'}
            fill="var(--color-chalk)"
            className="tabular"
            fontWeight={600}
            {...reveal({ opacity: 0 }, { opacity: 1 }, { delay: 1.6 })}
          >
            {a === 2024 ? `${v} lakh` : v}
          </motion.text>
        ))}

        {[2014, 2019, 2024].map((a) => (
          <text key={a} x={x(a)} y={H - 6} textAnchor={a === 2014 ? 'start' : 'middle'} fill="var(--color-muted)" className="tabular">
            {a}
          </text>
        ))}
      </svg>
    </Frame>
  );
}
