import { motion, useAnimate, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { ClosingKolam } from '../components/ClosingKolam.tsx';
import { Icon } from '../components/Icons.tsx';
import { Letter } from '../components/Letter.tsx';
import { Helplines, NextSteps, RightsCard, StatePortal, nextSteps } from '../components/Rights.tsx';
import { langById, ui } from '../i18n.ts';
import { letterBlocks, timestamp, type Saved } from '../letter.ts';

const EXPO = [0.16, 1, 0.3, 1] as const;
/**
 * The seal, in seconds from the moment Confirm appears. (Before it: 220 ms of the review sheet lifting, and on desktop
 * the sheet itself morphing into the letter as a view transition, under the same paper.)
 */
const T = { ground: 0.15, kolam: 0.45, seal: 1.6, words: 1.95, end: 2.35 };

export function Confirm({
  saved,
  useAI,
  onUpdate,
  onNew,
  ceremony = false,
  onCeremonyEnd,
}: {
  saved: Saved;
  useAI: boolean;
  onUpdate: (patch: Partial<Saved>) => void;
  onNew: () => void;
  /** Play the sealing sequence: this complaint was just made. */
  ceremony?: boolean;
  onCeremonyEnd?: () => void;
}) {
  const L = langById(saved.lang);
  const reduce = useReducedMotion();
  // `still`: everything in its final place at once (reduced motion, an older complaint, or the sequence skipped).
  const [still, setStill] = useState(!ceremony || !!reduce);
  const [ready, setReady] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const [paper, animatePaper] = useAnimate();
  const desk = innerWidth >= 1024;
  const figure = desk ? 232 : 240;

  // The end of the sequence: focus the heading and say it once, politely.
  const finish = () => {
    if (ready) return;
    setReady(true);
    heading.current?.focus({ preventScroll: true });
    onCeremonyEnd?.();
  };
  useEffect(() => {
    if (still) return finish();
    const timer = setTimeout(finish, T.end * 1000);
    // Any tap or key skips to the end.
    const skip = () => {
      document.activeViewTransition?.skipTransition();
      setStill(true);
    };
    addEventListener('pointerdown', skip, { once: true });
    addEventListener('keydown', skip, { once: true });
    return () => {
      clearTimeout(timer);
      removeEventListener('pointerdown', skip);
      removeEventListener('keydown', skip);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [still]);

  // The rail sticks under the header when it fits on screen; when it is taller, it scrolls with the page until its
  // bottom edge arrives, then sticks there, so helplines are never out of reach.
  const rail = useRef<HTMLElement>(null);
  const [railHeight, setRailHeight] = useState(0);
  useEffect(() => {
    const el = rail.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setRailHeight(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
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

  // Words fade up at the end, one after another.
  const rise = (i: number) =>
    still ? { initial: false as const } : { initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 }, transition: { delay: T.words + i * 0.06, duration: 0.5, ease: EXPO } };

  return (
    <div>
      {/* The indigo ground rises around the paper from the bottom edge: the desk recedes upward. */}
      {!still && (
        <motion.div
          aria-hidden="true"
          className="pointer-events-none fixed inset-x-0 top-28 bottom-0 -z-[1] bg-desk print:hidden"
          initial={{ clipPath: 'inset(0% 0% 0% 0%)' }}
          animate={{ clipPath: 'inset(0% 0% 100% 0%)' }}
          transition={{ delay: T.ground, duration: 0.75, ease: [0.65, 0, 0.25, 1] }}
        />
      )}
      <p aria-live="polite" className="sr-only">
        {ready ? 'Your complaint is ready' : ''}
      </p>

      <div className="px-3 pt-4 pb-16 sm:px-5 print:bg-white print:p-0">
        {/* Phones: the masthead, next steps, the letter, then helplines and the state website.
            Desktop: the masthead (the closing kolam beside the words) above the letter, and a sticky rail on the right.
            The rail comes first in the document after the masthead, so on phones its parts are placed around the
            sheet with `order`; the sheet holds nothing to tab to, so keyboard order still matches what you see. */}
        <div className="mx-auto flex max-w-[46rem] flex-col gap-8 lg:grid lg:max-w-6xl lg:grid-cols-[minmax(0,46rem)_minmax(0,1fr)] lg:items-start lg:gap-x-10 lg:gap-y-8">
          <div className="order-0 flex flex-col items-center gap-5 text-center lg:col-start-1 lg:row-start-1 lg:flex-row lg:items-center lg:gap-8 lg:text-left print:hidden">
            <div className="relative grid shrink-0 place-items-center" style={{ width: figure, height: figure }}>
              <ClosingKolam seed={saved.ref} size={figure} delay={T.kolam} still={still} />
              <motion.p
                className="relative flex flex-col items-center leading-none"
                translate="no"
                {...(still ? { initial: false } : { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { delay: T.kolam, duration: 0.4 } })}
              >
                <span className="sr-only">Reference {saved.ref}</span>
                <span aria-hidden="true" className="tabular text-sm text-muted">
                  {saved.ref.slice(0, 9)}
                </span>
                <span aria-hidden="true" className="tabular display mt-1.5 text-[1.75rem] lg:text-[2rem]" style={{ fontStretch: '85%' }}>
                  {saved.ref.slice(10)}
                </span>
              </motion.p>
            </div>
            <div className="flex flex-col items-center gap-4 lg:items-start">
              <motion.h1 ref={heading} tabIndex={-1} className="display text-[clamp(2rem,7vw,2.75rem)] leading-tight focus:outline-none" {...rise(0)}>
                Your complaint is ready
              </motion.h1>
              <motion.p className="max-w-lg text-muted" {...rise(1)}>
                Prepared on {timestamp(saved.createdAt)}. It is not an FIR yet: take it to any police station and ask them to register the FIR.
              </motion.p>
              <motion.div className="flex flex-wrap justify-center gap-3" {...rise(2)}>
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
                  className="glass-pill inline-flex min-h-14 items-center gap-2 rounded-full px-5 text-lg text-chalk hover:bg-neel-hover"
                >
                  <Icon name="plus" />
                  <span lang={L.tag}>{u.newComplaint}</span>
                </button>
              </motion.div>
              <motion.p className="text-sm text-muted" {...rise(3)}>
                In the print window, choose “Save as PDF” to keep a copy, or print it on paper.
              </motion.p>
            </div>
          </div>

          <motion.aside
            ref={rail}
            aria-label="What to do now"
            style={{ top: `min(8.5rem, calc(100dvh - ${railHeight}px - 1.5rem))` }}
            className="contents lg:sticky lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:flex lg:flex-col lg:gap-5 print:hidden"
            {...rise(4)}
          >
            <div className="order-1">
              <NextSteps
                steps={nextSteps(saved.complaint)}
                done={saved.done ?? []}
                onToggle={(id) => {
                  const done = saved.done ?? [];
                  onUpdate({ done: done.includes(id) ? done.filter((d) => d !== id) : [...done, id] });
                }}
              />
            </div>
            <div className="order-3">
              <Helplines cyber={saved.complaint.offences.some((o) => o.id === 'cheating')} />
            </div>
            <div className="order-4">
              <StatePortal state={saved.state} onState={(state) => onUpdate({ state })} />
            </div>
          </motion.aside>

          <div className="order-2 flex flex-col gap-4 lg:col-start-1 lg:row-start-2">
            {translating && (
              <p className="text-center text-muted print:hidden" aria-live="polite">
                Preparing your complaint in {L.english}…
              </p>
            )}
            {translateNote && <p className="text-center text-muted print:hidden">{translateNote}</p>}
            {/* One sheet: the letter, its translation and your rights, each starting a new page when printed.
                It shares its view-transition name with the review sheet, so on desktop the same paper turns into the letter. */}
            <motion.div
              ref={paper}
              className="paper paper-on-indigo w-full [view-transition-name:complaint-paper] print:rounded-none print:shadow-none"
              {...(still || desk ? { initial: false } : { initial: { opacity: 0, y: 32 }, animate: { opacity: 1, y: 0 }, transition: { delay: T.ground + 0.2, duration: 0.7, ease: EXPO } })}
            >
              <Letter
                blocks={blocks}
                lang="en-IN"
                refNo={saved.ref}
                seal={
                  still
                    ? undefined
                    : {
                        delay: desk ? T.seal : 0.3,
                        // The paper takes the stamp: a single 2px settle.
                        onPressed: () => void animatePaper(paper.current, { y: [0, 2, 0] }, { duration: 0.26, ease: 'easeOut' }),
                      }
                }
              />
              {saved.translation && <Letter blocks={saved.translation} lang={L.tag} dir={L.rtl ? 'rtl' : undefined} refNo={saved.ref} />}
              <RightsCard />
            </motion.div>
          </div>
        </div>
      </div>
    </div>
  );
}
