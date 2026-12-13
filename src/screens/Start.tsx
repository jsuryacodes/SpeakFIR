import { LanguagePicker } from '../components/LanguagePicker.tsx';
import { MicButton } from '../components/MicButton.tsx';
import { Icon } from '../components/Icons.tsx';
import { InstallApp } from '../components/InstallApp.tsx';
import { AnimatePresence, motion } from 'motion/react';
import { useLayoutEffect, useRef, type HTMLAttributes } from 'react';
import { figure } from '../components/ClosingKolam.tsx';
import { LANGS, fill, langById, ui, words, type LangId } from '../i18n.ts';

export interface StartProps {
  lang: LangId;
  onLang: (id: LangId) => void;
  onSpeak: () => void;
  onType: () => void;
  canListen: boolean;
  provider: string | null;
  aiOn: boolean;
  onAi: (on: boolean) => void;
  onDevice?: boolean;
  resume?: () => void;
  discard?: () => void;
  onRefused: () => void;
  auto: boolean;
  onAuto: (on: boolean) => void;
  discreet: boolean;
  onDiscreet: (on: boolean) => void;
  /** Discreet mode's voice: 'quiet' or 'off'. */
  whisper: string;
  onWhisper: (w: string) => void;
}

const ENGLISH_PROMISE = 'Speak your complaint. We’ll write it properly.';
// On desktop the kolam is the stage's anchor; on phones it stays the size it always was.
const heroSize = () => (innerWidth >= 1024 ? 420 : Math.min(300, Math.round(innerWidth * 0.72)));

/**
 * The middle layer of the hero: one very large, faint kolam behind the microphone, cropped by the viewport edge.
 * Each language seeds its own figure, so switching language redraws it in one stroke. With reduced motion it is
 * simply there.
 */
function BackdropKolam({ lang, size }: { lang: LangId; size: number }) {
  const i = Math.max(0, LANGS.findIndex((l) => l.id === lang));
  const { path, dots } = figure(`${(i + 1) % 10}${(i * 3 + 4) % 10}${(i * 7) % 10}000`, size);
  return (
    <div aria-hidden="true" className="backdrop-kolam pointer-events-none absolute top-1/2 left-1/2 -z-[1]" style={{ width: size, height: size, margin: -size / 2 }}>
      <AnimatePresence initial={false}>
        <motion.svg
          key={lang}
          viewBox={`0 0 ${size} ${size}`}
          width={size}
          height={size}
          className="absolute inset-0"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.4 } }}
        >
          <motion.path
            d={path}
            fill="none"
            stroke="var(--color-chalk)"
            strokeOpacity={0.055}
            strokeWidth={size > 700 ? 3 : 2.25}
            strokeLinejoin="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 1.6, ease: [0.45, 0, 0.25, 1] }}
          />
          {dots.map(([x, y], k) => (
            <circle key={k} cx={x} cy={y} r={size / 160} fill="var(--color-chalk)" fillOpacity={0.07} />
          ))}
        </motion.svg>
      </AnimatePresence>
    </div>
  );
}

/**
 * The promise rises in line by line (16 px, 80 ms apart, exponential ease-out). Words are measured after layout and
 * grouped by the line they landed on, so the stagger follows the real line breaks in every script.
 */
export function RisingLines({ text, ...rest }: { text: string } & HTMLAttributes<HTMLHeadingElement>) {
  const ref = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    const spans = ref.current?.querySelectorAll<HTMLElement>('[data-w]');
    if (!spans?.length) return;
    let line = -1;
    let top = -Infinity;
    for (const el of spans) {
      if (el.offsetTop > top + 4) {
        line++;
        top = el.offsetTop;
      }
      el.style.setProperty('--line', String(line));
    }
  }, [text]);
  const parts = text.split(/(\s+)/);
  return (
    <h1 ref={ref} {...rest}>
      {parts.map((p, k) =>
        /^\s+$/.test(p) ? (
          p
        ) : (
          <span key={k} data-w className="rise-line inline-block align-top [line-height:inherit]">
            {p}
          </span>
        ),
      )}
    </h1>
  );
}

export function Start({ lang, onLang, onSpeak, onType, canListen, provider, aiOn, onAi, onDevice, resume, discard, onRefused, auto, onAuto, discreet, onDiscreet, whisper, onWhisper }: StartProps) {
  const L = langById(lang);
  const w = words(lang);
  const u = ui(lang);
  // Text in the person's language carries its own lang and dir.
  const t = { lang: L.tag, dir: L.rtl ? ('rtl' as const) : undefined };
  const p = provider === 'anthropic' ? 'Anthropic' : 'OpenAI';
  // Changing language changes the hero's height. Keep the picker where it was on screen, so the chip just tapped
  // stays under the finger.
  const picker = useRef<HTMLDivElement>(null);
  const anchor = useRef<number | null>(null);
  const pick = (id: LangId) => {
    anchor.current = picker.current?.getBoundingClientRect().top ?? null;
    onLang(id);
  };
  useLayoutEffect(() => {
    if (anchor.current == null || !picker.current) return;
    const moved = picker.current.getBoundingClientRect().top - anchor.current;
    anchor.current = null;
    if (moved) scrollBy({ top: moved, behavior: 'instant' });
  }, [lang]);
  return (
    <div className="mx-auto grid max-w-5xl gap-x-16 gap-y-10 px-5 pt-8 pb-16 [overflow-anchor:none] lg:max-w-6xl lg:grid-cols-[minmax(0,35rem)_1fr] lg:gap-y-8 lg:pt-12 lg:[grid-template-areas:'title_mic''picker_mic''notes_notes']">
      <div className="lg:[grid-area:title]">
        {/* A steady minimum height per breakpoint absorbs most of the difference between scripts; the scroll anchor
            below absorbs the rest, so the picker never moves under the finger. */}
        <div className="grid min-h-[8.5rem] lg:min-h-[20rem]">
          {/* Changing language cross-fades the promise: the old one fades as the new one rises in, line by line. */}
          <AnimatePresence initial={false}>
            <motion.div key={lang} className="[grid-area:1/1]" exit={{ opacity: 0, transition: { duration: 0.18 } }}>
              <RisingLines text={w.promise} tabIndex={-1} lang={L.tag} dir={L.rtl ? 'rtl' : undefined} className="display hero focus:outline-none" />
              {lang !== 'en' && <p className="rise-line mt-3 text-lg text-muted [--line:4]">{ENGLISH_PROMISE}</p>}
            </motion.div>
          </AnimatePresence>
        </div>
        {resume && (
          <div className="glass mt-6 flex flex-wrap items-center gap-3 rounded-[var(--radius-field)] p-4">
            <p {...t} className="mr-auto">
              {u.unfinished}
            </p>
            <button type="button" onClick={resume} {...t} className="sheen relative min-h-12 rounded-full bg-chalk px-5 font-semibold text-neel hover:bg-white">
              {u.continueIt}
            </button>
            <button type="button" onClick={discard} {...t} className="min-h-12 rounded-full px-4 text-muted underline underline-offset-4 hover:text-chalk">
              {u.startFresh}
            </button>
          </div>
        )}
      </div>

      <div className="relative flex flex-col items-center gap-4 lg:[grid-area:mic] lg:self-center lg:justify-self-center">
        <BackdropKolam lang={lang} size={innerWidth >= 1024 ? 1040 : Math.round(innerWidth * 1.7)} />
        {canListen ? (
          <MicButton size={heroSize()} listening={false} onPress={onSpeak} label={w.tapToSpeak} langTag={L.tag} drawIn />
        ) : (
          <p {...t} className="glass max-w-sm rounded-[var(--radius-field)] p-4 text-muted">
            {u.noVoice}
          </p>
        )}
        <button
          type="button"
          onClick={onType}
          className="glass-pill inline-flex min-h-12 items-center gap-2 rounded-full px-5 text-chalk hover:bg-neel-hover"
        >
          <Icon name="keyboard" size={20} />
          <span {...t}>{canListen ? u.typeInstead : u.typeStory}</span>
        </button>
        {canListen && (
          <label className="flex max-w-sm cursor-pointer items-start gap-3 text-left">
            <input type="checkbox" checked={auto} onChange={(e) => onAuto(e.target.checked)} className="mt-1 size-5 shrink-0 accent-haldi" />
            <span {...t}>
              <span className="font-medium text-chalk">{u.handsFree}</span>
              <br />
              <span className="text-base text-muted">{u.handsFreeHint}</span>
            </span>
          </label>
        )}
        <div className="flex max-w-sm flex-col gap-2 text-left">
          <label className="flex cursor-pointer items-start gap-3">
            <input type="checkbox" checked={discreet} onChange={(e) => onDiscreet(e.target.checked)} className="mt-1 size-5 shrink-0 accent-haldi" />
            <span {...t}>
              <span className="font-medium text-chalk">{u.discreet}</span>
              <br />
              <span className="text-base text-muted">{u.discreetHint}</span>
            </span>
          </label>
          {discreet && (
            <div className="ms-8 flex flex-col gap-2">
              <div role="radiogroup" aria-label={u.voice} className="flex flex-wrap gap-x-5 gap-y-1">
                {(['quiet', 'off'] as const).map((v) => (
                  <label key={v} className="flex min-h-11 cursor-pointer items-center gap-2">
                    <input type="radio" name="whisper" checked={whisper === v} onChange={() => onWhisper(v)} className="size-5 accent-haldi" />
                    <span {...t}>{v === 'quiet' ? u.voiceQuiet : u.voiceOff}</span>
                  </label>
                ))}
              </div>
              <p {...t} className="text-sm text-muted">
                {u.exitHint}
              </p>
            </div>
          )}
        </div>
        <button type="button" onClick={onRefused} {...t} className="min-h-12 px-2 text-base text-muted underline underline-offset-4 hover:text-chalk">
          {u.spStartLink}
        </button>
        <InstallApp lang={lang} />
      </div>

      <div ref={picker} className="lg:[grid-area:picker]">
        <LanguagePicker value={lang} onChange={pick} />
      </div>

      <div className="flex flex-col gap-4 text-base text-muted lg:mt-8 lg:grid lg:grid-cols-3 lg:gap-x-10 lg:border-t lg:border-muted/20 lg:pt-6 lg:text-sm lg:[grid-area:notes]">
        <p className="flex gap-3">
          <Icon name="lock" size={20} className="mt-0.5 shrink-0 text-chalk" />
          <span {...t}>
            {provider && aiOn ? fill(u.privacyAi, { p }) : u.privacyLocal} {onDevice ? u.voiceDevice : u.voiceBrowser}
          </span>
        </p>
        {provider ? (
          <label className="flex cursor-pointer gap-3">
            <input
              type="checkbox"
              checked={aiOn}
              onChange={(e) => onAi(e.target.checked)}
              className="mt-1 size-5 shrink-0 accent-haldi"
            />
            <span {...t}>
              <span className="font-medium text-chalk">{u.useAi}</span>
              <br />
              {fill(u.useAiHint, { p })}
            </span>
          </label>
        ) : (
          <p className="flex items-start gap-3">
            <span {...t} className="mt-0.5 shrink-0 rounded-full bg-neel-raised px-2.5 py-0.5 text-sm text-chalk">
              {u.basicMode}
            </span>
            <span {...t}>{u.basicHint}</span>
          </p>
        )}
        <p {...t} className="text-sm">
          {u.legal}
        </p>
      </div>
    </div>
  );
}
