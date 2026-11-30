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
import { fill, langById, spoken, words, type LangId } from '../i18n.ts';
import { canListen, findVoice, speak, stopSpeaking, type Listener } from '../speech.ts';
import { store } from '../store.ts';
import { appendText } from './Story.tsx';

export function questionText(lang: LangId, q: Question, forSpeech = false) {
  if (q.text) return q.text;
  const w = forSpeech ? spoken(lang) : words(lang);
  return q.options ? fill(w.clarify, { a: q.options[0], b: q.options[1] }) : w.q[q.field];
}

export function Questions(props: Omit<Parameters<typeof Asking>[0], 'question'> & { question?: Question }) {
  const { question, busy } = props;
  if (!question || busy) return <Writing complaint={props.complaint} lang={props.lang} />;
  return <Asking {...props} question={question} />;
}

/** The final AI pass: the line keeps moving while the complaint is written up. */
function Writing({ complaint, lang }: { complaint: Complaint; lang: LangId }) {
  return (
    <div className="mx-auto grid max-w-6xl gap-10 px-5 pt-6 pb-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]">
      <div className="flex flex-col items-center gap-6 pt-6 text-center">
        <KolamRing size={180} listening />
        <h1 tabIndex={-1} className="display question focus:outline-none" aria-live="polite">
          Writing your complaint properly…
        </h1>
        <p className="max-w-md text-muted">This takes a few seconds. Your answers are being put together in clear English.</p>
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
}: {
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
  const [answer, setAnswer] = useState('');
  const [sound, setSound] = useState(() => store.get('speakfir:sound') !== 'off');
  const [open, setOpen] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const text = questionText(lang, question);
  // AI questions in Hinglish come in Latin letters, so an English voice reads them best.
  const voice = question.text && lang === 'hinglish' ? 'en' : L.voice;
  const canSpeak = !!findVoice(voice);

  useEffect(() => {
    listener.clearError();
    return () => listener.stop();
  }, [listener.stop, listener.clearError]);
  useEffect(() => {
    setAnswer('');
    if (sound) speak(questionText(lang, question, true), voice);
    return () => {
      stopSpeaking();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question.field, question.text, question.options?.join()]);

  useEffect(() => onTyping(emergencyCount(answer)), [answer, onTyping]);
  useEffect(() => () => onTyping(0), [onTyping]);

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
          <p className="text-base text-muted" aria-live="polite">
            {progress.done} of {progress.total} details collected
          </p>
        </div>

        {notice && <p className="rounded-[var(--radius-field)] bg-neel-raised p-4 text-base">{notice}</p>}

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={text}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="flex items-start gap-3"
          >
            <h1 tabIndex={-1} lang={L.tag} dir={L.rtl ? 'rtl' : undefined} className="display question flex-1 focus:outline-none">
              {text}
            </h1>
            {canSpeak && (
              <button
                type="button"
                onClick={() => speak(questionText(lang, question, true), voice)}
                aria-label="Hear the question again"
                className="mt-1 grid size-12 shrink-0 place-items-center rounded-full bg-neel-raised hover:bg-[#30388f]"
              >
                <Icon name="speaker" />
              </button>
            )}
          </motion.div>
        </AnimatePresence>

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
              size={150}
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
            placeholder={canListen ? 'Speak, or type your answer…' : 'Type your answer…'}
            className="min-h-[3lh] w-full rounded-[var(--radius-field)] bg-neel-raised px-4 py-3 text-lg text-chalk placeholder:text-muted/80 focus-visible:outline-3 focus-visible:outline-haldi"
          />
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={!answer.trim() || busy}
              lang={L.tag}
              className="min-h-14 flex-1 rounded-full bg-chalk px-6 text-lg font-semibold text-neel transition-colors hover:bg-white disabled:cursor-not-allowed disabled:bg-neel-raised disabled:text-muted"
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
              className="min-h-14 rounded-full px-5 text-lg text-chalk ring-1 ring-muted/50 hover:bg-neel-raised"
            >
              {w.skip}
            </button>
          </div>
          <button
            type="button"
            onClick={toggleSound}
            aria-pressed={sound}
            className="inline-flex min-h-12 items-center gap-2 self-start rounded-full px-1 text-base text-muted hover:text-chalk"
          >
            <Icon name="speaker" size={20} />
            Read questions aloud
            <span aria-hidden="true" className={`rounded-full px-2 py-0.5 text-sm ${sound ? 'bg-chalk text-neel' : 'bg-neel-raised text-muted'}`}>
              {sound ? 'On' : 'Off'}
            </span>
          </button>
          {!canSpeak && (
            <p className="text-base text-muted">This device has no {L.english} voice, so questions are shown but not spoken.</p>
          )}
        </form>
      </div>

      {/* The complaint builds up as you answer: beside the questions on wide screens, in a drawer on phones. */}
      <aside className="hidden lg:block">
        <div className="sticky top-20">
          <Sheet complaint={complaint} lang={L.tag} preview heading="Your complaint so far" />
        </div>
      </aside>
      <div className="fixed inset-x-0 bottom-0 z-30 lg:hidden">
        <AnimatePresence initial={false}>
          {open && (
            <motion.div
              id="preview-drawer"
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
              className="max-h-[70vh] overflow-y-auto overscroll-contain bg-desk px-3 pt-3"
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
          className="flex min-h-14 w-full items-center justify-between gap-3 bg-paper px-5 pb-[env(safe-area-inset-bottom)] text-left text-base font-medium text-ink shadow-[0_-8px_24px_-12px_rgb(0_0_0/0.4)]"
        >
          <span>{open ? 'Hide your complaint' : 'See your complaint so far'}</span>
          <span className="tabular text-ink-2">
            {progress.done} of {progress.total}
          </span>
        </button>
      </div>
    </div>
  );
}
