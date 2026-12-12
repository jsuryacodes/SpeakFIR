import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useState } from 'react';
import { ClosingKolam } from '../components/ClosingKolam.tsx';
import { Icon } from '../components/Icons.tsx';
import { Letter } from '../components/Letter.tsx';
import { Helplines, NextSteps, RightsCard, StatePortal, nextSteps } from '../components/Rights.tsx';
import { langById, ui } from '../i18n.ts';
import { letterBlocks, timestamp, type Saved } from '../letter.ts';

export function Confirm({
  saved,
  useAI,
  onUpdate,
  onNew,
}: {
  saved: Saved;
  useAI: boolean;
  onUpdate: (patch: Partial<Saved>) => void;
  onNew: () => void;
}) {
  const L = langById(saved.lang);
  const reduce = useReducedMotion();
  const figure = innerWidth >= 1024 ? 312 : 240;
  const u = ui(saved.lang);
  const blocks = letterBlocks(saved.complaint, saved);
  const wantsTranslation = useAI && saved.lang !== 'en' && !saved.translation;
  const [translating, setTranslating] = useState(wantsTranslation);
  const [translateNote, setTranslateNote] = useState<string>();

  // AI mode: also prepare the complaint in the person's own language.
  useEffect(() => {
    if (!wantsTranslation) return;
    let alive = true;
    fetch('/api/translate', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ lang: saved.lang, blocks }),
      signal: AbortSignal.timeout(90_000),
    })
      .then((r) => r.json())
      .then((data) => {
        if (!alive) return;
        if (Array.isArray(data.translation)) onUpdate({ translation: data.translation });
        else setTranslateNote(data.notice ?? 'The translation is not available right now. Your complaint in English is ready.');
      })
      .catch(() => alive && setTranslateNote('The translation is not available right now. Your complaint in English is ready.'))
      .finally(() => alive && setTranslating(false));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saved.ref]);

  return (
    <div>
      <div className="print:hidden">
        <div className="mx-auto flex max-w-3xl flex-col items-center gap-5 px-5 pt-4 pb-10 text-center">
          <div className="relative grid place-items-center" style={{ width: figure, height: figure }}>
            <ClosingKolam seed={saved.ref} size={figure} />
            <p className="relative flex flex-col items-center leading-none" translate="no">
              <span className="sr-only">Reference {saved.ref}</span>
              <span aria-hidden="true" className="tabular text-sm text-muted">
                {saved.ref.slice(0, 9)}
              </span>
              <span aria-hidden="true" className="tabular display mt-1.5 text-[1.75rem] lg:text-[2.25rem]" style={{ fontStretch: '85%' }}>
                {saved.ref.slice(10)}
              </span>
            </p>
          </div>
          <h1 tabIndex={-1} className="display text-[clamp(2rem,7vw,3rem)] leading-tight focus:outline-none">
            Your complaint is ready
          </h1>
          <p className="max-w-lg text-muted">
            Prepared on {timestamp(saved.createdAt)}. It is not an FIR yet: take it to any police station and ask them to register the FIR.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => print()}
              className="inline-flex min-h-14 items-center gap-2 rounded-full bg-chalk px-6 text-lg font-semibold text-neel hover:bg-white"
            >
              <Icon name="download" />
              <span lang={L.tag}>{u.downloadPdf}</span>
            </button>
            <button
              type="button"
              onClick={onNew}
              className="inline-flex min-h-14 items-center gap-2 rounded-full px-5 text-lg text-chalk ring-1 ring-muted/50 hover:bg-neel-raised"
            >
              <Icon name="plus" />
              <span lang={L.tag}>{u.newComplaint}</span>
            </button>
          </div>
          <p className="text-sm text-muted">In the print window, choose “Save as PDF” to keep a copy, or print it on paper.</p>
        </div>
      </div>

      {/* The paper rises in once the figure has closed: your words become a document. */}
      <motion.div
        initial={reduce ? false : { opacity: 0, y: 48 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.9, duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
        className="paper-screen flex flex-col gap-6 bg-desk px-3 py-8 print:bg-white print:p-0"
      >
        {translating && (
          <p className="mx-auto max-w-[46rem] text-center text-ink-2 print:hidden" aria-live="polite">
            Preparing your complaint in {L.english}…
          </p>
        )}
        {translateNote && <p className="mx-auto max-w-[46rem] text-center text-ink-2 print:hidden">{translateNote}</p>}
        <Letter blocks={blocks} lang="en-IN" refNo={saved.ref} />
        {saved.translation && <Letter blocks={saved.translation} lang={L.tag} dir={L.rtl ? 'rtl' : undefined} refNo={saved.ref} />}
        <RightsCard />
        <NextSteps
          steps={nextSteps(saved.complaint)}
          done={saved.done ?? []}
          onToggle={(id) => {
            const done = saved.done ?? [];
            onUpdate({ done: done.includes(id) ? done.filter((d) => d !== id) : [...done, id] });
          }}
        />
        <StatePortal state={saved.state} onState={(state) => onUpdate({ state })} />
        <Helplines cyber={saved.complaint.offences.some((o) => o.id === 'cheating')} />
      </motion.div>
    </div>
  );
}
