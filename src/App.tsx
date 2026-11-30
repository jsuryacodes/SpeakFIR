import { AnimatePresence, MotionConfig } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { analyze, emergencyCount, progress as measure, type Answer } from '../shared/extract.ts';
import type { Analysis } from '../shared/schema.ts';
import { EmergencyBand } from './components/EmergencyBand.tsx';
import { Icon } from './components/Icons.tsx';
import { Screen } from './components/Screen.tsx';
import { guessLang, langById, words, type LangId } from './i18n.ts';
import { canListen, useListener } from './speech.ts';
import { Questions, questionText } from './screens/Questions.tsx';
import { Review } from './screens/Review.tsx';
import { Complaints } from './screens/Complaints.tsx';
import { Confirm } from './screens/Confirm.tsx';
import { loadSaved, saveComplaint, storeSaved, type Saved } from './letter.ts';
import { FLOW_SCREENS, alertStep, newFlowId, parseDraft, readEntry, readLang, resolveEntry, type Draft, type Edits, type Entry, type Remote, type ScreenId } from './flow.ts';
import { store } from './store.ts';
import { Start } from './screens/Start.tsx';
import { Story, appendText } from './screens/Story.tsx';

const ORDER: ScreenId[] = ['start', 'story', 'questions', 'review', 'confirm', 'complaints'];

const DRAFT_KEY = 'speakfir:draft';
const AI_DOWN = 'AI mode is not available right now, so SpeakFIR is using basic mode. Your complaint is still being prepared.';
const NOT_STORED = 'This browser would not let SpeakFIR save the complaint on this device, so it is not in My complaints. Download the PDF to keep a copy.';
const loadDraft = () => parseDraft(store.get(DRAFT_KEY));

export default function App() {
  const [lang, setLang] = useState<LangId>(() => readLang(store.get('speakfir:lang')) ?? guessLang());
  const [list, setList] = useState<Saved[]>(loadSaved);
  // A reload lands where the person was: the unfinished complaint comes back when this history entry belongs to it.
  const [boot] = useState(() => {
    const draft = loadDraft();
    const entry = resolveEntry(readEntry(history.state) ?? { screen: 'start' }, {
      flow: draft?.flow ?? '',
      hasStory: !!draft,
      hasRef: (ref) => list.some((s) => s.ref === ref),
    });
    const restore = !!draft && FLOW_SCREENS.includes(entry.screen);
    return { entry, draft: restore ? draft : null, offer: restore ? null : draft };
  });
  // Which complaint the story, questions and review entries in history belong to (see Entry in flow.ts).
  const flow = useRef(boot.draft?.flow || newFlowId());
  // Set once this complaint is saved: confirming it again updates it instead of saving a second copy.
  const savedAs = useRef<string | null>(boot.draft?.savedAs ?? null);
  const [screen, setScreen] = useState<ScreenId>(boot.entry.screen);
  const [dir, setDir] = useState<1 | -1>(1);
  const [provider, setProvider] = useState<string | null>(null);
  // Turning AI mode off keeps the story on this device; that choice must survive a reload.
  const [aiOn, setAiOn] = useState(() => store.get('speakfir:ai') !== 'off');
  const [urgent, setUrgent] = useState(false);
  const [saved, setSaved] = useState<Draft | null>(boot.offer);
  const [story, setStory] = useState(boot.draft?.story ?? '');
  const [answers, setAnswers] = useState<Answer[]>(boot.draft?.answers ?? []);
  // Changes made on the review screen, by tap or by voice. They win over what was read from the story.
  const [edits, setEdits] = useState<Edits>(boot.draft?.edits ?? {});
  const [openRef, setOpenRef] = useState<string | null>(boot.entry.ref ?? null);
  const opened = list.find((s) => s.ref === openRef);
  const L = langById(lang);
  const w = words(lang);
  const listener = useListener(L.listen);
  const [remote, setRemote] = useState<Remote | null>(boot.draft?.remote ?? null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string>();
  const [aiDown, setAiDown] = useState(false);
  const useAI = !!provider && aiOn && !aiDown;

  const local = useMemo(() => analyze(story, answers), [story, answers]);
  const analysis = useMemo<Analysis>(() => {
    if (!remote || !useAI) return local;
    if (remote.final) return remote.analysis;
    // Until the final AI pass, show each answer as given.
    const answered = new Set(answers.map((a) => a.field));
    const complaint = { ...remote.analysis.complaint, uncertain: remote.analysis.complaint.uncertain.filter((f) => !answered.has(f)) };
    for (const a of answers) if (!a.skipped && a.text.trim()) complaint[a.field] = a.text.trim();
    return { ...remote.analysis, complaint, questions: remote.analysis.questions.filter((q) => !answered.has(q.field)) };
  }, [remote, useAI, local, answers]);
  const complaint = useMemo(
    () => ({
      ...analysis.complaint,
      ...edits,
      uncertain: analysis.complaint.uncertain.filter((f) => !(f in edits)),
    }),
    [analysis, edits],
  );
  const question = analysis.questions[0];

  // Danger words ("right now", "following me", "bachao", "abhi") bring the 112 band forward at once,
  // while the person is still speaking or typing. "I'm safe" tucks it away until new danger words appear.
  const [safeAt, setSafeAt] = useState(0);
  // Danger phrases in an answer or an edit still being typed (the story box writes `story` directly).
  const [typing, setTyping] = useState(0);
  const danger = useMemo(
    () => emergencyCount([story, listener.interim, ...answers.map((a) => a.text)].join('\n')) + typing + (remote?.analysis.emergency ? 1 : 0),
    [story, listener.interim, answers, typing, remote],
  );
  useEffect(() => {
    const next = alertStep(danger, safeAt);
    if (next.raise) setUrgent(true);
    if (next.safeAt !== safeAt) setSafeAt(next.safeAt);
  }, [danger, safeAt]);

  /** Asks the server to read the story (AI mode). On any failure the app carries on in basic mode. */
  const askAI = async (final: boolean, given: Answer[], text = story) => {
    setBusy(true);
    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ story: text, lang, answers: given, final }),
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
    if (busy) return; // a second tap while the AI reads would send the story twice
    if (!useAI) return go(local.questions.length ? 'questions' : 'review');
    const done = await askAI(false, answers);
    // Only move on if the person is still waiting here, not if they went back meanwhile.
    if (now.current.screen === 'story') go(done ? 'review' : 'questions');
  };

  const answer = (text: string, skipped?: boolean) => {
    if (!question) return;
    const next = [...answers, { field: question.field, text, skipped, question: questionText(lang, question) }];
    setAnswers(next);
    setTyping(0); // the typed words are now in `answers`; counting both would raise the card again
    if (useAI && remote && !remote.final && !remote.analysis.questions.some((q) => !next.some((a) => a.field === q.field))) {
      void askAI(true, next).then(() => {
        if (now.current.screen === 'questions') go('review', { replace: true });
      });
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
  }, []);

  useEffect(() => void store.set('speakfir:lang', lang), [lang]);

  // Keep the unfinished complaint on this device, so a reload or a closed tab loses nothing.
  useEffect(() => {
    if (!story.trim()) return;
    const draft: Draft = { story, answers, edits, flow: flow.current, ...(remote ? { remote } : {}), ...(savedAs.current ? { savedAs: savedAs.current } : {}) };
    store.set(DRAFT_KEY, JSON.stringify(draft));
    // The story on screen is now the unfinished complaint; an older one on offer would bring back replaced text.
    setSaved(null);
  }, [story, answers, edits, remote]);

  /** Brings an unfinished complaint back into memory. */
  const restore = (d: Draft) => {
    flow.current = d.flow || newFlowId();
    savedAs.current = d.savedAs ?? null;
    setStory(d.story);
    setAnswers(d.answers);
    setEdits(d.edits);
    setRemote(d.remote ?? null);
    setSaved(null);
  };

  // Back and Forward (browser, phone, or the header button) move through the flow instead of leaving the app.
  const now = useRef({ screen, story, list, saved });
  now.current = { screen, story, list, saved };
  useEffect(() => {
    history.replaceState({ ...boot.entry, flow: flow.current }, '');
    const onPop = (e: PopStateEvent) => {
      const entry = readEntry(e.state);
      if (!entry) return; // not one of ours, for example the entry a #main link adds
      const { screen: from, story: text, list: kept, saved: offer } = now.current;
      // Back into the unfinished complaint that the start screen offers: continue it.
      const back = !!offer && entry.flow === offer.flow && FLOW_SCREENS.includes(entry.screen) && entry.flow !== flow.current;
      if (back) restore(offer);
      const next = resolveEntry(entry, { flow: flow.current, hasStory: back || !!text.trim(), hasRef: (ref) => kept.some((s) => s.ref === ref) });
      if (next !== entry) history.replaceState({ ...next, flow: flow.current }, '');
      setDir(ORDER.indexOf(next.screen) >= ORDER.indexOf(from) ? 1 : -1);
      if (next.ref) setOpenRef(next.ref);
      setScreen(next.screen);
    };
    addEventListener('popstate', onPop);
    return () => removeEventListener('popstate', onPop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Moves to a screen. Automatic moves `replace` the entry, so Back never lands on a step that moves on again. */
  const go = (next: ScreenId, opts: { replace?: boolean; ref?: string } = {}) => {
    const entry: Entry = { screen: next, flow: flow.current, ...(opts.ref ? { ref: opts.ref } : {}) };
    setDir(ORDER.indexOf(next) >= ORDER.indexOf(now.current.screen) ? 1 : -1);
    if (opts.replace) history.replaceState(entry, '');
    else history.pushState(entry, '');
    if (opts.ref) setOpenRef(opts.ref);
    setScreen(next);
  };

  useEffect(() => {
    if (screen === 'questions' && !question && !busy && !(useAI && remote && !remote.final)) go('review', { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, question, busy]);

  const resume = saved
    ? () => {
        restore(saved);
        go('story');
        // Pick up where the person left off: the next question, or the review once nothing is left to ask.
        if (!saved.answers.length && !Object.keys(saved.edits).length) return;
        if (useAI && !saved.remote) {
          void askAI(false, saved.answers, saved.story).then((done) => {
            if (now.current.screen === 'story') go(done ? 'review' : 'questions');
          });
        } else go('questions');
      }
    : undefined;
  const discard = () => {
    store.remove(DRAFT_KEY);
    setSaved(null);
  };

  // A complaint the browser would not keep (storage full or blocked): the person must know it is not saved.
  const [unsavedRef, setUnsavedRef] = useState<string | null>(null);
  const keep = (next: Saved[]) => {
    setList(next);
    return storeSaved(next);
  };

  /** Gives the complaint its reference number and saves it on this device. */
  const confirmComplaint = () => {
    if (!story.trim()) return;
    const { list: next, ref } = saveComplaint(list, { lang, complaint, story }, savedAs.current);
    savedAs.current = ref;
    if (!keep(next)) setUnsavedRef(ref);
    store.remove(DRAFT_KEY);
    go('confirm', { ref });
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
    setTyping(0);
    flow.current = newFlowId();
    savedAs.current = null;
    // An unfinished complaint (left via My complaints, for example) stays on offer on the start screen.
    setSaved(loadDraft());
    go('start');
  };

  return (
    <MotionConfig reducedMotion="user">
      <a
        href="#main"
        onClick={(e) => {
          // Move focus without a #main history entry, which Back would otherwise have to step through.
          e.preventDefault();
          document.getElementById('main')?.focus();
        }}
        className="sr-only z-50 bg-chalk px-4 py-3 text-neel focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to main content
      </a>
      <EmergencyBand text={w.emergency} langTag={L.tag} urgent={urgent}
        onSafe={() => {
          setUrgent(false);
          setSafeAt(danger);
        }}
      />
      <header className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-5 print:hidden">
        {screen !== 'start' && (
          <button
            type="button"
            onClick={() => history.back()}
            aria-label="Back"
            className="-ml-2 grid size-12 place-items-center rounded-full hover:bg-neel-raised"
          >
            <Icon name="back" />
          </button>
        )}
        <span translate="no" className="display mr-auto text-2xl tracking-tight">
          SpeakFIR
        </span>
        <span className="rounded-full bg-neel-raised px-3 py-1 text-sm whitespace-nowrap text-chalk">
          {useAI ? 'AI mode' : 'Basic mode'}
        </span>
        {screen !== 'complaints' && (
          <button
            type="button"
            onClick={() => go('complaints')}
            aria-label={`My complaints (${list.length})`}
            className="-mr-2 inline-flex min-h-12 min-w-12 items-center justify-center gap-1.5 rounded-full px-3 hover:bg-neel-raised"
          >
            <Icon name="list" />
            {list.length > 0 && <span className="tabular text-base">{list.length}</span>}
          </button>
        )}
      </header>
      <main id="main" tabIndex={-1} className="overflow-x-clip focus:outline-none">
        <AnimatePresence mode="wait" initial={false}>
          {screen === 'start' && (
            <Screen key="start" dir={dir}>
              <Start
                lang={lang}
                onLang={setLang}
                onSpeak={() => {
                  void listener.start((t) => setStory((prev) => appendText(prev, t)));
                  go('story');
                }}
                onType={() => go('story')}
                canListen={canListen}
                provider={provider}
                aiOn={aiOn}
                onAi={(on) => {
                  setAiOn(on);
                  store.set('speakfir:ai', on ? 'on' : 'off');
                }}
                onDevice={listener.onDevice}
                resume={resume}
                discard={discard}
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
                onTyping={setTyping}
              />
            </Screen>
          )}
          {screen === 'review' && (
            <Screen key="review" dir={dir} className="paper-screen min-h-[calc(100dvh-7rem)] bg-desk">
              <Review
                lang={lang}
                complaint={complaint}
                story={story}
                answers={answers}
                mode={useAI && remote ? 'ai' : 'basic'}
                notice={notice}
                listener={listener}
                onEdit={(changes) => setEdits((e) => ({ ...e, ...changes }))}
                onConfirm={confirmComplaint}
                onTyping={setTyping}
              />
            </Screen>
          )}
          {screen === 'confirm' && opened && (
            <Screen key={`confirm-${opened.ref}`} dir={dir}>
              <Confirm
                saved={opened}
                notice={opened.ref === unsavedRef ? NOT_STORED : undefined}
                useAI={!!provider && aiOn}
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
                onOpen={(ref) => go('confirm', { ref })}
                onDelete={(ref) => keep(list.filter((s) => s.ref !== ref))}
                onNew={startNew}
              />
            </Screen>
          )}
        </AnimatePresence>
      </main>
    </MotionConfig>
  );
}
