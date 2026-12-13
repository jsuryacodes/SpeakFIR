import { motion } from 'motion/react';
import { figure } from '../components/ClosingKolam.tsx';
import { useReveal, SourceLine } from './charts/Frame.tsx';
import { TIMELINE } from './data.ts';

/** A small kolam as the timeline's node: chalk for history, a larger haldi one for SpeakFIR. */
function Node({ i, final }: { i: number; final?: boolean }) {
  const { path, dots } = figure(String(284613 + i * 1111), 100);
  const size = final ? 52 : 36;
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true" className={`shrink-0 bg-neel ${final ? 'text-haldi' : 'text-chalk'}`}>
      <path d={path} fill="none" stroke="currentColor" strokeWidth={final ? 3.5 : 4} strokeLinejoin="round" />
      {dots.map(([x, y], k) => (
        <circle key={k} cx={x} cy={y} r={4} fill="var(--color-haldi)" />
      ))}
    </svg>
  );
}

/** From the 2011 Census to SpeakFIR, one line each on why it matters. */
export function Timeline() {
  const reveal = useReveal();
  return (
    <ol className="relative flex flex-col gap-8 before:absolute before:start-[25px] before:top-2 before:bottom-8 before:w-px before:bg-chalk/20">
      {TIMELINE.map((m, i) => (
        <motion.li key={m.when + m.what} className="relative grid grid-cols-[52px_minmax(0,1fr)] gap-4" {...reveal({ opacity: 0, y: 16 }, { opacity: 1, y: 0 })}>
          <span className="flex justify-center">
            <Node i={i} final={m.final} />
          </span>
          <div className="flex flex-col gap-1">
            <span className={`display tabular ${m.final ? 'text-2xl text-haldi' : 'text-lg text-haldi'}`}>{m.when}</span>
            <p className={m.final ? 'display text-xl leading-snug' : ''}>{m.what}</p>
            {m.why && <p className="text-base text-muted">{m.why}</p>}
            {m.sources.length > 0 && <SourceLine sources={m.sources} />}
          </div>
        </motion.li>
      ))}
    </ol>
  );
}
