import { useReducedMotion, type TargetAndTransition, type Transition } from 'motion/react';
import type { ReactNode } from 'react';
import { sourceNo, type Source } from '../data.ts';

const EXPO = [0.16, 1, 0.3, 1] as const;
export const VIEW = { once: true, amount: 0.4 } as const;

/**
 * Props for a motion element that moves from `from` to its final state when it scrolls into view.
 * With reduced motion it gets nothing, so it renders in its final state at once.
 */
export function useReveal() {
  const reduce = useReducedMotion();
  return (from: TargetAndTransition, to: TargetAndTransition, transition: Transition = {}) =>
    reduce ? {} : { initial: from, whileInView: to, viewport: VIEW, transition: { duration: 0.6, ease: EXPO, ...transition } };
}

/** "Source:" and numbered links into the Sources list, each a 44px tap target. */
export function SourceLine({ sources }: { sources: Source[] }) {
  return (
    <p className="flex flex-wrap items-center gap-x-4 text-sm text-muted">
      <span>Source:</span>
      {sources.map((s) => (
        <a key={s.url} href={s.url} target="_blank" rel="noopener" className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-chalk">
          [{sourceNo(s)}] {s.label}
        </a>
      ))}
    </p>
  );
}

export type Table = { head: string[]; rows: (string | number)[][] };

/** A chart card: the takeaway as its title, the drawing for sighted readers, the same numbers as a table for screen readers. */
export function Frame({ title, label, table, sources, children, after, className = '' }: { title: string; label: string; table: Table; sources: Source[]; children: ReactNode; after?: ReactNode; className?: string }) {
  return (
    <figure className={`flex flex-col gap-4 rounded-[var(--radius-field)] bg-neel-raised p-4 sm:p-6 ${className}`}>
      <h3 className="display text-xl leading-tight sm:text-2xl">{title}</h3>
      <div role="img" aria-label={label}>
        {children}
      </div>
      <div className="sr-only">
      <table>
        <caption>{title}</caption>
        <thead>
          <tr>
            {table.head.map((h) => (
              <th key={h} scope="col">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((r, i) => (
            <tr key={i}>
              {r.map((c, j) => (j === 0 ? <th key={j} scope="row">{c}</th> : <td key={j}>{c}</td>))}
            </tr>
          ))}
        </tbody>
      </table>
      </div>
      {after}
      <SourceLine sources={sources} />
    </figure>
  );
}
