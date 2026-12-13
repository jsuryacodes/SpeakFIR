import { motion } from 'motion/react';
import { LANGUAGE } from '../data.ts';
import { Frame, useReveal } from './Frame.tsx';

const W = 320, ROW = 60, BAR = 18;

/** Chart 4: the language barrier. Shares of people out of 100%, each bar on the same 0 to 100 scale. */
export function CompareBars() {
  const reveal = useReveal();
  const bars = LANGUAGE.bars;
  const label = `${bars.map((b) => `${b.label}: ${b.value}% (${b.note})`).join('. ')}. ${LANGUAGE.internet.text} (${LANGUAGE.internet.note}).`;
  return (
    <Frame
      title={LANGUAGE.title}
      label={label}
      table={{ head: ['Measure', 'Share (%)', 'Survey'], rows: bars.map((b) => [b.label, b.value, b.note]) }}
      sources={LANGUAGE.sources}
      after={
        <ul className="flex flex-col gap-2 border-t border-chalk/10 pt-4">
          {[LANGUAGE.internet, LANGUAGE.tongues].map((f) => (
            <li key={f.text} className="text-base">
              {f.text} <span className="text-sm text-muted">({f.note})</span>
            </li>
          ))}
        </ul>
      }
    >
      <svg viewBox={`0 0 ${W} ${bars.length * ROW}`} width="100%" aria-hidden="true" className="block" fontSize={14}>
        {bars.map((b, i) => {
          const y = i * ROW;
          return (
            <g key={b.label}>
              <text x={0} y={y + 18} fill="var(--color-chalk)">{b.label}</text>
              <text x={W} y={y + 18} textAnchor="end" fill="var(--color-chalk)" fontWeight={600} className="tabular">{b.value}%</text>
              <rect x={0} y={y + 28} width={W} height={BAR} rx={4} fill="var(--color-chalk)" fillOpacity={0.1} />
              <motion.rect
                x={0}
                y={y + 28}
                width={(b.value / 100) * W}
                height={BAR}
                rx={4}
                fill={i === 0 ? 'var(--color-haldi)' : 'var(--color-chalk)'}
                style={{ transformBox: 'fill-box', transformOrigin: 'left' }}
                {...reveal({ scaleX: 0 }, { scaleX: 1 }, { delay: i * 0.15, duration: 0.9 })}
              />
            </g>
          );
        })}
      </svg>
    </Frame>
  );
}
