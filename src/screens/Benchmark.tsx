import { useEffect, useMemo, useState } from 'react';
import { LABELLED, STORIES, pct, score, type Score, type Tally } from '../../shared/benchmark/score.ts';
import { FIELD_NAME } from '../../shared/explain.ts';
import { analyze } from '../../shared/extract.ts';
import type { Analysis } from '../../shared/schema.ts';
import { KolamMark } from '../components/Icons.tsx';

const LANG_NAME: Record<string, string> = { en: 'English', hinglish: 'Hinglish', hi: 'Hindi' };
/** The server allows 40 AI calls per 10 minutes; one call every 1.5 s stays well inside it and leaves room for the app. */
const GAP_MS = 1500;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

type AiState =
  | { status: 'idle' }
  | { status: 'running'; done: number }
  | { status: 'done'; score: Score; failed: number; ms: number }
  | { status: 'stopped'; message: string };

/** /benchmark: the labelled stories, read in this browser by the offline reader, and optionally by AI mode. */
export function Benchmark() {
  const basic = useMemo(() => {
    const t0 = performance.now();
    const s = score(STORIES.map((x) => analyze(x.story)));
    return { score: s, ms: performance.now() - t0 };
  }, []);
  const [provider, setProvider] = useState<string | null | undefined>(undefined);
  const [ai, setAi] = useState<AiState>({ status: 'idle' });
  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((h) => setProvider(h.provider ?? null))
      .catch(() => setProvider(null));
  }, []);

  const runAI = async () => {
    setAi({ status: 'running', done: 0 });
    const readings: (Analysis | null)[] = [];
    let failed = 0;
    const t0 = performance.now();
    for (const [i, s] of STORIES.entries()) {
      if (i) await wait(GAP_MS);
      try {
        const res = await fetch('/api/analyze', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ story: s.story, lang: s.lang, answers: [], final: true }),
          signal: AbortSignal.timeout(30_000),
        });
        if (res.status === 429) {
          setAi({ status: 'stopped', message: `Stopped after ${i} stories: the server's limit of 40 AI calls per 10 minutes was reached. Try again in a few minutes.` });
          return;
        }
        const data = (await res.json()) as Analysis;
        // A fallback reading is the offline reader's, not the AI's: it counts as an AI miss.
        if (!res.ok || data.mode !== 'ai') throw new Error('fallback');
        readings.push(data);
      } catch {
        failed++;
        readings.push(null);
      }
      setAi({ status: 'running', done: i + 1 });
    }
    setAi({ status: 'done', score: score(readings), failed, ms: performance.now() - t0 });
  };

  const aiScore = ai.status === 'done' ? ai.score : null;
  const langs = Object.keys(basic.score.byLang);

  return (
    <div className="min-h-dvh text-chalk">
      <header className="mx-auto flex h-16 max-w-4xl items-center gap-3 px-5">
        <a href="/" translate="no" className="display me-auto inline-flex items-center gap-2 text-xl tracking-tight sm:text-2xl">
          <KolamMark />
          SpeakFIR
        </a>
        <a href="/about" className="text-sm text-muted underline-offset-4 hover:text-chalk hover:underline">About</a>
      </header>
      <main id="main" className="mx-auto max-w-4xl px-5 pb-16">
        <h1 className="display mt-6 text-[clamp(2rem,6vw,3.2rem)] leading-tight">How accurate is the reader?</h1>
        <p className="mt-3 max-w-2xl text-muted">
          {STORIES.length} hand-labelled complaint stories in English, Hinglish and Hindi, read just now in your browser by SpeakFIR's own offline reader: no
          server, no AI. A detail counts as right when the reader's output contains the labelled answer. Misses are shown as they are.
        </p>

        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          <Stat label="Overall accuracy" value={`${pct(basic.score.overall)}%`} sub={`${basic.score.overall.right} of ${basic.score.overall.total} checks`} />
          <Stat label="Labelled checks" value={String(basic.score.overall.total)} sub={`across ${STORIES.length} stories`} />
          <Stat label="Time to read all" value={`${Math.max(1, Math.round(basic.ms))} ms`} sub="on this device" />
        </div>

        <section className="mt-10">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="display me-auto text-2xl">Basic vs AI</h2>
            <button
              type="button"
              onClick={() => void runAI()}
              disabled={!provider || ai.status === 'running'}
              className="rounded-full bg-haldi px-5 py-2.5 font-semibold text-neel disabled:cursor-not-allowed disabled:opacity-50"
            >
              {ai.status === 'running' ? `Running ${ai.done} of ${STORIES.length}…` : 'Run with AI'}
            </button>
          </div>
          <p className="mt-2 text-sm text-muted" aria-live="polite">
            {provider === undefined
              ? 'Checking whether AI mode is set up…'
              : !provider
                ? 'AI mode is not set up on this server (no API key), so only the offline reader can be measured here.'
                : ai.status === 'stopped'
                  ? ai.message
                  : ai.status === 'done'
                    ? `AI mode read ${STORIES.length - ai.failed} of ${STORIES.length} stories in ${Math.round(ai.ms / 1000)} s.${ai.failed ? ` ${ai.failed} fell back or failed and count as misses.` : ''}`
                    : `Sends the ${STORIES.length} labelled stories (no one's real complaint) to AI mode, one every ${GAP_MS / 1000} s.`}
          </p>

          <Table
            caption="By detail"
            rows={LABELLED.filter((f) => basic.score.byField[f]).map((f) => [f === 'offence' ? 'BNS section' : FIELD_NAME[f], basic.score.byField[f]!, aiScore?.byField[f]])}
            ai={!!aiScore}
          />
          <Table caption="By language" rows={langs.map((l) => [LANG_NAME[l] ?? l, basic.score.byLang[l], aiScore?.byLang[l]])} ai={!!aiScore} />
          <Table caption="Overall" rows={[['All checks', basic.score.overall, aiScore?.overall]]} ai={!!aiScore} />
        </section>

        <section className="mt-10">
          <h2 className="display text-2xl">Misses (offline reader)</h2>
          <ul className="mt-3 grid gap-1 text-sm text-muted sm:grid-cols-2">
            {basic.score.misses.map((m) => (
              <li key={`${m.id}-${m.field}`}>
                <span className="font-mono text-chalk">{m.id}</span> {m.field === 'offence' ? 'BNS section' : FIELD_NAME[m.field]}
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  );
}

const Stat = ({ label, value, sub }: { label: string; value: string; sub: string }) => (
  <div className="glass rounded-2xl p-5">
    <p className="text-sm text-muted">{label}</p>
    <p className="display tabular mt-1 text-4xl">{value}</p>
    <p className="mt-1 text-sm text-muted">{sub}</p>
  </div>
);

const cell = (t?: Tally) => (t ? `${pct(t)}% (${t.right}/${t.total})` : '–');

function Table({ caption, rows, ai }: { caption: string; rows: [string, Tally, Tally | undefined][]; ai: boolean }) {
  return (
    <table className="mt-6 w-full text-left text-sm">
      <caption className="mb-2 text-left font-semibold">{caption}</caption>
      <thead className="text-muted">
        <tr className="border-b border-chalk/15">
          <th scope="col" className="py-2 font-normal">Detail</th>
          <th scope="col" className="py-2 font-normal">Basic (offline)</th>
          <th scope="col" className="py-2 font-normal">AI</th>
        </tr>
      </thead>
      <tbody className="tabular">
        {rows.map(([name, b, a]) => (
          <tr key={name} className="border-b border-chalk/10">
            <th scope="row" className="py-2 font-normal">{name}</th>
            <td className="py-2">{cell(b)}</td>
            <td className="py-2 text-muted">{ai ? cell(a) : 'not run'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
