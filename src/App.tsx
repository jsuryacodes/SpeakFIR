import { AnimatePresence, MotionConfig, useReducedMotion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { analyze, crossCheck, emergencyCount, progress as measure, type Answer } from '../shared/extract.ts';
import type { Analysis, Fallback, Trace } from '../shared/schema.ts';
import type { CyberExtra } from '../shared/cyber.ts';
import { EmergencyBand } from './components/EmergencyBand.tsx';
import { Icon, KolamMark } from './components/Icons.tsx';
import { Screen } from './components/Screen.tsx';
import { TITLE, guessLang, langById, safe, ui, words, type LangId } from './i18n.ts';
import { canListen, setVoiceLevel, useListener, useOnline } from './speech.ts';
import { Questions, questionText } from './screens/Questions.tsx';
import { Review } from './screens/Review.tsx';
import { Complaints } from './screens/Complaints.tsx';
import { Confirm } from './screens/Confirm.tsx';
import { loadSaved, saveComplaint, storeSaved, type Saved, isKept } from './letter.ts';
import { FLOW_SCREENS, alertStep, newFlowId, parseDraft, readEntry, readLang, resolveEntry, type Draft, type Edits, type Entry, type Remote, type ScreenId } from './flow.ts';
import { store } from './store.ts';
import { DRAFT_KEY, EXIT_TAP_IGNORES, clearDrafts, draftArea, quickExit, readDraft, tripleCounter, voiceLevel } from './discreet.ts';
import { suggestsDiscreet } from '../shared/safe.ts';
import { Start } from './screens/Start.tsx';
import { Story, appendText } from './screens/Story.tsx';
import { RefusalSheet } from './components/RefusalSheet.tsx';
import { HandsFreeBar } from './components/HandsFreeBar.tsx';
import { useHandsFree } from './useHandsFree.ts';
import { UnderTheHood, type AiRun } from './components/UnderTheHood.tsx';
import { robust } from './i18n-robust.ts';

const ORDER: ScreenId[] = ['start', 'story', 'questions', 'review', 'confirm', 'complaints'];

const AI_DOWN = 'AI mode is not available right now, so SpeakFIR is using basic mode. Your complaint is still being prepared.';
const NOT_STORED = 'This browser would not let SpeakFIR save the complaint on this device, so it is not in My complaints. Download the PDF to keep a copy.';
const loadDraft = () => parseDraft(readDraft());

export default function App() {
  const [lang, setLang] = useState<LangId>(() => readLang(store.get('speakfir:lang')) ?? guessLang());
  // A reload lands where the person was: the unfinished complaint comes back when this history entry belongs to it.
  const [boot] = useState(() => {
    const draft = loadDraft();
    const list = loadSaved();
    const entry = resolveEntry(readEntry(history.state) ?? { screen: 'start' }, {
      flow: draft?.flow ?? '',
      hasStory: !!draft,
      hasRef: (ref) => list.some((s) => s.ref === ref),
    });
    const restore = !!draft && FLOW_SCREENS.includes(entry.screen);
    return { entry, draft: restore ? draft : null, offer: restore ? null : draft, list };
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
  useEffect(() => void store.set('speakfir:ai', aiOn ? 'on' : 'off'), [aiOn]);
  // Discreet mode: a quiet voice, a tab named "Notes", a quick exit, and nothing written to this device.
  const [discreet, setDiscreet] = useState(() => store.get('speakfir:discreet') === 'on');
  const [whisper, setWhisper] = useState(() => (store.get('speakfir:whisper') === 'off' ? 'off' : 'quiet'));
  // "Not now" to the offer of discreet mode, for this complaint.
  const [declined, setDeclined] = useState(false);
  useEffect(() => {
    store.set('speakfir:discreet', discreet ? 'on' : 'off');
    store.set('speakfir:whisper', whisper);
    setVoiceLevel(voiceLevel(discreet, whisper));
    document.title = discreet ? TITLE.discreet : TITLE.app;
  }, [discreet, whisper]);
  // Quick exit: Esc three times, or three quick taps on an empty part of the screen.
  useEffect(() => {
    if (!discreet) return;
    const esc = tripleCounter(1500);
    const taps = tripleCounter(700);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && esc(e.timeStamp) && quickExit();
    const onTap = (e: PointerEvent) => !(e.target as Element | null)?.closest?.(EXIT_TAP_IGNORES) && taps(e.timeStamp) && quickExit();
    addEventListener('keydown', onKey, true);
    addEventListener('pointerdown', onTap, true);
    return () => {
      removeEventListener('keydown', onKey, true);
      removeEventListener('pointerdown', onTap, true);
    };
  }, [discreet]);
  const [urgent, setUrgent] = useState(false);
  const [saved, setSaved] = useState<Draft | null>(boot.offer);
  const [story, setStory] = useState(boot.draft?.story ?? '');
  const [answers, setAnswers] = useState<Answer[]>(boot.draft?.answers ?? []);
  // Changes made on the review screen, by tap or by voice. They win over what was read from the story.
  const [edits, setEdits] = useState<Edits>(boot.draft?.edits ?? {});
  // The edits as they were before the last change on the review screen, for its Undo.
  const [editsBefore, setEditsBefore] = useState<Edits | null>(null);
  // Details added to the cyber complaint on the review screen (transaction ID, bank, UPI ID). They are saved with the complaint.
  const [cyberExtra, setCyberExtra] = useState<CyberExtra>({});
  const said = useMemo(() => answers.filter((a) => !a.skipped && a.text.trim()).map((a) => a.text), [answers]);
  const [list, setList] = useState<Saved[]>(boot.list);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(scrollY > 4);
    addEventListener('scroll', onScroll, { passive: true });
    return () => removeEventListener('scroll', onScroll);
  }, []);
  const [openRef, setOpenRef] = useState<string | null>(boot.entry.ref ?? null);
  const [refused, setRefused] = useState(false);
  // The complaint whose sealing sequence should play (it was just made), and a key that swaps screens without an
  // exit animation, so the review sheet can turn straight into the letter.
  const [sealing, setSealing] = useState<string | null>(null);
  const [epoch, setEpoch] = useState(0);
  const reduce = useReducedMotion();
  const opened = list.find((s) => s.ref === openRef);
  // A complaint made in discreet mode is open on screen but is not one of "My complaints".
  const kept = useMemo(() => list.filter(isKept), [list]);
  const L = langById(lang);
  const w = words(lang);
  const u = ui(lang);
  const listener = useListener(L.listen);
  // Hands-free ("Auto"): on by default. It starts with the tap on the big microphone and runs until the final letter.
  const hf = useHandsFree(listener);
  const [auto, setAuto] = useState(() => store.get('speakfir:auto') !== 'off');
  useEffect(() => void store.set('speakfir:auto', auto ? 'on' : 'off'), [auto]);
  useEffect(() => {
    if (screen === 'start' || screen === 'complaints') hf.setMode('off');
  }, [screen, hf.setMode]);
  // AI mode: the server's reading of the story. `final` once it has merged every answer.
  const [remote, setRemote] = useState<Remote | null>(boot.draft?.remote ?? null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string>();
  const [aiDown, setAiDown] = useState(false);
  const online = useOnline();
  const useAI = !!provider && aiOn && !aiDown && online;
  // "Under the hood" (the </> button, or ?debug=1): how the story is read, step by step. Off by default.
  const [hood, setHood] = useState(() => new URLSearchParams(location.search).get('debug') === '1');
  const [aiRun, setAiRun] = useState<AiRun | null>(null);
  const aiSkip: Fallback | null = !online ? 'offline' : !provider ? 'no-key' : !aiOn ? 'off' : null;
  // How long the microphone has listened, in total, for the hood's Voice step.
  const voiceSince = useRef(0);
  const [voiceMs, setVoiceMs] = useState(0);
  useEffect(() => {
    if (listener.listening) voiceSince.current = performance.now();
    else if (voiceSince.current) {
      const add = performance.now() - voiceSince.current;
      setVoiceMs((m) => m + add);
      voiceSince.current = 0;
    }
  }, [listener.listening]);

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

  // The story sounds private (harassment, stalking, cruelty, the husband or in-laws, home): offer discreet mode once.
  const offerDiscreet =
    !discreet && !declined && FLOW_SCREENS.includes(screen) && suggestsDiscreet([story, listener.interim, ...answers.map((a) => a.text)].join('\n'), complaint.offences);

  /** Asks the server to read the story (AI mode). On any failure the app carries on in basic mode. */
  const askAI = async (final: boolean, given: Answer[], text = story) => {
    setBusy(true);
    const t0 = performance.now();
    let reason: Fallback | undefined;
    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        // Speech can run past the server's 20,000-character limit; the AI reads the first part, the reader reads all.
        body: JSON.stringify({ story: text.slice(0, 20_000), lang, answers: given, final }),
        signal: AbortSignal.timeout(60_000),
      });
      const data = (await res.json()) as Analysis & { notice?: string };
      reason = data.fallback;
      if (!res.ok || data.mode !== 'ai') throw new Error(data.notice ?? AI_DOWN);
      const done = final || !data.questions.length;
      setRemote({ analysis: data, final: done });
      setAiRun({ status: 'used', ms: performance.now() - t0 });
      return done;
    } catch (e) {
      setAiRun({ status: 'fallback', reason: reason ?? (e instanceof Error && e.name === 'TimeoutError' ? 'timeout' : 'error'), ms: performance.now() - t0 });
      setRemote(null);
      // Not a failure of AI mode: the story is not about an incident. Say so kindly, and keep AI mode for the next try.
      if (reason === 'off-topic') {
        setNotice(robust[lang].offTopic);
        return false;
      }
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
  }, [online]);

  useEffect(() => void store.set('speakfir:lang', lang), [lang]);

  // Keep the unfinished complaint on this device, so a reload or a closed tab loses nothing.
  // A full or blocked storage only means the draft lives in this tab; the app keeps working.
  useEffect(() => {
    if (!story.trim()) return;
    const draft: Draft = { story, answers, edits, flow: flow.current, ...(remote ? { remote } : {}), ...(savedAs.current ? { savedAs: savedAs.current } : {}) };
    // Discreet mode keeps it only for as long as this tab is open.
    draftArea(!discreet).remove(DRAFT_KEY);
    draftArea(discreet).set(DRAFT_KEY, JSON.stringify(draft));
    // The story on screen is now the unfinished complaint; an older one on offer would bring back replaced text.
    setSaved(null);
  }, [story, answers, edits, remote, discreet]);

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
    clearDrafts();
    setSaved(null);
  };

  // A complaint the browser would not keep (storage full or blocked): the person must know it is not saved.
  const [unsavedRef, setUnsavedRef] = useState<string | null>(null);
  const keep = (next: Saved[]) => {
    setList(next);
    return storeSaved(next);
  };

  /** Gives the complaint its reference number and saves it on this device. Confirming it again updates it. */
  const confirmComplaint = () => {
    if (!story.trim()) return;
    const { list: next, ref } = saveComplaint(list, { lang, complaint, story, answers: said, cyber: cyberExtra, ...(discreet ? { discreet: true } : {}) }, savedAs.current);
    const commit = () =>
      flushSync(() => {
        savedAs.current = ref;
        if (!keep(next)) setUnsavedRef(ref);
        clearDrafts();
        setSealing(ref);
        setEpoch((e) => e + 1);
        go('confirm', { ref });
      });
    // On desktop the paper is in view on both screens: the browser morphs the review sheet into the letter (the two
    // share a view-transition name). Elsewhere, or with reduced motion, the screens simply swap.
    if (!reduce && innerWidth >= 1024 && document.startViewTransition) document.startViewTransition(commit);
    else commit();
  };

  const closeHood = useCallback(() => setHood(false), []);

  const startNew = () => {
    setStory('');
    setAnswers([]);
    setEdits({});
    setCyberExtra({});
    setRemote(null);
    setNotice(undefined);
    setAiDown(false);
    setUrgent(false);
    setSafeAt(0);
    setTyping(0);
    setDeclined(false);
    setAiRun(null);
    setVoiceMs(0);
    flow.current = newFlowId();
    savedAs.current = null;
    hf.setMode('off');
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
        className="sr-only z-50 bg-chalk px-4 py-3 text-neel focus:not-sr-only focus:fixed focus:top-2 focus:left-2">
        Skip to main content
      </a>
      {/* The 112 band and the header stay pinned as one. Once the page scrolls, the header turns to glass, so what
          passes under it stays softly visible. The glass fades in by opacity; its blur is never animated. */}
      {/* Pinned only when there is room: at 200 % zoom or on a phone held sideways it scrolls away with the page. */}
      <div className={`relative z-40 print:hidden ${discreet ? 'sticky top-0' : '[@media(min-height:560px)]:sticky [@media(min-height:560px)]:top-0'}`}>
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
          {discreet ? TITLE.discreet : 'SpeakFIR'}
        </span>
        {/* The mode is a quiet note, so the wordmark leads. */}
        <span lang={L.tag} className={`glass-pill hidden rounded-full px-2.5 py-0.5 text-sm whitespace-nowrap ${discreet ? 'sm:inline' : 'min-[420px]:inline'} ${online ? 'text-muted' : 'text-haldi'}`}>
          {online ? (useAI ? u.aiMode : u.basicMode) : u.offline}
        </span>
        {/* A quiet way to the landing page, only where leaving loses nothing: the start and the saved list. */}
        {(screen === 'start' || screen === 'complaints') && (
          <a
            href="/about"
            lang={L.tag}
            aria-label={u.aboutLink}
            className="inline-grid size-10 shrink-0 place-items-center rounded-full text-sm whitespace-nowrap text-muted underline-offset-4 hover:text-chalk hover:underline sm:inline sm:size-auto sm:px-1"
          >
            <Icon name="info" size={22} className="sm:hidden" />
            <span className="max-sm:hidden" aria-hidden="true">{u.aboutLink}</span>
          </a>
        )}
        <button
          type="button"
          onClick={() => setHood((h) => !h)}
          aria-pressed={hood}
          aria-label="Under the hood"
          title="Under the hood"
          className={`grid size-10 shrink-0 place-items-center rounded-full font-mono text-sm hover:bg-neel-raised ${hood ? 'text-haldi' : 'text-muted'}`}
        >
          {'</>'}
        </button>
        {screen !== 'complaints' && (
          <button
            type="button"
            onClick={() => go('complaints')}
            lang={L.tag}
            className="glass-pill -mr-1 inline-flex h-9 shrink-0 items-center rounded-full px-3.5 text-sm whitespace-nowrap text-chalk before:absolute before:inset-x-0 before:-inset-y-1.5 hover:bg-neel-hover"
          >
            {u.myComplaints}
            {kept.length > 0 && <span className="tabular ms-1">({kept.length})</span>}
          </button>
        )}
        {/* Discreet mode: the way out is always on screen. */}
        {discreet && (
          <button
            type="button"
            onClick={() => quickExit()}
            lang={L.tag}
            title={u.exitHint}
            className="-mr-1 inline-flex h-9 shrink-0 items-center gap-1 rounded-full bg-chalk px-3.5 text-sm font-semibold whitespace-nowrap text-neel hover:bg-white"
          >
            <Icon name="close" size={16} />
            {u.exit}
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
      {offerDiscreet && (
        <div data-hf-keep className="mx-auto max-w-6xl px-5 pb-3">
          <div role="status" className="glass flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[1.375rem] px-4 py-2.5 sm:px-5">
            <Icon name="lock" size={20} className="shrink-0 text-haldi" />
            <p lang={L.tag} dir={L.rtl ? 'rtl' : undefined} className="mr-auto min-w-[12rem] flex-1 text-base">
              {u.discreetSuggest}
            </p>
            <button type="button" onClick={() => setDiscreet(true)} lang={L.tag} className="min-h-11 rounded-full bg-chalk px-4 font-semibold text-neel hover:bg-white">
              {u.turnOn}
            </button>
            <button type="button" onClick={() => setDeclined(true)} lang={L.tag} className="min-h-11 rounded-full px-3 text-muted underline underline-offset-4 hover:text-chalk">
              {u.notNow}
            </button>
          </div>
        </div>
      )}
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
                discreet={discreet}
                onDiscreet={setDiscreet}
                whisper={whisper}
                onWhisper={setWhisper}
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
                onTyping={setTyping}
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
                onTyping={setTyping}
                hf={hf}
                cyberExtra={cyberExtra}
                onCyberExtra={setCyberExtra}
              />
            </Screen>
          )}
          {screen === 'confirm' && opened && (
            <Screen key={`confirm-${opened.ref}`} dir={dir} focus={false} still={sealing === opened.ref}>
              <Confirm
                saved={opened}
                notice={!isKept(opened) ? safe.discreetNotSaved : unsavedRef === opened.ref ? NOT_STORED : undefined}
                ceremony={sealing === opened.ref}
                onCeremonyEnd={() => setSealing(null)}
                listener={listener}
                hf={hf}
                useAI={!!provider && aiOn && online}
                onUpdate={(patch) => {
                  // Details added to the cyber complaint here go back with the person if they return to the review.
                  if (patch.cyber && opened.ref === savedAs.current) setCyberExtra(patch.cyber);
                  setList((prev) => {
                    const next = prev.map((s) => (s.ref === opened.ref ? { ...s, ...patch } : s));
                    // "Save for later" must not claim a save the browser refused.
                    if (!storeSaved(next) && patch.later) queueMicrotask(() => setUnsavedRef(opened.ref));
                    return next;
                  });
                }}
                onNew={startNew}
              />
            </Screen>
          )}
          {screen === 'complaints' && (
            <Screen key="complaints" dir={dir}>
              <Complaints
                list={kept}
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
      {hood && (
        <UnderTheHood
          story={story}
          answers={answers}
          analysis={analysis}
          remote={remote}
          useAI={useAI}
          aiRun={aiRun}
          aiSkip={aiSkip}
          busy={busy}
          listening={listener.listening}
          voiceMs={voiceMs}
          opened={screen === 'confirm' ? opened : undefined}
          onClose={closeHood}
        />
      )}
      {screen === 'start' && (
        <RefusalSheet open={refused} onClose={() => setRefused(false)} lang={lang} listener={listener} useAI={useAI} />
      )}
    </MotionConfig>
  );
}
