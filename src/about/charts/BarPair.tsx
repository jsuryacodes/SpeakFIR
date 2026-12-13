import { motion } from 'motion/react';
import { CYBER } from '../data.ts';
import { Frame, useReveal } from './Frame.tsx';

const W = 320, H = 230, T = 52, B = 28, BAR = 40;
const fmt = (n: number) => n.toLocaleString('en-IN');

/** One panel of bars on its own zero-based scale, labelled directly. */
function Panel({ x0, width, title, data, color, format, delay }: { x0: number; width: number; title: string; data: [number, number][]; color: string; format: (v: number) => string; delay: number }) {
  const reveal = useReveal();
  const max = Math.max(...data.map(([, v]) => v));
  const step = width / data.length;
  const h = (v: number) => (v / max) * (H - T - B);
  return (
    <g>
      <text x={x0} y={18} fill="var(--color-chalk)" fontWeight={600}>{title}</text>
      <line x1={x0} x2={x0 + width - 8} y1={H - B} y2={H - B} stroke="var(--color-muted)" strokeOpacity={0.4} />
      {data.map(([year, v], i) => {
        const cx = x0 + step * i + step / 2 - 4;
        return (
          <g key={year}>
            <motion.rect
              x={cx - BAR / 2}
              y={H - B - h(v)}
              width={BAR}
              height={h(v)}
              rx={3}
              fill={color}
              style={{ transformBox: 'fill-box', transformOrigin: 'bottom' }}
              {...reveal({ scaleY: 0 }, { scaleY: 1 }, { delay: delay + i * 0.15, duration: 0.8 })}
            />
            <motion.text x={cx} y={H - B - h(v) - 8} textAnchor="middle" fill="var(--color-chalk)" className="tabular" {...reveal({ opacity: 0 }, { opacity: 1 }, { delay: delay + i * 0.15 + 0.6 })}>
              {format(v)}
            </motion.text>
            <text x={cx} y={H - 8} textAnchor="middle" fill="var(--color-muted)" className="tabular">{year}</text>
          </g>
        );
      })}
    </g>
  );
}

/** Chart 2: cyber fraud complaints against money lost. No money-lost bar for 2022, because there is no figure. */
export function BarPair() {
  const label = `Cyber fraud complaints on the national portal, in lakh: ${CYBER.complaints.map(([a, v]) => `${a}, ${v}`).join('; ')}. Money lost, in rupees crore: ${CYBER.lost.map(([a, v]) => `${a}, ${fmt(v)}`).join('; ')}. No figure for 2022.`;
  const lost = new Map(CYBER.lost);
  return (
    <Frame
      title={CYBER.title}
      label={label}
      table={{
        head: ['Year', 'Complaints (lakh)', 'Money lost (₹ crore)'],
        rows: CYBER.complaints.map(([a, v]) => [a, v, lost.has(a) ? fmt(lost.get(a)!) : 'no figure']),
      }}
      sources={CYBER.sources}
      after={
        <>
          <p className="border-s-2 border-haldi ps-3 text-base">{CYBER.callout}</p>
          <p className="text-sm text-muted">
            NCRB cyber crime cases: {CYBER.ncrbCases.map(([a, v]) => `${fmt(v)} (${a})`).join(', ')}.
          </p>
        </>
      }
    >
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" aria-hidden="true" className="block overflow-visible" fontSize={14}>
        <text x={0} y={36} fill="var(--color-muted)">lakh</text>
        <text x={176} y={36} fill="var(--color-muted)">₹ crore</text>
        <Panel x0={0} width={168} title="Complaints" data={CYBER.complaints} color="var(--color-chalk)" format={String} delay={0} />
        <Panel x0={176} width={144} title="Money lost" data={CYBER.lost} color="var(--color-sindoor)" format={fmt} delay={0.5} />
      </svg>
    </Frame>
  );
}
