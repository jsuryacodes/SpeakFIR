import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'motion/react';
import { useEffect, useState, type ReactNode } from 'react';
import { ClosingKolam, KolamSeal, figure } from '../components/ClosingKolam.tsx';
import { EmergencyBand } from '../components/EmergencyBand.tsx';
import { Icon, KolamMark, type IconName } from '../components/Icons.tsx';
import { KolamProgress } from '../components/KolamProgress.tsx';
import { LANGS, guessLang, langById, ui, words, type LangId } from '../i18n.ts';
import { about } from '../i18n-about.ts';
import { RisingLines } from './Start.tsx';
import { WhyNow } from '../about/WhyNow.tsx';

const EXPO = [0.16, 1, 0.3, 1] as const;
const REPO = 'https://github.com/jsuryacodes/SpeakFIR';
const BUILDER_PROJECT = 'https://github.com/jsuryacodes/nohandspilot';
// Law references stay as printed in the Act, in every language.
const LAWS = ['BNSS 173(1)', 'BNSS 173(2)', 'BNSS 173(4), 175(3)'];
const HELPLINES = ['112', '181', '1930'];
// One icon per feature, in the order of about().features. The first card shows a script specimen instead.
const FEATURE_ICONS: IconName[] = ['list', 'mic', 'list', 'pencil', 'mic', 'speaker', 'eye', 'check', 'shield', 'qr', 'external', 'phone', 'undo', 'lock'];
// The same letter in each of the ten scripts SpeakFIR writes.
const SPECIMEN = [
  ['A', 'en'], ['क', 'hi'], ['த', 'ta'], ['క', 'te'], ['ক', 'bn'], ['ક', 'gu'], ['ಕ', 'kn'], ['ക', 'ml'], ['ਕ', 'pa'], ['ک', 'ur'],
] as const;

/** Content that rises into place as it scrolls into view. With reduced motion (MotionConfig "user") it only fades. */
function Reveal({ children, className = '', delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '0px 0px -12% 0px' }}
      transition={{ duration: 0.7, ease: EXPO, delay }}
    >
      {children}
    </motion.div>
  );
}

const H2 = ({ id, children }: { id: string; children: ReactNode }) => (
  <h2 id={id} className="display text-[clamp(1.9rem,6vw,3rem)] leading-[1.1]">
    {children}
  </h2>
);

/**
 * A phone showing the flow in four scenes: speak, a question, review, the letter. It plays on its own (not with
 * reduced motion); the step buttons under it pick a scene and stop the play.
 */
function PhoneMock({ lang }: { lang: LangId }) {
  const w = words(lang);
  const u = ui(lang);
  const a = about(lang);
  const L = langById(lang);
  const reduce = useReducedMotion();
  const [scene, setScene] = useState(0);
  const [playing, setPlaying] = useState(!reduce);
  useEffect(() => {
    if (!playing || reduce) return;
    const id = setInterval(() => setScene((s) => (s + 1) % 4), 3400);
    return () => clearInterval(id);
  }, [playing, reduce]);
  // The example story from the "tell me a little more" prompt, already written in every language.
  const sample = /“([^”]+)”/.exec(w.tooShort)?.[1] ?? w.storyPrompt;
  const ring = figure('284613', 150);
  const t = { lang: L.tag, dir: L.rtl ? ('rtl' as const) : undefined };

  return (
    <div className="flex flex-col items-center gap-5">
      <div
        role="img"
        aria-label={a.phoneLabel}
        className="relative h-[34rem] w-[17rem] shrink-0 overflow-hidden rounded-[2.75rem] bg-neel-deep p-2.5 shadow-[0_40px_80px_-30px_rgb(8_10_40/0.95),inset_0_0_0_1px_rgb(243_244_251/0.14)] sm:h-[36rem] sm:w-[18rem]"
      >
        <div aria-hidden="true" className="relative flex h-full flex-col overflow-hidden rounded-[2.25rem] bg-neel">
          <div className="flex h-7 shrink-0 items-center justify-center gap-1.5 bg-sindoor text-[0.7rem] text-white">
            <Icon name="phone" size={12} /> 112
          </div>
          <div translate="no" className="display flex shrink-0 items-center gap-1.5 px-4 pt-3 text-sm">
            <KolamMark size={14} /> SpeakFIR
          </div>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={scene}
              {...t}
              className="flex min-h-0 flex-1 flex-col px-4 pt-4 pb-5 text-[0.8rem] leading-snug"
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              transition={{ duration: 0.32, ease: EXPO }}
            >
              {scene === 0 && (
                <>
                  <div className="relative mx-auto mt-2 grid size-[150px] place-items-center">
                    <svg viewBox="0 0 150 150" className="absolute inset-0">
                      <motion.path
                        d={ring.path}
                        fill="none"
                        stroke="var(--color-haldi)"
                        strokeWidth={1.6}
                        initial={{ pathLength: 0 }}
                        animate={{ pathLength: 1 }}
                        transition={{ duration: 2.6, ease: 'linear' }}
                      />
                    </svg>
                    <span className="glass-lens grid size-16 place-items-center">
                      <span className="grid size-11 place-items-center rounded-full bg-chalk text-neel">
                        <Icon name="mic" size={20} />
                      </span>
                    </span>
                  </div>
                  <p className="mt-3 text-center text-haldi">{w.listening}</p>
                  <p className="mt-4 rounded-[10px] bg-neel-raised p-3 text-chalk">
                    {sample}
                    <span className="ms-0.5 inline-block h-[1em] w-0.5 translate-y-0.5 animate-pulse bg-haldi motion-reduce:animate-none" />
                  </p>
                </>
              )}
              {scene === 1 && (
                <>
                  <KolamProgress total={6} done={[true, true, true, false, false, false]} current={3} />
                  <p className="display mt-6 text-[1.35rem] leading-tight">{w.q.when}</p>
                  <div className="mt-auto flex items-center gap-3 rounded-[12px] bg-neel-raised p-3 text-muted">
                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-chalk text-neel">
                      <Icon name="mic" size={16} />
                    </span>
                    {u.answerPh}
                  </div>
                </>
              )}
              {scene === 2 && (
                <div className="paper flex flex-1 flex-col gap-2.5 p-4">
                  <span className="inline-flex items-center gap-1 self-start rounded-full bg-found/10 px-2 py-0.5 text-[0.7rem] text-found">
                    <Icon name="check" size={12} /> {u.verified}
                  </span>
                  {[0.9, 0.7, 1, 0.8, 0.6, 0.95, 0.75].map((x, i) => (
                    <span key={i} className={`block h-2 rounded-full ${i === 3 ? 'bg-highlight' : 'bg-ink/12'}`} style={{ width: `${x * 100}%` }} />
                  ))}
                  <span className="mt-auto inline-flex items-center gap-1.5 text-link">
                    <Icon name="speaker" size={14} /> {u.readToMe}
                  </span>
                </div>
              )}
              {scene === 3 && (
                <div className="paper flex flex-1 flex-col gap-2 p-4">
                  <div className="flex items-start justify-between">
                    <span translate="no" className="tabular text-[0.7rem] text-ink-2">SFIR-2026-482915</span>
                    <KolamSeal seed="SFIR-2026-482915" size={44} press />
                  </div>
                  {[1, 0.85, 0.95, 0.6, 0.9, 0.7].map((x, i) => (
                    <span key={i} className="block h-2 rounded-full bg-ink/12" style={{ width: `${x * 100}%` }} />
                  ))}
                  <div className="mt-auto flex items-center gap-2 border-t border-ink/10 pt-2 text-[0.7rem] text-ink-2">
                    <Icon name="qr" size={28} className="text-ink" />
                    <span>
                      {u.fingerprint}
                      <span translate="no" className="tabular block text-ink">3fa2 9c1b 07de</span>
                    </span>
                  </div>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
      <div className="flex gap-1" role="group" aria-label={a.howTitle}>
        {a.steps.map(([title], i) => (
          <button
            key={i}
            type="button"
            aria-pressed={scene === i}
            aria-label={`${i + 1}. ${title}`}
            title={title}
            onClick={() => {
              setPlaying(false);
              setScene(i);
            }}
            className="grid size-11 place-items-center rounded-full"
          >
            <span className={`block h-2 rounded-full transition-[width,background-color] duration-300 ${scene === i ? 'w-6 bg-haldi' : 'w-2 bg-muted/50'}`} />
          </button>
        ))}
      </div>
    </div>
  );
}

export function About() {
  const [lang, setLang] = useState<LangId>(() => (localStorage.getItem('speakfir:lang') as LangId) || guessLang());
  const L = langById(lang);
  const w = words(lang);
  const u = ui(lang);
  const a = about(lang);
  const t = { lang: L.tag, dir: L.rtl ? ('rtl' as const) : undefined };
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(scrollY > 4);
    addEventListener('scroll', onScroll, { passive: true });
    return () => removeEventListener('scroll', onScroll);
  }, []);
  useEffect(() => {
    localStorage.setItem('speakfir:lang', lang);
    document.title = a.metaTitle;
    document.querySelector('meta[name="description"]')?.setAttribute('content', a.metaDesc);
  }, [lang, a]);
  const backdrop = figure('810000', 900);

  const cta = (
    <a
      href="/"
      className="sheen relative inline-flex min-h-14 items-center justify-center gap-2 rounded-full bg-chalk px-8 py-2 text-center text-lg leading-snug font-semibold text-neel hover:bg-white"
    >
      <Icon name="mic" size={22} />
      {a.start}
    </a>
  );

  return (
    <MotionConfig reducedMotion="user">
      {/* Size utilities set their own line height: give Indian-script headings room, and Nastaliq its tall lines. */}
      <div {...t} className="min-h-dvh overflow-x-clip [&:not(:lang(en))_:is(h2,h3)]:leading-[1.35] [&:lang(ur)_*]:leading-[2.1]">
        <a href="#main" className="sr-only z-50 rounded-full bg-chalk text-neel focus:not-sr-only focus:fixed focus:start-2 focus:top-2 focus:px-4 focus:py-2">
          {a.skip}
        </a>
        <div className="relative z-40 [@media(min-height:560px)]:sticky [@media(min-height:560px)]:top-0">
          <EmergencyBand text={w.emergency} langTag={L.tag} rtl={L.rtl} urgent={false} onSafe={() => {}} />
          <div className="relative">
            <span
              aria-hidden="true"
              className={`glass-strong absolute inset-0 transition-opacity duration-300 motion-reduce:transition-none ${scrolled ? 'opacity-100' : 'opacity-0'}`}
            />
            <header className="relative mx-auto flex h-16 max-w-6xl items-center gap-3 px-5">
              <a href="/" translate="no" className="display me-auto inline-flex items-center gap-2 text-xl tracking-tight sm:text-2xl">
                <KolamMark />
                SpeakFIR
              </a>
              <label className="glass-pill relative inline-flex h-10 items-center rounded-full ps-3 pe-2 text-sm">
                <span className="sr-only">{u.chooseLang}</span>
                <select
                  value={lang}
                  onChange={(e) => setLang(e.target.value as LangId)}
                  className="h-full cursor-pointer appearance-none bg-transparent pe-5 text-chalk focus-visible:outline-none"
                >
                  {LANGS.map((l) => (
                    <option key={l.id} value={l.id} lang={l.tag} className="bg-neel">
                      {l.native}
                    </option>
                  ))}
                </select>
                <Icon name="back" size={14} className="pointer-events-none absolute end-2.5 -rotate-90" />
              </label>
            </header>
          </div>
        </div>

        <main id="main" tabIndex={-1} className="focus:outline-none">
          {/* 1. Hero */}
          <section aria-labelledby="hero" className="relative isolate">
            <svg aria-hidden="true" viewBox="0 0 900 900" className="pointer-events-none absolute top-1/2 left-1/2 -z-10 w-[900px] max-w-none -translate-x-1/4 -translate-y-1/2 lg:left-2/3">
              <motion.path
                d={backdrop.path}
                fill="none"
                stroke="var(--color-chalk)"
                strokeOpacity={0.06}
                strokeWidth={3}
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 2.4, ease: [0.45, 0, 0.25, 1] }}
              />
              {backdrop.dots.map(([x, y], k) => (
                <circle key={k} cx={x} cy={y} r={5} fill="var(--color-chalk)" fillOpacity={0.08} />
              ))}
            </svg>
            <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 pt-10 pb-20 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-16 lg:pt-16 lg:pb-28">
              <div>
                <RisingLines id="hero" text={w.promise} className="display hero max-w-[16ch]" />
                <p className="rise-line mt-6 max-w-xl text-[1.25rem] text-muted [--line:3]">{a.heroSub}</p>
                <div className="rise-line mt-8 flex flex-wrap items-center gap-x-6 gap-y-4 [--line:4]">
                  {cta}
                  <a href="#how" className="inline-flex min-h-12 items-center text-chalk underline underline-offset-4 hover:text-white">
                    {a.howLink}
                  </a>
                </div>
                <p className="rise-line mt-5 text-base text-muted [--line:5]">{a.heroNote}</p>
              </div>
              <PhoneMock lang={lang} />
            </div>
          </section>

          {/* 2. The problem: on paper, because it is about a document. */}
          <section aria-labelledby="problem" className="mx-auto max-w-6xl px-5 py-16 lg:py-24">
            <Reveal className="paper paper-on-indigo grid gap-10 px-6 py-10 sm:px-12 sm:py-14 lg:grid-cols-[1fr_1fr] lg:gap-16">
              <div>
                <h2 id="problem" className="display text-[clamp(1.75rem,5vw,2.6rem)] leading-[1.12]">
                  {a.problemTitle}
                </h2>
                <p className="mt-5 max-w-[60ch] text-ink-2">{a.problemBody}</p>
              </div>
              <div className="flex flex-col">
                {[
                  [a.stat1, a.stat1Text],
                  [a.stat2, a.stat2Text],
                ].map(([n, text]) => (
                  <p key={n} className="border-t border-ink/10 py-6 first:border-t-0 first:pt-0">
                    <span className="display tabular block text-[clamp(3rem,11vw,4.75rem)] leading-none text-link">{n}</span>
                    <span className="mt-2 block text-lg">{text}</span>
                  </p>
                ))}
                <p className="mt-auto border-t border-ink/10 pt-4 text-[0.9375rem] text-ink-2">{a.sources}</p>
              </div>
            </Reveal>
          </section>

          {/* 3. How it works */}
          <section id="how" aria-labelledby="how-title" className="mx-auto max-w-6xl scroll-mt-32 px-5 py-16 lg:py-24">
            <Reveal>
              <H2 id="how-title">{a.howTitle}</H2>
              <div className="mt-6 hidden lg:block">
                <KolamProgress total={4} done={[true, true, true, true]} current={4} />
              </div>
            </Reveal>
            <ol className="mt-10 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
              {a.steps.map(([title, text], i) => (
                <Reveal key={i} delay={i * 0.08}>
                  <li className="flex flex-col gap-2">
                    <span className="display tabular text-4xl text-haldi" aria-hidden="true">
                      {i + 1}
                    </span>
                    <h3 className="display text-[1.375rem] leading-tight">{title}</h3>
                    <p className="text-muted">{text}</p>
                  </li>
                </Reveal>
              ))}
            </ol>
          </section>

          {/* 4. Features */}
          <section aria-labelledby="features" className="mx-auto max-w-6xl px-5 py-16 lg:py-24">
            <Reveal>
              <H2 id="features">{a.featuresTitle}</H2>
            </Reveal>
            <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {a.features.map(([title, text], i) => (
                <Reveal key={i} delay={(i % 3) * 0.06} className={i === 0 ? 'sm:col-span-2 lg:col-span-1' : i === a.features.length - 1 ? 'sm:col-span-2' : ''}>
                  <li className="flex h-full flex-col gap-2 rounded-[var(--radius-field)] bg-neel-raised p-5 shadow-[0_18px_40px_-24px_rgb(13_16_58/0.9)]">
                    {i === 0 ? (
                      <span aria-hidden="true" className="flex flex-wrap gap-x-2.5 text-2xl text-haldi">
                        {SPECIMEN.map(([ch, l]) => (
                          <span key={l} lang={langById(l).tag} className="display">
                            {ch}
                          </span>
                        ))}
                      </span>
                    ) : (
                      <Icon name={FEATURE_ICONS[i]} className="text-haldi" />
                    )}
                    <h3 className="display text-xl leading-tight">{title}</h3>
                    <p className="text-base text-muted">{text}</p>
                  </li>
                </Reveal>
              ))}
            </ul>
          </section>

          {/* 5. Built by us, and what we borrow */}
          <section aria-labelledby="built" className="mx-auto max-w-6xl px-5 py-16 lg:py-24">
            <Reveal>
              <H2 id="built">{a.builtTitle}</H2>
              <p className="mt-4 max-w-2xl text-muted">{a.builtIntro}</p>
            </Reveal>
            <ol className="relative mt-10 grid gap-4 lg:grid-cols-5 lg:gap-3">
              {a.nodes.map(([title, text], i) => {
                const tag = i === 0 ? a.tagBrowser : i === 3 ? a.tagAi : a.tagOurs;
                const tagClass = i === 0 ? 'ring-1 ring-muted/50 text-muted' : i === 3 ? 'border border-dashed border-muted/60 text-muted' : 'bg-chalk text-neel';
                return (
                  <Reveal key={i} delay={i * 0.08}>
                    <li className={`relative flex h-full flex-col gap-2 rounded-[var(--radius-field)] p-5 ${i === 3 ? 'border border-dashed border-muted/50' : 'bg-neel-raised'}`}>
                      <span className={`self-start rounded-full px-2.5 py-0.5 text-sm ${tagClass}`}>{tag}</span>
                      <h3 className="display text-xl leading-tight">{title}</h3>
                      <p className="text-base text-muted">{text}</p>
                      {i < 4 && (
                        <Icon
                          name="back"
                          size={20}
                          className={`absolute start-1/2 -bottom-4 z-10 -translate-x-1/2 -rotate-90 text-haldi lg:start-auto lg:top-1/2 lg:-end-3.5 lg:bottom-auto lg:translate-x-0 lg:-translate-y-1/2 ${L.rtl ? 'lg:rotate-0' : 'lg:rotate-180'}`}
                        />
                      )}
                    </li>
                  </Reveal>
                );
              })}
            </ol>
            <Reveal>
              <p className="mt-6 max-w-2xl text-base text-muted">{a.builtNote}</p>
            </Reveal>
          </section>

          {/* 6. Know your rights: paper, like the rights on the letter. */}
          <section aria-labelledby="rights" className="mx-auto max-w-6xl px-5 py-16 lg:py-24">
            <Reveal className="paper paper-on-indigo px-6 py-10 sm:px-12 sm:py-14">
              <h2 id="rights" className="display flex items-center gap-3 text-[clamp(1.75rem,5vw,2.6rem)] leading-[1.12]">
                <Icon name="shield" size={32} className="shrink-0 text-link" />
                {a.rightsTitle}
              </h2>
              <ul className="mt-8 grid gap-8 lg:grid-cols-3">
                {a.rights.map(([title, text], i) => (
                  <li key={i} className="border-t border-ink/10 pt-5">
                    <h3 className="display text-xl leading-tight">{title}</h3>
                    <p className="mt-2 text-ink-2">{text}</p>
                    <p translate="no" dir="ltr" className="tabular mt-2 text-sm text-link">
                      {LAWS[i]}
                    </p>
                  </li>
                ))}
              </ul>
              <p className="mt-8 border-t border-ink/10 pt-4 text-[0.9375rem] text-ink-2">{a.rightsNote}</p>
            </Reveal>
          </section>

          {/* 7. Trust and limits */}
          <section aria-labelledby="trust" className="mx-auto grid max-w-6xl gap-10 px-5 py-16 lg:grid-cols-2 lg:gap-16 lg:py-24">
            <Reveal>
              <H2 id="trust">{a.trustTitle}</H2>
              <ul className="mt-6 flex flex-col gap-4">
                {a.trust.map((s) => (
                  <li key={s} className="flex gap-3">
                    <Icon name="check" className="mt-0.5 shrink-0 text-haldi" />
                    {s}
                  </li>
                ))}
              </ul>
            </Reveal>
            <Reveal delay={0.08}>
              <h3 className="display text-2xl">{a.helpTitle}</h3>
              <ul className="mt-3 flex flex-col">
                {HELPLINES.map((n, i) => (
                  <li key={n} className="border-t border-chalk/10 first:border-t-0">
                    <a href={`tel:${n}`} className="-mx-2 flex min-h-16 items-center gap-4 rounded-lg px-2 py-2 hover:bg-neel-hover/50">
                      <span className="w-20 shrink-0">
                        <span translate="no" className={`tabular display text-3xl ${n === '112' ? '-ms-2 rounded-lg bg-sindoor px-2 text-white' : ''}`} style={{ fontStretch: '100%' }}>
                          {n}
                        </span>
                      </span>
                      <span className="text-muted">{a.help[i]}</span>
                      <Icon name="phone" size={20} className="ms-auto shrink-0" />
                    </a>
                  </li>
                ))}
              </ul>
            </Reveal>
          </section>

          {/* 7b. Why this can't wait: the sourced data story. Its closing line leads into the call to action. */}
          <WhyNow />

          {/* 8. Footer call to action */}
          <section aria-labelledby="ready" className="border-t border-chalk/10">
            <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-16 sm:grid-cols-[auto_1fr] lg:py-24">
              <span aria-hidden="true" className="relative hidden size-40 sm:block">
                <ClosingKolam seed="SFIR-2026-284613" size={160} still />
              </span>
              <Reveal>
                <H2 id="ready">{a.footerTitle}</H2>
                <p className="mt-3 max-w-xl text-muted">{a.footerText}</p>
                <div className="mt-8">{cta}</div>
              </Reveal>
            </div>
          </section>
        </main>

        <footer className="mx-auto max-w-6xl border-t border-chalk/10 px-5 py-8 text-muted">
          {/* About the builder: one quiet line, English only. */}
          <p lang="en" dir="ltr" className="max-w-3xl text-sm leading-relaxed">
            Built by Jaya Surya Penumatcha. Previously won the Builders Track at No Hands: The Wispr Challenge (WeMakeDevs × Wispr Flow, Oct 2026) with{' '}
            <a href={BUILDER_PROJECT} target="_blank" rel="noopener" className="text-chalk underline underline-offset-4 hover:text-white">
              NoHandsPilot
            </a>
            , a hands-free voice control tool for Mac. SpeakFIR was built new for India Runs on Voice.{' '}
            <a href={REPO} target="_blank" rel="noopener" lang={L.tag} dir={L.rtl ? 'rtl' : undefined} className="inline-flex items-center gap-1 whitespace-nowrap text-chalk underline underline-offset-4 hover:text-white">
              {a.github}
              <Icon name="external" size={14} />
            </a>
          </p>
          <p lang="en" dir="ltr" className="mt-3 text-sm">
            <a href="/benchmark" className="text-chalk underline underline-offset-4 hover:text-white">
              Benchmark: how accurate is the offline reader?
            </a>
          </p>
          <p className="mt-5 max-w-2xl border-t border-chalk/10 pt-5 text-base">{u.legal}</p>
        </footer>
      </div>
    </MotionConfig>
  );
}
