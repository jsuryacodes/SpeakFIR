import { motion, useReducedMotion } from 'motion/react';
import { FUNNEL } from '../data.ts';
import { Frame, VIEW } from './Frame.tsx';

type Kind = 'fir' | 'reported' | 'never';
const FILL: Record<Kind, string> = { fir: 'var(--color-chalk)', reported: 'var(--color-haldi)', never: 'var(--color-sindoor)' };
const DIM: Record<Kind, number> = { fir: 1, reported: 1, never: 0.75 };
// Each dot starts as chalk (100 crimes); the never-reported dim first, then the reported-but-no-FIR turn haldi.
const START: Record<Kind, number> = { fir: 0, never: 0.3, reported: 1.4 };
const R = 3.8;

/** One dot, or half of one for a fractional count (7.5). */
function Dot({ i, kind, half }: { i: number; kind: Kind; half?: 'left' | 'right' }) {
  const cx = (i % 10) * 10 + 5;
  const cy = Math.floor(i / 10) * 10 + 5;
  const props = {
    fill: FILL[kind],
    fillOpacity: DIM[kind],
    variants: {
      hidden: { fill: 'var(--color-chalk)', fillOpacity: 1 },
      show: { fill: FILL[kind], fillOpacity: DIM[kind], transition: { delay: START[kind] + i * 0.012, duration: 0.35 } },
    },
  };
  if (!half) return <motion.circle cx={cx} cy={cy} r={R} {...props} />;
  const sweep = half === 'left' ? 0 : 1;
  return <motion.path d={`M${cx} ${cy - R}A${R} ${R} 0 0 ${sweep} ${cx} ${cy + R}Z`} {...props} />;
}

function Grid({ reported, fir }: { reported: number; fir: number }) {
  return (
    <svg viewBox="0 0 100 100" width="100%" aria-hidden="true" className="block max-w-[22rem]">
      {Array.from({ length: 100 }, (_, i) => {
        const kind: Kind = i < fir ? 'fir' : i < reported ? 'reported' : 'never';
        const part = reported - i;
        if (part > 0 && part < 1)
          return (
            <g key={i}>
              <Dot i={i} kind="reported" half="left" />
              <Dot i={i} kind="never" half="right" />
            </g>
          );
        return <Dot key={i} i={i} kind={kind} />;
      })}
    </svg>
  );
}

function Key({ kind, children, delay }: { kind: Kind; children: string; delay: number }) {
  return (
    <motion.li className="flex items-center gap-3 text-base" variants={{ hidden: { opacity: 0 }, show: { opacity: 1, transition: { delay } } }}>
      <svg viewBox="0 0 10 10" width={14} height={14} aria-hidden="true" className="shrink-0">
        <circle cx={5} cy={5} r={5} fill={FILL[kind]} fillOpacity={DIM[kind]} />
      </svg>
      {children}
    </motion.li>
  );
}

/** Chart 3, the centre of the page: 100 dots for 100 crimes, and what became of them (CHRI 2015, Delhi). */
export function DotFunnel() {
  // One trigger per grid, so all 100 dots and the key play as one sequence. With reduced motion: final state at once.
  const play = useReducedMotion() ? {} : { initial: 'hidden', whileInView: 'show', viewport: VIEW };
  const [all, harassment] = FUNNEL.rows;
  const label =
    `Of 100 crimes in Delhi, ${all.reported} were reported and about ${all.fir} became an FIR (estimate). ` +
    `Of 100 cases of sexual harassment in Delhi, ${harassment.reported} were reported and ${harassment.fir} became an FIR.`;
  return (
    <Frame
      title={FUNNEL.title}
      label={label}
      table={{
        head: ['Of 100', 'Reported', 'Became an FIR'],
        rows: FUNNEL.rows.map((r) => [r.name, r.reported, r.firEstimate ? `about ${r.fir} (estimate)` : r.fir]),
      }}
      sources={FUNNEL.sources}
      className="lg:col-span-2"
    >
      <div className="grid gap-10 sm:grid-cols-2">
        {FUNNEL.rows.map((r) => (
          <motion.div key={r.name} className="flex flex-col gap-4" {...play}>
            <p className="display text-lg">{r.name}: 100 crimes</p>
            <Grid reported={r.reported} fir={r.fir} />
            <ul className="flex flex-col gap-1.5">
              <Key kind="fir" delay={START.reported + 1}>{r.firEstimate ? `About ${r.fir} became an FIR (estimate)` : `${r.fir} became an FIR`}</Key>
              <Key kind="reported" delay={START.reported + 0.6}>{`Reported, but no FIR (${r.reported} reported in all)`}</Key>
              <Key kind="never" delay={START.never + 0.6}>Never reported</Key>
            </ul>
          </motion.div>
        ))}
      </div>
    </Frame>
  );
}
