import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { emergencyCount } from '../../shared/extract.ts';
import type { Complaint, Question } from '../../shared/schema.ts';
import { GrowField } from '../components/GrowField.tsx';
import { Icon } from '../components/Icons.tsx';
import { KolamRing } from '../components/Kolam.tsx';
import { KolamProgress } from '../components/KolamProgress.tsx';
import { MicButton } from '../components/MicButton.tsx';
import { Sheet } from '../components/Sheet.tsx';
import { VoiceStatus } from '../components/VoiceStatus.tsx';
import { fill, langById, spoken, ui, words, type LangId } from '../i18n.ts';
import { canListen, chooseVoice, speak, stopSpeaking, useVoices, type Listener } from '../speech.ts';
import { store } from '../store.ts';
import { appendText } from './Story.tsx';
import { questionTurn } from '../../shared/handsfree.ts';
import { voiceOf, type HandsFree } from '../useHandsFree.ts';

export function questionText(lang: LangId, q: Question, forSpeech = false) {
  if (q.text) return q.text;
  const w = forSpeech ? spoken(lang) : words(lang);
  return q.options ? fill(w.clarify, { a: q.options[0], b: q.options[1] }) : w.q[q.field];
}

/**
 * The question, word by word. `spokenTo` (0 to 1) follows the voice reading it; null means no voice is leading, so
 * the words arrive 40 ms apart. With reduced motion they are all there at once. The heading's text stays whole for
 * screen readers either way.
 */
function SpokenWords({ text, spokenTo }: { text: string; spokenTo: number | null }) {
  const parts = text.split(/(\s+)/);
  const words = parts.filter((p) => !/^\s+$/.test(p));
  let n = -1;
  return parts.map((p, k) => {
    if (/^\s+$/.test(p)) return p;
    n++;
    const lead = spokenTo != null;
    const shown = !lead || n / words.length < spokenTo + 0.001 || n === 0;
    return (
      <span
        key={k}
        className={`[line-height:inherit] ${lead ? `transition-opacity duration-200 ${shown ? 'opacity-100' : 'opacity-0'}` : 'word-in'}`}
        style={lead ? undefined : { animationDelay: `${n * 40}ms` }}
      >
        {p}
      </span>
    );
  });
}

export function Questions(props: Omit<Parameters<typeof Asking>[0], 'question'> & { question?: Question }) {
  const { question, busy } = props;
  if (!question || busy) return <Writing complaint={props.complaint} lang={props.lang} />;
  return <Asking {...props} question={question} />;
}

/** The final AI pass: the line keeps moving while the complaint is written up. */
function Writing({ complaint, lang }: { complaint: Complaint; lang: LangId }) {
  // After 12 seconds, a kind word about the wait.
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setSlow(true), 12000);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className="mx-auto grid max-w-6xl gap-10 px-5 pt-6 pb-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]">
      <div className="flex flex-col items-center gap-6 pt-6 text-center">
        <KolamRing size={180} listening={false} thinking />
        <h1 tabIndex={-1} className="display question focus:outline-none" aria-live="polite">
          Writing your complaint properly…
        </h1>
        <p className="max-w-md text-muted">This takes a few seconds. Your answers are being put together in clear English.</p>
        {slow && (
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="max-w-md text-chalk" aria-live="polite">
            Still writing. A slow connection can take a little longer. Your answers are safe on this phone, and if it does not
            finish, SpeakFIR carries on in basic mode.
          </motion.p>
        )}
      </div>
      <aside className="hidden lg:block">
        <Sheet complaint={complaint} lang={langById(lang).tag} preview heading="Your complaint so far" />
      </aside>
    </div>
  );
}

function Asking({
  lang,
  question,
  complaint,
  progress,
  listener,
  onAnswer,
  onTyping,
  busy,
  notice,
  hf,
  onBack,
}: {
  hf: HandsFree;
  /** Hands-free "go back": the previous question again. */
  onBack: () => void;
  lang: LangId;
  question: Question;
  complaint: Complaint;
  progress: { total: number; done: number; flags: boolean[]; current: number };
  listener: Listener;
  onAnswer: (text: string, skipped?: boolean) => void;
  /** Danger phrases in the answer being typed, so the 112 card comes forward before it is sent. */
  onTyping: (dangerPhrases: number) => void;
  busy: boolean;
  notice?: string;
}) {
  const L = langById(lang);
  const w = words(lang);
  const u = ui(lang);
  const t = { lang: L.tag, dir: L.rtl ? ('rtl' as const) : undefined };
  const [answer, setAnswer] = useState('');
  const [sound, setSound] = useState(() => store.get('speakfir:sound') !== 'off');
  const [open, setOpen] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const text = questionText(lang, question);
  // AI questions in Hinglish come in Latin letters, so an English voice reads them best.
  const voice = question.text && lang === 'hinglish' ? 'en' : L.voice;
  const voices = useVoices(voice);
  const canSpeak = !!voices.current;

  useEffect(() => {
    listener.clearError();
    return () => listener.stop();
  }, [listener.stop, listener.clearError]);
  // When voice typing cannot run (offline, blocked), the answer box takes over.
  useEffect(() => {
    if (listener.error && (listener.error !== 'no-speech' || listener.failures >= 2)) field.current?.focus();
  }, [listener.error, listener.failures]);
  // A new question takes focus, so screen readers announce it, and is scrolled into view only if it is off-screen.
  const heading = useRef<HTMLHeadingElement>(null);
  const firstQuestion = useRef(true);
  useEffect(() => {
    if (firstQuestion.current) {
      firstQuestion.current = false;
      return;
    }
    const el = heading.current;
    if (!el) return;
    el.focus({ preventScroll: true });
    const top = el.getBoundingClientRect().top;
    if (top < 128 || top > innerHeight - 120)
      scrollTo({ top: scrollY + top - 80, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, [text]);
  // The question arrives as if spoken: word by word. When it is read aloud, the words follow the voice (on voices
  // that report word boundaries); otherwise, or if the voice is silent for 700 ms, they arrive 40 ms apart.
  const [spokenTo, setSpokenTo] = useState<number | null>(null);
  useEffect(() => {
    setAnswer('');
    setSpokenTo(null);
    if (!sound || hf.isOn()) return;
    let heard = false;
    const guard = setTimeout(() => !heard && setSpokenTo(null), 700);
    const started = speak(
      questionText(lang, question, true),
      voice,
      () => setSpokenTo(null),
      (f) => {
        heard = true;
        setSpokenTo(f);
      },
    );
    if (started) setSpokenTo(0);
    return () => {
      clearTimeout(guard);
      stopSpeaking();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question.field, question.text, question.options?.join()]);

  useEffect(() => onTyping(emergencyCount(answer)), [answer, onTyping]);
  useEffect(() => () => onTyping(0), [onTyping]);

  // The loop below outlives renders, so it calls the latest callbacks.
  const latest = useRef({ onAnswer, onBack });
  latest.current = { onAnswer, onBack };
  // Hands-free: speak the question, open the microphone, and after an answer and a pause say "Got it" and go on.
  // "skip", "repeat", "go back" and "stop" steer. Silence: ask once more, then skip; silence never answers.
  useEffect(() => {
    if (!hf.active) return;
    let alive = true;
    const live = () => alive && hf.isOn();
    const own = voiceOf(lang);
    void (async () => {
      let tries = 0;
      for (;;) {
        setAnswer('');
        await hf.say(questionText(lang, question, true), voice);
        if (!live()) return;
        let got = '';
        await hf.listen((said) => {
          got = appendText(got, said);
          setAnswer(got);
        }, 1800);
        if (!live()) return;
        const turn = questionTurn(got, tries);
        if (turn.action === 'answer') {
          await hf.say(u.hfGotIt, own);
          if (live()) latest.current.onAnswer(turn.text);
          return;
        }
        setAnswer('');
        if (turn.action === 'skip') {
          await hf.say(u.hfSkipping, own);
          if (live()) latest.current.onAnswer('', true);
          return;
        }
        if (turn.action === 'back') return latest.current.onBack();
        if (turn.action === 'stop') return hf.pause();
        if (turn.action === 'reask') {
          tries++;
          await hf.say(u.hfAgain, own);
          if (!live()) return;
        }
      }
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hf.active, question]);

  const toggleSound = () => {
    const next = !sound;
    setSound(next);
    store.set('speakfir:sound', next ? 'on' : 'off');
    if (!next) stopSpeaking();
  };
  const toggleMic = () =>
    listener.listening ? listener.stop() : listener.start((t) => setAnswer((prev) => appendText(prev, t)));
  const submit = (value = answer) => {
    listener.stop();
    stopSpeaking();
    if (value.trim()) onAnswer(value.trim());
  };

  return (
    <div className="mx-auto grid max-w-6xl gap-10 px-5 pt-2 pb-28 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:pb-16">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <KolamProgress total={progress.total} done={progress.flags} current={progress.current} />
          <p {...t} className="text-base text-muted" aria-live="polite">
            {fill(u.collected, { n: String(progress.done), t: String(progress.total) })}
          </p>
        </div>

        {notice && <p className="rounded-[var(--radius-field)] bg-neel-raised p-4 text-base">{notice}</p>}

        {/* Every built-in question for this language sits invisibly in the same grid cell, so the block is as tall as the
            tallest one (up to 4 lines on phones, 5 on desktop) and the answer box and buttons stay put between questions. */}
        {/* The question sits at the foot of its reserved block: the spare room falls above the heading, next to the
            progress line, and the question stays close to its microphone and answer. */}
        <div className="flex items-end gap-3">
          <div className="grid flex-1">
            <div
              aria-hidden="true"
              lang={L.tag}
              dir={L.rtl ? 'rtl' : undefined}
              className="display question invisible grid max-h-[4lh] overflow-hidden [grid-area:1/1] lg:max-h-[5lh]"
            >
              {[...new Set([...Object.values(w.q), text])].map((t) => (
                <p key={t} className="[grid-area:1/1]">
                  {t}
                </p>
              ))}
            </div>
            <AnimatePresence initial={false}>
              <motion.h1
                key={text}
                ref={(el) => {
                  if (el) heading.current = el;
                }}
                tabIndex={-1}
                lang={L.tag}
                dir={L.rtl ? 'rtl' : undefined}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, transition: { duration: 0.14 } }}
                transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                className="display question self-end focus:outline-none [grid-area:1/1]"
              >
                <SpokenWords text={text} spokenTo={spokenTo} />
              </motion.h1>
            </AnimatePresence>
          </div>
          {canSpeak && (
            <button
              type="button"
              onClick={() => speak(questionText(lang, question, true), voice)}
              aria-label="Hear the question again"
              className="glass-pill mb-1 grid size-12 shrink-0 place-items-center rounded-full hover:bg-neel-hover"
            >
              <Icon name="speaker" />
            </button>
          )}
        </div>

        {question.options && (
          <div className="flex flex-wrap gap-3">
            {question.options.map((o) => (
              <button
                key={o}
                type="button"
                onClick={() => submit(o)}
                className="min-h-12 rounded-full bg-chalk px-5 text-left font-semibold text-neel hover:bg-white"
              >
                {o}
              </button>
            ))}
          </div>
        )}

        {canListen && (
          <div className="flex flex-col items-center gap-1">
            <MicButton
              size={innerWidth >= 1024 ? 184 : 150}
              listening={listener.listening}
              onPress={toggleMic}
              label={listener.listening ? w.listening : w.tapToSpeak}
              langTag={L.tag}
              levels={listener.levels}
            />
            <VoiceStatus listener={listener} lang={L} />
          </div>
        )}

        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <label htmlFor="answer" className="sr-only">
            Your answer
          </label>
          {/* The answer box and its buttons float as one pane of glass over the kolam ground. */}
          <div className="glass flex flex-col gap-3 rounded-[1.375rem] p-2.5 sm:p-3">
          <GrowField
            ref={field}
            id="answer"
            name="answer"
            lang={L.tag}
            dir={L.rtl ? 'rtl' : 'auto'}
            autoComplete={question.field === 'name' ? 'name' : question.field === 'contact' ? 'tel' : 'off'}
            inputMode={question.field === 'contact' ? 'tel' : undefined}
            rows={2}
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && answer.trim()) {
                e.preventDefault();
                submit();
              }
            }}
            placeholder={canListen ? u.answerPh : u.answerPhNoMic}
            className="min-h-[3lh] w-full rounded-[var(--radius-field)] bg-neel-deep/45 px-4 py-3 text-lg text-chalk shadow-[inset_0_1px_3px_rgb(13_16_58/0.5)] placeholder:text-muted focus-visible:outline-3 focus-visible:outline-haldi"
          />
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={!answer.trim() || busy}
              lang={L.tag}
              className="sheen relative min-h-14 flex-1 rounded-full bg-chalk px-6 text-lg font-semibold text-neel transition-colors hover:bg-white disabled:cursor-not-allowed disabled:bg-transparent disabled:text-muted disabled:ring-1 disabled:ring-muted/40"
            >
              {w.next}
            </button>
            <button
              type="button"
              onClick={() => {
                listener.stop();
                stopSpeaking();
                onAnswer('', true);
              }}
              disabled={busy}
              lang={L.tag}
              className="glass-pill min-h-14 rounded-full px-5 text-lg text-chalk hover:bg-neel-hover"
            >
              {w.skip}
            </button>
          </div>
          </div>
          <button
            type="button"
            onClick={toggleSound}
            aria-pressed={sound}
            className="inline-flex min-h-12 items-center gap-2 self-start rounded-full px-1 text-base text-muted hover:text-chalk"
          >
            <Icon name="speaker" size={20} />
            <span {...t}>{u.readAloud}</span>
            <span aria-hidden="true" {...t} className={`rounded-full px-2 py-0.5 text-sm ${sound ? 'bg-chalk text-neel' : 'bg-neel-raised text-muted'}`}>
              {sound ? u.on : u.off}
            </span>
          </button>
          {voices.list.length > 1 && (
            <label className="inline-flex min-h-12 items-center gap-2 self-start px-1 text-base text-muted">
              <span {...t}>{u.voice}</span>
              <select
                value={voices.picked ? voices.current?.voiceURI : ''}
                onChange={(e) => {
                  chooseVoice(voice, e.target.value || null);
                  if (sound) speak(questionText(lang, question, true), voice);
                }}
                className="max-w-[16rem] rounded-full bg-neel-raised px-3 py-1.5 text-chalk"
              >
                <option value="">
                  {u.voiceAuto} ({voices.list[0].name})
                </option>
                {voices.list.map((v) => (
                  <option key={v.voiceURI} value={v.voiceURI}>
                    {v.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {!canSpeak && (
            <p className="text-base text-muted">This device has no {L.english} voice, so questions are shown but not spoken.</p>
          )}
        </form>
      </div>

      {/* The complaint builds up as you answer: beside the questions on wide screens, in a drawer on phones. */}
      <aside className="hidden lg:block">
        <div className="under-paper sticky top-32">
          <Sheet complaint={complaint} lang={L.tag} preview heading="Your complaint so far" />
        </div>
      </aside>
      <div className="bottom-bar fixed inset-x-0 bottom-0 z-30 lg:hidden">
        <AnimatePresence initial={false}>
          {open && (
            <motion.div
              id="preview-drawer"
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
              className="glass-strong max-h-[70vh] overflow-y-auto overscroll-contain rounded-t-[1.375rem] px-3 pt-3"
            >
              <Sheet complaint={complaint} lang={L.tag} preview heading="Your complaint so far" />
            </motion.div>
          )}
        </AnimatePresence>
        <button
          type="button"
          aria-expanded={open}
          aria-controls="preview-drawer"
          onClick={() => setOpen(!open)}
          className={`glass-strong no-press shadow-[inset_0_1px_0_rgb(243_244_251/0.16),0_-14px_32px_-16px_rgb(13_16_58/0.75)] flex min-h-14 w-full items-center justify-between gap-3 px-5 pb-[env(safe-area-inset-bottom)] text-left text-base font-medium text-chalk ${open ? '' : 'rounded-t-[1.375rem]'}`}
        >
          <span {...t}>{open ? u.hideSoFar : u.seeSoFar}</span>
          <span className="tabular text-muted">
            {progress.done} of {progress.total}
          </span>
        </button>
      </div>
    </div>
  );
}
