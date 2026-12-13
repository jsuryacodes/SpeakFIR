import { QuietKolam } from '../components/ClosingKolam.tsx';
import { BarPair } from './charts/BarPair.tsx';
import { CompareBars } from './charts/CompareBars.tsx';
import { DotFunnel } from './charts/DotFunnel.tsx';
import { LineTrend } from './charts/LineTrend.tsx';
import { CLOSING, SOURCES } from './data.ts';
import { StatCards } from './StatCards.tsx';
import { Timeline } from './Timeline.tsx';

const Divider = () => (
  <div className="my-14 flex justify-center lg:my-20">
    <QuietKolam size={48} />
  </div>
);

/** "Why this can't wait": the sourced data story on /about. English only for now; the figures are numbers. */
export function WhyNow() {
  return (
    <section aria-labelledby="why" lang="en" dir="ltr" className="mx-auto max-w-6xl px-5 py-16 lg:py-24">
      <h2 id="why" className="display text-[clamp(1.9rem,6vw,3rem)] leading-[1.1]">
        Why this can’t wait
      </h2>
      <p className="mt-4 max-w-2xl text-muted">Every figure below links to its source, numbered in the list at the end. Estimates are marked as estimates.</p>
      <div className="mt-10">
        <StatCards />
      </div>

      <Divider />
      <div className="grid gap-6 lg:grid-cols-2">
        <DotFunnel />
        <LineTrend />
        <BarPair />
        <CompareBars />
      </div>

      <Divider />
      <h3 className="display text-[clamp(1.6rem,5vw,2.25rem)] leading-tight">How we got here</h3>
      <div className="mt-8 max-w-3xl">
        <Timeline />
      </div>

      <Divider />
      <h3 id="sources" className="display text-2xl">Sources</h3>
      <ol className="mt-4 flex list-decimal flex-col ps-6 text-sm text-muted marker:tabular-nums">
        {SOURCES.map((s) => (
          <li key={s.url}>
            <a href={s.url} target="_blank" rel="noopener" className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-chalk [overflow-wrap:anywhere]">
              {s.label}
            </a>
          </li>
        ))}
      </ol>

      <p className="display mt-16 max-w-3xl text-[clamp(1.4rem,4.5vw,2rem)] leading-snug">{CLOSING}</p>
    </section>
  );
}
