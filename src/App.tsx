import { AnimatePresence, MotionConfig } from 'motion/react';
import { useEffect, useState } from 'react';
import { EmergencyBand } from './components/EmergencyBand.tsx';
import { Icon } from './components/Icons.tsx';
import { Screen } from './components/Screen.tsx';
import { guessLang, langById, words, type LangId } from './i18n.ts';
import { canListen, useListener } from './speech.ts';
import { Start } from './screens/Start.tsx';
import { Story, appendText } from './screens/Story.tsx';

type ScreenId = 'start' | 'story';
const ORDER: ScreenId[] = ['start', 'story'];

export default function App() {
  const [lang, setLang] = useState<LangId>(() => (localStorage.getItem('speakfir:lang') as LangId) || guessLang());
  const [screen, setScreen] = useState<ScreenId>('start');
  const [dir, setDir] = useState<1 | -1>(1);
  const [provider, setProvider] = useState<string | null>(null);
  const [aiOn, setAiOn] = useState(true);
  const [urgent, setUrgent] = useState(false);
  const [story, setStory] = useState('');
  const L = langById(lang);
  const w = words(lang);
  const listener = useListener(L.listen);

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((h) => setProvider(h.provider ?? null))
      .catch(() => setProvider(null));
  }, []);

  useEffect(() => localStorage.setItem('speakfir:lang', lang), [lang]);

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

  return (
    <MotionConfig reducedMotion="user">
      <a href="#main" className="sr-only z-50 bg-chalk px-4 py-3 text-neel focus:not-sr-only focus:fixed focus:top-2 focus:left-2">
        Skip to main content
      </a>
      <EmergencyBand text={w.emergency} langTag={L.tag} urgent={urgent} onSafe={() => setUrgent(false)} />
      <header className="mx-auto flex h-16 max-w-5xl items-center gap-3 px-5">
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
        <span className="rounded-full bg-neel-raised px-3 py-1 text-sm text-chalk">
          {provider && aiOn ? 'AI mode' : 'Basic mode'}
        </span>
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
                onAi={setAiOn}
              />
            </Screen>
          )}
          {screen === 'story' && (
            <Screen key="story" dir={dir}>
              <Story lang={lang} story={story} onStory={setStory} listener={listener} onContinue={() => {}} busy={false} />
            </Screen>
          )}
        </AnimatePresence>
      </main>
    </MotionConfig>
  );
}
