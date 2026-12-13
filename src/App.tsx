import { AnimatePresence, MotionConfig, useReducedMotion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { flushSync } from 'react-dom';
import { analyze, crossCheck, emergencyCount, progress as measure, type Answer } from '../shared/extract.ts';
import type { Analysis, Field, Trace } from '../shared/schema.ts';
import { EmergencyBand } from './components/EmergencyBand.tsx';
import { Icon, KolamMark } from './components/Icons.tsx';
import { Screen } from './components/Screen.tsx';
import { about, guessLang, langById, ui, words, type LangId } from './i18n.ts';
import { canListen, useListener, useOnline } from './speech.ts';
import { Questions, questionText } from './screens/Questions.tsx';
import { Review } from './screens/Review.tsx';
import { Complaints } from './screens/Complaints.tsx';
import { Confirm } from './screens/Confirm.tsx';
import { loadSaved, newReference, storeSaved, type Saved } from './letter.ts';
import { Start } from './screens/Start.tsx';
import { Story, appendText } from './screens/Story.tsx';
import { RefusalSheet } from './components/RefusalSheet.tsx';
import { HandsFreeBar } from './components/HandsFreeBar.tsx';
import { useHandsFree } from './useHandsFree.ts';

type ScreenId = 'start' | 'story' | 'questions' | 'review' | 'confirm' | 'complaints';
const ORDER: ScreenId[] = ['start', 'story', 'questions', 'review', 'confirm', 'complaints'];

type Edits = Partial<Record<Field, string>>;
interface Draft {
  story: string;
  answers: Answer[];
  edits?: Edits;
}
const DRAFT_KEY = 'speakfir:draft';
const AI_DOWN = 'AI mode is not available right now, so SpeakFIR is using basic mode. Your complaint is still being prepared.';
const loadDraft = (): Draft | null => {
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? 'null');
    return d?.story ? d : null;
  } catch {
    return null;
  }
};

export default function App() {
  const [lang, setLang] = useState<LangId>(() => (localStorage.getItem('speakfir:lang') as LangId) || guessLang());
  const [screen, setScreen] = useState<ScreenId>('start');
  const [dir, setDir] = useState<1 | -1>(1);
  const [provider, setProvider] = useState<string | null>(null);
  const [aiOn, setAiOn] = useState(true);
  const [urgent, setUrgent] = useState(false);
  const [saved, setSaved] = useState<Draft | null>(loadDraft);
  const [story, setStory] = useState('');
  const [answers, setAnswers] = useState<Answer[]>([]);
  // Changes made on the review screen, by tap or by voice. They win over what was read from the story.
  const [edits, setEdits] = useState<Edits>({});
  // The edits as they were before the last change on the review screen, for its Undo.
  const [editsBefore, setEditsBefore] = useState<Edits | null>(null);
  const [list, setList] = useState<Saved[]>(loadSaved);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(scrollY > 4);
    addEventListener('scroll', onScroll, { passive: true });
    return () => removeEventListener('scroll', onScroll);
  }, []);
  const [openRef, setOpenRef] = useState<string | null>(null);
  const [refused, setRefused] = useState(false);
  // The complaint whose sealing sequence should play (it was just made), and a key that swaps screens without an
  // exit animation, so the review sheet can turn straight into the letter.
  const [sealing, setSealing] = useState<string | null>(null);
  const [epoch, setEpoch] = useState(0);
  const reduce = useReducedMotion();
  const opened = list.find((s) => s.ref === openRef);
  const L = langById(lang);
  const w = words(lang);
  const u = ui(lang);
  const listener = useListener(L.listen);
  // Hands-free ("Auto"): on by default. It starts with the tap on the big microphone and runs until the final letter.
  const hf = useHandsFree(listener);
  const [auto, setAuto] = useState(() => localStorage.getItem('speakfir:auto') !== 'off');
  useEffect(() => localStorage.setItem('speakfir:auto', auto ? 'on' : 'off'), [auto]);
  useEffect(() => {
    if (screen === 'start' || screen === 'complaints') hf.setMode('off');
  }, [screen, hf.setMode]);
  // AI mode: the server's reading of the story. `final` once it has merged every answer.
  const [remote, setRemote] = useState<{ analysis: Analysis; final: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string>();
  const [aiDown, setAiDown] = useState(false);
  const online = useOnline();
  const useAI = !!provider && aiOn && !aiDown && online;

  const local = useMemo(() => analyze(story, answers), [story, answers]);
  const analysis = useMemo<Analysis>(() => {
    if (!remote || !useAI) return local;
    // Every AI reading is checked against the person's own words: what cannot be traced is flagged, never accepted.
    if (remote.final) return crossCheck(remote.analysis, local, story, answers);
    // Until the final AI pass, show each answer as given.
    const answered = new Set(answers.map((a) => a.field));
    const complaint = { ...remote.analysis.complaint, uncertain: remote.analysis.complaint.uncertain.filter((f) => !answered.has(f)) };
    for (const a of answers) if (!a.skipped && a.text.trim()) complaint[a.field] = a.text.trim();
    return crossCheck({ ...remote.analysis, complaint, questions: remote.analysis.questions.filter((q) => !answered.has(q.field)) }, local, story, answers);
  }, [remote, useAI, local, answers, story]);
  const complaint = useMemo(
    () => ({
      ...analysis.complaint,
      ...edits,
      uncertain: analysis.complaint.uncertain.filter((f) => !(f in edits)),
    }),
    [analysis, edits],
  );
  const question = analysis.questions[0];
  // A change made on the review screen is the person's own word, so it no longer needs checking.
  const trace = useMemo(
    () =>
      analysis.trace && {
        ...analysis.trace,
        ...Object.fromEntries(
          Object.entries(edits).map(([f, v]): [string, Trace] => [f, { confidence: v?.trim() ? 'found' : 'missing', source: 'edit', spans: [] }]),
        ),
      },
    [analysis, edits],
  );

  // Danger words ("right now", "following me", "bachao", "abhi") bring the 112 band forward at once,
  // while the person is still speaking or typing. "I'm safe" tucks it away until new danger words appear.
  const [safeAt, setSafeAt] = useState(0);
  const danger = useMemo(
    () => emergencyCount([story, listener.interim, ...answers.map((a) => a.text)].join('\n')) + (remote?.analysis.emergency ? 1 : 0),
    [story, listener.interim, answers, remote],
  );
  useEffect(() => {
    if (danger > safeAt) setUrgent(true);
  }, [danger, safeAt]);

  /** Asks the server to read the story (AI mode). On any failure the app carries on in basic mode. */
  const askAI = async (final: boolean, given: Answer[]) => {
    setBusy(true);
    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ story, lang, answers: given, final }),
        signal: AbortSignal.timeout(60_000),
      });
      const data = (await res.json()) as Analysis & { notice?: string };
      if (!res.ok || data.mode !== 'ai') throw new Error(data.notice ?? AI_DOWN);
      const done = final || !data.questions.length;
      setRemote({ analysis: data, final: done });
      return done;
    } catch (e) {
      setAiDown(true);
      setRemote(null);
      setNotice(e instanceof Error && e.message.startsWith('AI mode') ? e.message : AI_DOWN);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const continueStory = async () => {
    if (!useAI) return go(local.questions.length ? 'questions' : 'review');
    const done = await askAI(false, answers);
    go(done ? 'review' : 'questions');
  };

  const answer = (text: string, skipped?: boolean) => {
    if (!question) return;
    const next = [...answers, { field: question.field, text, skipped, question: questionText(lang, question) }];
    setAnswers(next);
    if (useAI && remote && !remote.final && !remote.analysis.questions.some((q) => !next.some((a) => a.field === q.field))) {
      void askAI(true, next).then(() => go('review'));
    }
  };
  const progress = useMemo(() => {
    const p = measure(complaint, story, answers);
    return { ...p, flags: p.fields.map((f) => p.filled.has(f)), current: question ? p.fields.indexOf(question.field) : -1 };
  }, [complaint, story, answers, question]);

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((h) => setProvider(h.provider ?? null))
      .catch(() => setProvider(null));
  }, [online]);

  useEffect(() => localStorage.setItem('speakfir:lang', lang), [lang]);

  // Keep the unfinished complaint on this device, so a reload or a closed tab loses nothing.
  useEffect(() => {
    try {
      if (story.trim()) localStorage.setItem(DRAFT_KEY, JSON.stringify({ story, answers, edits }));
    } catch {
      // Storage full or blocked (private browsing): the draft lives only in this tab, but the app keeps working.
    }
  }, [story, answers, edits]);

  // The phone's back button moves back through the flow instead of leaving the app.
  useEffect(() => {
    history.replaceState({ screen: 'start' }, '');
    const onPop = (e: PopStateEvent) => {
      setDir(-1);
      setScreen((e.state?.screen as ScreenId) ?? 'start');
    };
    addEventListener('popstate', onPop);
    return () => removeEventListener('popstate', onPop);
  }, []);

  const go = (next: ScreenId) => {
    setDir(ORDER.indexOf(next) >= ORDER.indexOf(screen) ? 1 : -1);
    history.pushState({ screen: next }, '');
    setScreen(next);
  };

  useEffect(() => {
    if (screen === 'questions' && !question && !busy && !(useAI && remote && !remote.final)) go('review');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, question, busy]);

  const resume = saved
    ? () => {
        setStory(saved.story);
        setAnswers(saved.answers ?? []);
        setEdits(saved.edits ?? {});
        setSaved(null);
        go('story');
      }
    : undefined;
  const discard = () => {
    localStorage.removeItem(DRAFT_KEY);
    setSaved(null);
  };

  const keep = (next: Saved[]) => {
    setList(next);
    storeSaved(next);
  };

  /** Gives the complaint its reference number and saves it on this device. */
  const confirmComplaint = () => {
    const record: Saved = { ref: newReference(), createdAt: new Date().toISOString(), lang, complaint, story };
    const commit = () =>
      flushSync(() => {
        keep([record, ...list]);
        localStorage.removeItem(DRAFT_KEY);
        setOpenRef(record.ref);
        setSealing(record.ref);
        setEpoch((e) => e + 1);
        go('confirm');
      });
    // On desktop the paper is in view on both screens: the browser morphs the review sheet into the letter (the two
    // share a view-transition name). Elsewhere, or with reduced motion, the screens simply swap.
    if (!reduce && innerWidth >= 1024 && document.startViewTransition) document.startViewTransition(commit);
    else commit();
  };

  const startNew = () => {
    setStory('');
    setAnswers([]);
    setEdits({});
    setRemote(null);
    setNotice(undefined);
    setAiDown(false);
    setUrgent(false);
    setSafeAt(0);
    hf.setMode('off');
    go('start');
  };

  return (
    <MotionConfig reducedMotion="user">
      <a href="#main" className="sr-only z-50 bg-chalk px-4 py-3 text-neel focus:not-sr-only focus:fixed focus:top-2 focus:left-2">
        Skip to main content
      </a>
      {/* The 112 band and the header stay pinned as one. Once the page scrolls, the header turns to glass, so what
          passes under it stays softly visible. The glass fades in by opacity; its blur is never animated. */}
      {/* Pinned only when there is room: at 200 % zoom or on a phone held sideways it scrolls away with the page. */}
      <div className="relative z-40 print:hidden [@media(min-height:560px)]:sticky [@media(min-height:560px)]:top-0">
      <EmergencyBand text={w.emergency} langTag={L.tag} rtl={L.rtl} urgent={urgent}
        onSafe={() => {
          setUrgent(false);
          setSafeAt(danger);
        }}
      />
      <div className="relative">
      <span
        aria-hidden="true"
        className={`glass-strong absolute inset-0 shadow-[inset_0_-1px_0_rgb(243_244_251/0.1),0_14px_28px_-18px_rgb(13_16_58/0.9)] transition-opacity duration-300 motion-reduce:transition-none ${scrolled ? 'opacity-100' : 'opacity-0'}`}
      />
      <header className="relative mx-auto flex h-16 max-w-6xl items-center gap-2 px-5 sm:gap-3">
        {screen !== 'start' && (
          <button
            type="button"
            onClick={() => history.back()}
            aria-label={u.back}
            className="-ml-3 grid size-12 shrink-0 place-items-center rounded-full hover:bg-neel-raised"
          >
            <Icon name="back" />
          </button>
        )}
        <span translate="no" className="display mr-auto inline-flex shrink-0 items-center gap-2 text-xl tracking-tight sm:text-2xl">
          <KolamMark />
          SpeakFIR
        </span>
        {/* The mode is a quiet note, so the wordmark leads. */}
        <span lang={L.tag} className={`glass-pill hidden rounded-full px-2.5 py-0.5 text-sm whitespace-nowrap min-[420px]:inline ${online ? 'text-muted' : 'text-haldi'}`}>
          {online ? (useAI ? u.aiMode : u.basicMode) : u.offline}
        </span>
        {/* A quiet way to the landing page, only where leaving loses nothing: the start and the saved list. */}
        {(screen === 'start' || screen === 'complaints') && (
          <a
            href="/about"
            lang={L.tag}
            aria-label={about(lang).aboutLink}
            className="inline-grid size-10 shrink-0 place-items-center rounded-full text-sm whitespace-nowrap text-muted underline-offset-4 hover:text-chalk hover:underline sm:inline sm:size-auto sm:px-1"
          >
            <Icon name="info" size={22} className="sm:hidden" />
            <span className="max-sm:hidden" aria-hidden="true">{about(lang).aboutLink}</span>
          </a>
        )}
        {screen !== 'complaints' && (
          <button
            type="button"
            onClick={() => go('complaints')}
            lang={L.tag}
            className="glass-pill -mr-1 inline-flex h-9 shrink-0 items-center rounded-full px-3.5 text-sm whitespace-nowrap text-chalk before:absolute before:inset-x-0 before:-inset-y-1.5 hover:bg-neel-hover"
          >
            {u.myComplaints}
            {list.length > 0 && <span className="tabular ms-1">({list.length})</span>}
          </button>
        )}
      </header>
      {/* On a narrow phone the header has no room: being offline gets its own line under it. */}
      {!online && (
        <p lang={L.tag} className="relative pb-2 text-center text-sm text-haldi min-[420px]:hidden">
          {u.offline}
        </p>
      )}
      </div>
      {hf.mode !== 'off' && screen !== 'start' && screen !== 'complaints' && (
        <HandsFreeBar hf={hf} listener={listener} lang={lang} hint={screen === 'questions' ? u.hfCommands : undefined} />
      )}
      </div>
      {/* The surface lives on <main>, not on each screen, so moving between indigo and paper cross-fades its colour after the outgoing screen has gone,
          instead of fading the paper through an empty indigo frame. */}
      <main
        id="main"
        tabIndex={-1}
        className={`min-h-[calc(100dvh-7rem)] overflow-x-clip transition-colors delay-[280ms] duration-300 ease-out-expo focus:outline-none motion-reduce:transition-none print:bg-white ${screen === 'review' ? 'bg-desk' : 'bg-transparent'} ${screen === 'confirm' ? 'transition-none' : ''}`}
      >
        <AnimatePresence key={epoch} mode="wait" initial={epoch > 0}>
          {screen === 'start' && (
            <Screen key="start" dir={dir}>
              <Start
                lang={lang}
                onLang={setLang}
                onSpeak={() => {
                  // Hands-free: the story screen starts listening itself and moves on when the person pauses.
                  if (auto) hf.setMode('on');
                  else void listener.start((t) => setStory((prev) => appendText(prev, t)));
                  go('story');
                }}
                auto={auto}
                onAuto={setAuto}
                onType={() => go('story')}
                canListen={canListen}
                provider={provider}
                aiOn={aiOn}
                onAi={setAiOn}
                onDevice={listener.onDevice}
                resume={resume}
                discard={discard}
                onRefused={() => setRefused(true)}
              />
            </Screen>
          )}
          {screen === 'story' && (
            <Screen key="story" dir={dir}>
              <Story
                lang={lang}
                story={story}
                onStory={setStory}
                listener={listener}
                onContinue={() => void continueStory()}
                busy={busy}
                hf={hf}
              />
            </Screen>
          )}
          {screen === 'questions' && (question || busy) && (
            <Screen key="questions" dir={dir}>
              <Questions
                lang={lang}
                question={busy ? undefined : question}
                complaint={complaint}
                progress={progress}
                listener={listener}
                busy={busy}
                notice={notice}
                onAnswer={answer}
                hf={hf}
                onBack={() => (answers.length ? setAnswers((a) => a.slice(0, -1)) : history.back())}
              />
            </Screen>
          )}
          {screen === 'review' && (
            <Screen key="review" dir={dir} className="paper-screen">
              <Review
                lang={lang}
                complaint={complaint}
                story={story}
                answers={answers}
                mode={useAI && remote ? 'ai' : 'basic'}
                notice={notice}
                trace={trace}
                unverifiedOffences={analysis.unverifiedOffences}
                listener={listener}
                onEdit={(changes) => {
                  setEditsBefore(edits);
                  setEdits((e) => ({ ...e, ...changes }));
                }}
                onUndo={() => {
                  if (editsBefore) setEdits(editsBefore);
                  setEditsBefore(null);
                }}
                onConfirm={confirmComplaint}
                hf={hf}
              />
            </Screen>
          )}
          {screen === 'confirm' && opened && (
            <Screen key={`confirm-${opened.ref}`} dir={dir} focus={false} still={sealing === opened.ref}>
              <Confirm
                saved={opened}
                ceremony={sealing === opened.ref}
                onCeremonyEnd={() => setSealing(null)}
                listener={listener}
                hf={hf}
                useAI={!!provider && aiOn && online}
                onUpdate={(patch) =>
                  setList((prev) => {
                    const next = prev.map((s) => (s.ref === opened.ref ? { ...s, ...patch } : s));
                    storeSaved(next);
                    return next;
                  })
                }
                onNew={startNew}
              />
            </Screen>
          )}
          {screen === 'complaints' && (
            <Screen key="complaints" dir={dir}>
              <Complaints
                list={list}
                onOpen={(ref) => {
                  setOpenRef(ref);
                  go('confirm');
                }}
                onDelete={(ref) => keep(list.filter((s) => s.ref !== ref))}
                onNew={startNew}
              />
            </Screen>
          )}
        </AnimatePresence>
      </main>
      {screen === 'start' && (
        <RefusalSheet open={refused} onClose={() => setRefused(false)} lang={lang} listener={listener} useAI={useAI} />
      )}
    </MotionConfig>
  );
}
