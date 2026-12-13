import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { detectCyber } from '../../shared/cyber.ts';
import { CyberLane } from '../components/CyberLane.tsx';
import { ClosingKolam } from '../components/ClosingKolam.tsx';
import { Icon } from '../components/Icons.tsx';
import { Letter } from '../components/Letter.tsx';
import { RefusalSheet } from '../components/RefusalSheet.tsx';
import type { Listener } from '../speech.ts';
import { onSilence, parseCommand, spokenRef } from '../../shared/handsfree.ts';
import { voiceOf, type HandsFree } from '../useHandsFree.ts';
import { appendText } from './Story.tsx';
import { DirectHelp, Helplines, NextSteps, RightsCard, StatePortal, WomenRights, nextSteps } from '../components/Rights.tsx';
import { concernsWoman } from '../../shared/safe.ts';
import { FIELDS } from '../../shared/schema.ts';
import { fill, langById, safe, ui } from '../i18n.ts';
import { laterRecord, letterBlocks, shareText, timestamp, type Saved } from '../letter.ts';
import { renderSVG } from 'uqr';
import { encodeSeal, fingerprint, fingerprintCode, sealOf, shortHash } from '../../shared/seal.ts';

/** A QR code holds at most 2,953 bytes; past that the code carries only the fingerprint. */
const QR_MAX = 2900;

/**
 * The complaint's fingerprint, and a QR code of a /verify link that carries the whole complaint. Both are made on this
 * device; the complaint travels in the link's #fragment, which browsers never send to a server.
 */
function useSeal(saved: Saved) {
  const [seal, setSeal] = useState<{ hash: string; qr: string } | null>(null);
  useEffect(() => {
    let alive = true;
    void (async () => {
      const hash = await fingerprint(saved);
      let url = `${location.origin}/verify#${await encodeSeal(sealOf(saved), hash)}`;
      if (url.length > QR_MAX) url = `${location.origin}/verify#${fingerprintCode(saved.ref, hash)}`;
      if (alive) setSeal({ hash, qr: renderSVG(url, { ecc: 'L', border: 2 }) });
    })().catch(() => {}); // Web Crypto needs a secure page (https or localhost); without it the letter simply has no fingerprint.
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saved.ref]);
  return seal;
}

/** Full screen, black on white, for an officer to scan with any phone camera. */
function OfficerView({ open, onClose, refNo, hash, qr, lang }: { open: boolean; onClose: () => void; refNo: string; hash: string; qr: string; lang: Saved['lang'] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const L = langById(lang);
  const u = ui(lang);
  useEffect(() => {
    const d = dialog.current;
    if (open && d && !d.open) d.showModal();
    if (!open && d?.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-label={u.showOfficer}
      className="m-0 h-dvh max-h-none w-dvw max-w-none bg-white p-0 text-black backdrop:bg-black print:hidden"
    >
      <div className="mx-auto flex min-h-full max-w-xl flex-col items-center justify-center gap-5 px-5 py-8 text-center">
        <p className="tabular text-2xl font-semibold" translate="no">
          {refNo}
        </p>
        <div className="aspect-square w-[min(88vw,62dvh)] [&>svg]:size-full" role="img" aria-label="QR code" dangerouslySetInnerHTML={{ __html: qr }} />
        <p className="tabular text-lg" translate="no">
          <span lang={L.tag}>{u.fingerprint}</span> <span className="font-semibold">{shortHash(hash)}</span>
        </p>
        <p lang={L.tag} dir={L.rtl ? 'rtl' : undefined} className="max-w-sm text-base text-neutral-700">
          {u.officerScan}
        </p>
        <button
          type="button"
          onClick={onClose}
          lang={L.tag}
          autoFocus
          className="inline-flex min-h-12 items-center gap-2 rounded-full bg-black px-6 text-lg font-semibold text-white focus-visible:outline-offset-4"
        >
          <Icon name="close" />
          {u.close}
        </button>
      </div>
    </dialog>
  );
}

/**
 * "Share with someone I trust": asks first, then hands a short summary and the complaint's text to the phone's share
 * sheet (or copies it where there is none). Nothing leaves the device until the person picks where it goes.
 */
function ShareTrusted({ saved, hash }: { saved: Saved; hash?: string }) {
  const [step, setStep] = useState<'idle' | 'ask' | 'shared' | 'copied' | 'failed'>('idle');
  const text = () => shareText(saved, hash && shortHash(hash));
  const copy = () =>
    navigator.clipboard.writeText(text()).then(
      () => setStep('copied'),
      () => setStep('failed'),
    );
  const share = () =>
    navigator.share({ title: safe.shareTitle, text: text() }).then(
      () => setStep('shared'),
      // Closing the share sheet is not an error: the consent panel simply stays open.
      (e: unknown) => (e instanceof Error && e.name === 'AbortError' ? undefined : copy()),
    );
  const canShare = typeof navigator.share === 'function';
  const pill = 'inline-flex min-h-12 items-center gap-2 rounded-full px-5 font-semibold';
  return (
    <div className="flex max-w-lg flex-col items-center gap-2 lg:items-start">
      <button
        type="button"
        aria-expanded={step === 'ask'}
        onClick={() => setStep(step === 'ask' ? 'idle' : 'ask')}
        className="glass-pill inline-flex min-h-14 items-center gap-2 rounded-full px-5 text-lg font-medium text-chalk hover:bg-neel-hover"
      >
        <Icon name="external" className="shrink-0" />
        {safe.shareButton}
      </button>
      {step === 'ask' && (
        <div role="group" aria-label={safe.shareConsentTitle} className="glass rounded-[var(--radius-field)] p-4 text-left">
          <p className="font-semibold text-chalk">{safe.shareConsentTitle}</p>
          <p className="mt-1 text-base text-muted">{safe.shareConsent}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {canShare && (
              <button type="button" onClick={() => void share()} className={`${pill} bg-chalk text-neel hover:bg-white`}>
                {safe.shareNow}
              </button>
            )}
            <button type="button" onClick={() => void copy()} className={`${pill} ${canShare ? 'glass-pill text-chalk hover:bg-neel-hover' : 'bg-chalk text-neel hover:bg-white'}`}>
              {safe.shareCopy}
            </button>
            <button type="button" onClick={() => setStep('idle')} className="min-h-12 rounded-full px-3 text-muted underline underline-offset-4 hover:text-chalk">
              {ui('en').cancel}
            </button>
          </div>
        </div>
      )}
      <p role="status" className="text-sm text-muted">
        {step === 'shared' ? safe.shareShared : step === 'copied' ? safe.shareCopied : step === 'failed' ? safe.shareFailed : ''}
      </p>
    </div>
  );
}

const EXPO = [0.16, 1, 0.3, 1] as const;

/**
 * The Download PDF icon. On press its arrow draws downward into the tray; once the print dialog has opened it turns
 * into a check, then back after a few seconds. With reduced motion it simply changes.
 */
function DownloadMark({ state }: { state: 'idle' | 'drawing' | 'done' }) {
  const reduce = useReducedMotion();
  const draw = { initial: reduce ? (false as const) : { pathLength: 0 }, animate: { pathLength: 1 }, transition: { duration: 0.26, ease: 'easeOut' as const } };
  return (
    <svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {state === 'done' ? (
        <motion.path key="check" d="M5 12.5l4.5 4.5L19 7.5" {...draw} />
      ) : (
        <>
          <motion.path key={state} d="M12 4v11M7.5 10.5L12 15l4.5-4.5" {...(state === 'drawing' ? draw : { initial: false })} />
          <path d="M5 19.5h14" />
        </>
      )}
    </svg>
  );
}
/**
 * The seal, in seconds from the moment Confirm appears. (Before it: 220 ms of the review sheet lifting, and on desktop
 * the sheet itself morphing into the letter as a view transition, under the same paper.)
 */
const T = { ground: 0.15, kolam: 0.45, seal: 1.6, words: 1.95, end: 2.35 };

export function Confirm({
  saved,
  notice,
  useAI,
  onUpdate,
  onNew,
  ceremony = false,
  onCeremonyEnd,
  listener,
  hf,
}: {
  listener: Listener;
  hf: HandsFree;
  saved: Saved;
  /** Shown when this browser would not keep the complaint. */
  notice?: string;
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
  // The paper takes the stamp with a single 2px settle.
  const [stamped, setStamped] = useState(false);
  const [printing, setPrinting] = useState<'idle' | 'drawing' | 'done'>('idle');
  const [refused, setRefused] = useState(false);
  const [officer, setOfficer] = useState(false);
  // The cyber-crime fast lane, judged from the person's own words as on the review screen.
  const cyber = useMemo(() => detectCyber([saved.story, ...(saved.answers ?? [])].join('\n'), saved.complaint.offences), [saved.story, saved.answers, saved.complaint.offences]);
  const [cyberOpen, setCyberOpen] = useState(false);
  const seal = useSeal(saved);
  useEffect(() => {
    let back = 0;
    const opened = () => {
      setPrinting('done');
      clearTimeout(back);
      back = window.setTimeout(() => setPrinting('idle'), 4000);
    };
    addEventListener('beforeprint', opened);
    return () => {
      removeEventListener('beforeprint', opened);
      clearTimeout(back);
    };
  }, []);
  const download = () => {
    if (reduce) return print();
    setPrinting('drawing');
    // Let the arrow draw before the browser's print dialog takes over the page.
    setTimeout(() => print(), 280);
  };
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
  // The women's rights card: for a complaint that involves a woman, and always in discreet mode.
  const said = [saved.story, ...FIELDS.map((f) => saved.complaint[f])].join('\n');
  const women = !!saved.discreet || concernsWoman(said, saved.complaint.offences);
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

  // Hands-free, the last step: announce the reference number, then offer the email to the SP or the PDF.
  // Either one, or silence asked about once more, ends hands-free.
  useEffect(() => {
    if (!ready || !hf.active) return;
    let alive = true;
    const live = () => alive && hf.isOn();
    const own = voiceOf(saved.lang);
    void (async () => {
      await hf.say(fill(u.hfReady, { r: spokenRef(saved.ref) }), own);
      for (let tries = 0; live(); ) {
        await hf.say(u.hfOffer, own);
        if (!live()) return;
        let got = '';
        await hf.listen((said) => (got = appendText(got, said)), 1800);
        if (!live()) return;
        const cmd = parseCommand(got);
        if (cmd === 'email' || cmd === 'download') {
          hf.setMode('off');
          if (cmd === 'email') setRefused(true);
          else download();
          return;
        }
        if (cmd === 'stop') return hf.pause();
        if (cmd !== 'repeat' && onSilence(tries++) === 'skip') return hf.setMode('off');
      }
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, hf.active]);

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
              {notice && <p className="max-w-lg rounded-[var(--radius-field)] bg-neel-raised p-4 text-left">{notice}</p>}
              {cyber && (
                <motion.div className="w-full max-w-lg" {...rise(1)}>
                  <CyberLane
                    dark
                    lang={saved.lang}
                    cyber={cyber}
                    complaint={saved.complaint}
                    story={saved.story}
                    said={saved.answers}
                    extra={saved.cyber ?? {}}
                    onExtra={(next) => onUpdate({ cyber: next })}
                    listener={listener}
                    hf={hf}
                    open={cyberOpen}
                    onOpen={setCyberOpen}
                    refNo={saved.ref}
                  />
                </motion.div>
              )}
              <motion.div className="flex flex-wrap justify-center gap-3 lg:justify-start" {...rise(2)}>
                <button
                  type="button"
                  onClick={download}
                  className="sheen relative inline-flex min-h-14 items-center gap-2 rounded-full bg-chalk px-6 text-lg font-semibold text-neel hover:bg-white"
                >
                  <DownloadMark state={printing} />
                  <span lang={L.tag}>{u.downloadPdf}</span>
                </button>
                {seal && (
                  <button
                    type="button"
                    onClick={() => setOfficer(true)}
                    className="glass-pill inline-flex min-h-14 items-center gap-2 rounded-full px-5 text-lg font-medium text-chalk hover:bg-neel-hover"
                  >
                    <Icon name="qr" />
                    <span lang={L.tag}>{u.showOfficer}</span>
                  </button>
                )}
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
              <motion.div className="flex max-w-lg flex-col items-center gap-2 lg:items-start" {...rise(4)}>
                <button
                  type="button"
                  onClick={() => setRefused(true)}
                  lang={L.tag}
                  dir={L.rtl ? 'rtl' : undefined}
                  className="glass-pill inline-flex min-h-14 items-center gap-2 rounded-full px-5 text-lg font-medium text-chalk ring-1 ring-haldi/60 hover:bg-neel-hover"
                >
                  <Icon name="shield" className="shrink-0 text-haldi" />
                  {u.spButton}
                </button>
                <p lang={L.tag} dir={L.rtl ? 'rtl' : undefined} className="text-sm text-muted">
                  {u.spRight}
                </p>
              </motion.div>
              <motion.div {...rise(5)}>
                <ShareTrusted saved={saved} hash={seal?.hash} />
              </motion.div>
              {/* Prepare now, report later. Offered where a fingerprint can be made (a secure page). */}
              {seal && (
                <motion.div className="flex max-w-lg flex-col items-center gap-2 lg:items-start" {...rise(5)}>
                  {saved.later && !notice ? (
                    <>
                      <p role="status" className="font-medium text-chalk">
                        {fill(safe.laterSaved, { t: timestamp(saved.later.at) })}
                      </p>
                      <p className="tabular text-sm break-all text-muted" translate="no">
                        SHA-256 {saved.later.hash}
                      </p>
                      <button type="button" onClick={download} className="glass-pill inline-flex min-h-12 items-center gap-2 rounded-full px-5 font-medium text-chalk hover:bg-neel-hover">
                        <Icon name="download" size={20} className="shrink-0" />
                        {safe.laterExport}
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => void laterRecord(saved).then((later) => onUpdate({ later }))}
                        className="glass-pill inline-flex min-h-14 items-center gap-2 rounded-full px-5 text-lg font-medium text-chalk hover:bg-neel-hover"
                      >
                        <Icon name="lock" className="shrink-0" />
                        {safe.laterButton}
                      </button>
                      <p className="text-sm text-muted">{safe.laterHint}</p>
                    </>
                  )}
                </motion.div>
              )}
            </div>
          </div>

          <motion.aside
            ref={rail}
            aria-label="What to do now"
            style={{ top: `min(8.5rem, calc(100dvh - ${railHeight}px - 1.5rem))` }}
            className="contents lg:sticky lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:flex lg:flex-col lg:gap-5 print:hidden"
            {...rise(5)}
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
            {women && (
              <div className="order-1 flex flex-col gap-8 lg:gap-5">
                <DirectHelp cyber={!!cyber} />
                <WomenRights />
              </div>
            )}
            <div className="order-3">
              <Helplines cyber={!!cyber || saved.complaint.offences.some((o) => o.id === 'cheating')} />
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
              className="paper paper-on-indigo w-full [view-transition-name:complaint-paper] print:rounded-none print:shadow-none"
              initial={still || desk ? false : { opacity: 0, y: 32 }}
              animate={{ opacity: 1, y: stamped ? [0, 2, 0] : 0 }}
              transition={stamped ? { duration: 0.26, ease: 'easeOut' } : { delay: T.ground + 0.2, duration: 0.7, ease: EXPO }}
            >
              {/* Printed first when the complaint was saved for later: the record with the full fingerprint. */}
              {saved.later && (
                <article lang="en-IN" className="print-doc hidden print:block">
                  <h2 className="display text-2xl">{safe.laterRecordTitle}</h2>
                  <dl className="mt-4 flex flex-col gap-3">
                    {[
                      [safe.laterRecordRef, saved.ref],
                      [safe.laterRecordPrepared, timestamp(saved.createdAt)],
                      [safe.laterRecordSaved, timestamp(saved.later.at)],
                      [safe.laterRecordHash, saved.later.hash],
                    ].map(([k, v]) => (
                      <div key={k}>
                        <dt className="text-sm">{k}</dt>
                        <dd className="tabular font-semibold break-all" translate="no">
                          {v}
                        </dd>
                      </div>
                    ))}
                  </dl>
                  <p className="mt-5 text-sm">{safe.laterRecordNote}</p>
                </article>
              )}
              <Letter
                blocks={blocks}
                lang="en-IN"
                refNo={saved.ref}
                fingerprint={seal ? { label: 'Fingerprint', value: shortHash(seal.hash) } : undefined}
                seal={
                  still
                    ? undefined
                    : {
                        delay: desk ? T.seal : 0.3,
                        onPressed: () => setStamped(true),
                      }
                }
              />
              {saved.translation && (
                <Letter
                  blocks={saved.translation}
                  lang={L.tag}
                  dir={L.rtl ? 'rtl' : undefined}
                  refNo={saved.ref}
                  fingerprint={seal ? { label: u.fingerprint, value: shortHash(seal.hash) } : undefined}
                />
              )}
              <RightsCard />
            </motion.div>
          </div>
        </div>
      </div>
      {seal && <OfficerView open={officer} onClose={() => setOfficer(false)} refNo={saved.ref} hash={seal.hash} qr={seal.qr} lang={saved.lang} />}
      <RefusalSheet
        open={refused}
        onClose={() => setRefused(false)}
        lang={saved.lang}
        listener={listener}
        complaint={saved.complaint}
        story={saved.story}
        refNo={saved.ref}
        useAI={useAI}
      />
    </div>
  );
}
