import { useEffect, useMemo, useState } from 'react';
import { FALLBACK_TEXT, FIELD_NAME, questionReason, triggerWords } from '../../shared/explain.ts';
import { analyze, crossCheck, type Answer } from '../../shared/extract.ts';
import { FIELDS, type Analysis, type Fallback, type Trace } from '../../shared/schema.ts';
import { fingerprint } from '../../shared/seal.ts';
import type { Remote } from '../flow.ts';
import type { Saved } from '../letter.ts';
import { Icon } from './Icons.tsx';

export interface AiRun {
  status: 'used' | 'fallback';
  reason?: Fallback;
  ms: number;
}

type State = 'idle' | 'running' | 'done' | 'skipped' | 'failed';
const DOT: Record<State, string> = {
  idle: 'bg-muted/30',
  running: 'bg-haldi animate-pulse motion-reduce:animate-none',
  done: 'bg-[#4ade80]',
  skipped: 'bg-transparent ring-1 ring-muted/50',
  failed: 'bg-[#f87171]',
};
const CONF: Record<Trace['confidence'], string> = {
  found: 'text-[#4ade80]',
  inferred: 'text-haldi',
  missing: 'text-muted/70',
};
const ms = (n?: number | null) => (n == null ? '' : n < 1 ? `${n.toFixed(2)} ms` : `${Math.round(n).toLocaleString('en-IN')} ms`);
const clip = (s: string, n = 90) => (s.length > n ? `${s.slice(0, n)}…` : s);

/**
 * "Under the hood": a live view of how SpeakFIR reads the story. Everything here is worked out again on this device
 * from what is already on screen. Nothing is logged or sent anywhere.
 */
export function UnderTheHood(p: {
  story: string;
  answers: Answer[];
  analysis: Analysis;
  remote: Remote | null;
  useAI: boolean;
  aiRun: AiRun | null;
  /** Why AI mode was not tried at all, if it was not. */
  aiSkip: Fallback | null;
  busy: boolean;
  listening: boolean;
  voiceMs: number;
  opened?: Saved;
  onClose: () => void;
}) {
  const { story, answers, analysis, remote } = p;
  // On a wide screen the drawer sits beside the app instead of over it.
  useEffect(() => {
    document.body.classList.add('hood-open');
    return () => document.body.classList.remove('hood-open');
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && p.onClose();
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [p.onClose]);

  const local = useMemo(() => {
    const t = { read: 0, questions: 0 };
    return { a: analyze(story, answers, undefined, t), t };
  }, [story, answers]);
  const checkMs = useMemo(() => {
    if (!remote || !p.useAI) return null;
    const t0 = performance.now();
    crossCheck(remote.analysis, local.a, story, answers);
    return performance.now() - t0;
  }, [remote, p.useAI, local, story, answers]);
  const [hash, setHash] = useState<{ hex: string; ms: number } | null>(null);
  useEffect(() => {
    setHash(null);
    if (!p.opened) return;
    const t0 = performance.now();
    fingerprint(p.opened)
      .then((hex) => setHash({ hex, ms: performance.now() - t0 }))
      .catch(() => {}); // Web Crypto needs https or localhost
  }, [p.opened]);

  const has = !!story.trim();
  const aiReason = p.aiRun?.status === 'fallback' ? p.aiRun.reason ?? 'error' : p.aiSkip;
  const steps: { name: string; api: boolean; state: State; ms?: number | null; note?: string; flash?: unknown }[] = [
    { name: 'Voice', api: true, state: p.listening ? 'running' : p.voiceMs ? 'done' : 'idle', ms: p.voiceMs || null, note: 'browser speech recognition' },
    { name: 'Our reader', api: false, state: has ? 'done' : 'idle', ms: has ? local.t.read : null, flash: local },
    { name: 'Gap questions', api: false, state: has ? 'done' : 'idle', ms: has ? local.t.questions : null, note: has ? `${analysis.questions.length} left to ask` : undefined, flash: local },
    {
      name: 'AI polish',
      api: true,
      state: p.busy ? 'running' : p.aiRun?.status === 'used' && p.useAI ? 'done' : p.aiRun?.status === 'fallback' ? 'failed' : 'skipped',
      ms: p.aiRun?.ms,
      note: aiReason ? `fell back: ${FALLBACK_TEXT[aiReason]}` : undefined,
    },
    { name: 'Cross-check', api: false, state: checkMs != null ? 'done' : 'skipped', ms: checkMs, note: checkMs == null ? 'runs on AI answers only' : undefined },
    { name: 'Letter + hash', api: false, state: hash ? 'done' : 'idle', ms: hash?.ms, note: hash ? undefined : 'made when you confirm' },
  ];

  // Why each question was asked: answered ones as the reader saw them at the time, then the ones still to come.
  const asked = useMemo(
    () => [
      ...answers.map((a, i) => {
        const before = analyze(story, answers.slice(0, i));
        const q = before.questions.find((x) => x.field === a.field) ?? { field: a.field };
        return { field: a.field, reason: questionReason(q, before, story), done: true, skipped: a.skipped };
      }),
      ...(story.trim() ? analysis.questions : []).map((q) => ({ field: q.field, reason: questionReason(q, analysis, story), done: false, skipped: false })),
    ],
    [answers, analysis, story],
  );

  const sourceText = (t: Trace) => (t.source === 'story' ? story : t.source === 'edit' ? '' : answers[t.source]?.text ?? '');
  const ai = analysis.mode === 'ai' && p.useAI;
  const flagged = ai ? FIELDS.filter((f) => analysis.trace?.[f]?.unverified?.length) : [];
  const verified = ai ? FIELDS.filter((f) => analysis.complaint[f].trim() && !flagged.includes(f) && analysis.trace?.[f]?.confidence === 'found') : [];

  return (
    <aside
      aria-label="Under the hood"
      lang="en"
      dir="ltr"
      className="glass-strong fixed inset-x-0 bottom-0 z-50 max-h-[45dvh] overflow-y-auto overscroll-contain rounded-t-2xl px-4 pt-3 pb-6 text-sm text-chalk shadow-[0_-18px_40px_-12px_rgb(13_16_58/0.9)] print:hidden xl:inset-y-0 xl:right-0 xl:left-auto xl:max-h-none xl:w-[26rem] xl:rounded-none"
    >
      <div className="sticky -top-3 z-10 -mx-4 -mt-3 mb-2 flex items-center gap-2 bg-neel/95 px-4 py-2">
        <span className="font-mono text-haldi" aria-hidden="true">{'</>'}</span>
        <h2 className="mr-auto font-semibold">Under the hood</h2>
        <button type="button" onClick={p.onClose} aria-label="Close under the hood" className="grid size-10 place-items-center rounded-full hover:bg-neel-hover">
          <Icon name="close" size={20} />
        </button>
      </div>
      <p className="mb-3 text-xs text-muted">Worked out again on this device from what is on screen. Nothing here is logged or sent.</p>

      <Section title="Pipeline">
        <ol className="space-y-1.5">
          {steps.map((s) => (
            <li key={s.name} className="flex flex-wrap items-baseline gap-x-2">
              <span key={s.state === 'done' ? String(s.ms) : s.state} aria-hidden="true" className={`hood-flash inline-block size-2.5 shrink-0 translate-y-px rounded-full ${DOT[s.state]}`} />
              <span className="font-medium">{s.name}</span>
              <span className={`rounded-full px-1.5 text-[11px] ${s.api ? 'bg-haldi/15 text-haldi' : 'bg-[#4ade80]/15 text-[#86efac]'}`}>{s.api ? 'API' : 'Built by us'}</span>
              <span className="sr-only">{s.state}</span>
              <span className="ml-auto font-mono text-xs whitespace-nowrap text-muted tabular-nums">{ms(s.ms)}</span>
              {s.note && <span className="basis-full pl-4.5 text-xs text-muted">{s.note}</span>}
            </li>
          ))}
        </ol>
      </Section>

      <Section title="Reader output">
        {!has ? (
          <Empty>Speak or type the story to see what the reader finds.</Empty>
        ) : (
          <ul className="space-y-2">
            {FIELDS.map((f) => {
              const t = local.a.trace![f];
              const src = sourceText(t);
              return (
                <li key={f}>
                  <div className="flex gap-2">
                    <span className="font-medium">{FIELD_NAME[f]}</span>
                    <span className={`ml-auto text-xs ${CONF[t.confidence]}`}>{t.confidence}</span>
                  </div>
                  {t.spans.length > 0 && (
                    <p className="text-xs text-muted">
                      {typeof t.source === 'number' && 'answer: '}
                      {t.spans.slice(0, 4).map(([a, b], i) => (
                        <mark key={i} className="mr-1 rounded bg-haldi/25 px-1 text-chalk">{clip(src.slice(a, b), 60)}</mark>
                      ))}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Section>

      <Section title="Why each question">
        {asked.length ? (
          <ul className="space-y-1">
            {asked.map((q, i) => (
              <li key={i} className={q.done ? 'text-muted' : ''}>
                <span className="font-medium">{FIELD_NAME[q.field]}</span>: {q.reason}
                {q.done && <span className="text-xs"> ({q.skipped ? 'skipped' : 'answered'})</span>}
              </li>
            ))}
          </ul>
        ) : (
          <Empty>No questions yet.</Empty>
        )}
      </Section>

      <Section title="Offence matching">
        {local.a.complaint.offences.length ? (
          <ul className="space-y-1">
            {local.a.complaint.offences.map((o) => (
              <li key={o.id}>
                <mark className="rounded bg-haldi/25 px-1 text-chalk">{triggerWords(o)}</mark> → <span className="font-medium">{o.section}</span> {o.title}
              </li>
            ))}
          </ul>
        ) : (
          <Empty>No trigger words from the curated list yet.</Empty>
        )}
        {ai && <p className="mt-1 text-xs text-muted">AI suggested: {analysis.complaint.offences.map((o) => o.section).join(', ') || 'none'} (only from the same list)</p>}
      </Section>

      <Section title="AI">
        <p>
          {p.busy ? 'Asking the AI…' : ai ? `Used (${ms(p.aiRun?.ms)})` : aiReason ? `Not used: ${FALLBACK_TEXT[aiReason]}` : 'Not asked yet'}
        </p>
        {ai && (
          <>
            <p className="mt-1 text-xs"><span className="text-[#86efac]">Verified in your words:</span> {verified.map((f) => FIELD_NAME[f]).join(', ') || 'none'}</p>
            <p className="text-xs">
              <span className="text-haldi">Flagged:</span>{' '}
              {flagged.map((f) => `${FIELD_NAME[f]} (${analysis.trace![f].unverified!.join(', ')})`).join('; ') || 'none'}
            </p>
            {!!analysis.unverifiedOffences?.length && <p className="text-xs text-haldi">Sections not in the list: {analysis.unverifiedOffences.join(', ')}</p>}
          </>
        )}
      </Section>

      <Section title="SHA-256 fingerprint">
        {hash ? <p className="font-mono text-xs break-all">{hash.hex}</p> : <Empty>Appears once the complaint is confirmed.</Empty>}
      </Section>

      <a href="/benchmark" className="mt-1 inline-block text-sm text-haldi underline underline-offset-4">Benchmark: how accurate is the reader?</a>
    </aside>
  );
}

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="border-t border-muted/15 py-3">
    <h3 className="mb-1.5 text-xs font-semibold tracking-wide text-muted uppercase">{title}</h3>
    {children}
  </section>
);
const Empty = ({ children }: { children: React.ReactNode }) => <p className="text-xs text-muted">{children}</p>;
