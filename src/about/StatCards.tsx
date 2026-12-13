import { motion } from 'motion/react';
import { useReveal, SourceLine } from './charts/Frame.tsx';
import { STATS } from './data.ts';

/** The four headline figures. An estimate says so on the card. */
export function StatCards() {
  const reveal = useReveal();
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {STATS.map((s, i) => (
        <motion.li
          key={s.value}
          className="flex flex-col gap-2 rounded-[var(--radius-field)] bg-neel-raised p-5"
          {...reveal({ opacity: 0, y: 16 }, { opacity: 1, y: 0 }, { delay: i * 0.08 })}
        >
          <span className="display tabular text-[clamp(2.5rem,9vw,3.25rem)] leading-none text-haldi">{s.value}</span>
          <span className="text-base">{s.text}</span>
          {s.estimate && <span className="self-start rounded-full px-2.5 py-0.5 text-sm text-muted ring-1 ring-muted/50">estimate</span>}
          <div className="mt-auto">
            <SourceLine sources={s.sources} />
          </div>
        </motion.li>
      ))}
    </ul>
  );
}
