import { useEffect, useRef, useState } from 'react';
import { GrowField } from '../components/GrowField.tsx';
import { MicButton } from '../components/MicButton.tsx';
import { VoiceStatus } from '../components/VoiceStatus.tsx';
import { langById, words, type LangId } from '../i18n.ts';
import { canListen, type Listener } from '../speech.ts';

export const appendText = (base: string, add: string) => (base.trim() ? `${base.replace(/\s+$/, '')} ${add}` : add);
const wordCount = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

export function Story({
  lang,
  story,
  onStory,
  listener,
  onContinue,
  busy,
}: {
  lang: LangId;
  story: string;
  onStory: (next: string | ((prev: string) => string)) => void;
  listener: Listener;
  onContinue: () => void;
  busy: boolean;
}) {
  const L = langById(lang);
  const w = words(lang);
  const field = useRef<HTMLTextAreaElement>(null);
  const [nudge, setNudge] = useState(false);

  useEffect(() => () => listener.stop(), [listener.stop]);
  useEffect(() => {
    if (listener.error && listener.error !== 'no-speech') field.current?.focus();
  }, [listener.error]);

  const toggle = () =>
    listener.listening ? listener.stop() : listener.start((t) => onStory((prev) => appendText(prev, t)));

  const submit = () => {
    listener.stop();
    if (wordCount(story) < 8 && !nudge) {
      setNudge(true);
      return;
    }
    onContinue();
  };

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6 px-5 pt-4 pb-10">
      <h1 tabIndex={-1} lang={L.tag} dir={L.rtl ? 'rtl' : undefined} className="display question focus:outline-none">
        {w.storyPrompt}
      </h1>

      {canListen && (
        <div className="flex flex-col items-center gap-2">
          <MicButton
            size={210}
            listening={listener.listening}
            onPress={toggle}
            label={listener.listening ? w.listening : w.tapToSpeak}
            langTag={L.tag}
            levels={listener.levels}
          />
          <VoiceStatus listener={listener} lang={L} />
        </div>
      )}

      <div className="flex flex-col gap-2">
        <label htmlFor="story" className="display text-lg">
          Your story
        </label>
        <p id="story-hint" className="text-base text-muted">
          {canListen ? 'Or dictate with Wispr Flow, or type.' : 'Type here, or dictate with Wispr Flow. Voice typing isn’t available in this browser.'}
        </p>
        <GrowField
          ref={field}
          id="story"
          name="story"
          lang={L.tag}
          dir={L.rtl ? 'rtl' : 'auto'}
          autoComplete="off"
          aria-describedby="story-hint"
          value={story}
          onChange={(e) => {
            onStory(e.target.value);
            if (nudge && wordCount(e.target.value) >= 8) setNudge(false);
          }}
          placeholder="Start anywhere. For example: yesterday around 9 pm, near the bus stop…"
          className="min-h-[9lh] w-full rounded-[var(--radius-field)] bg-neel-raised px-4 py-3 text-lg text-chalk placeholder:text-muted/80 focus-visible:outline-3 focus-visible:outline-haldi"
        />
        {listener.interim && (
          <p aria-hidden="true" lang={L.tag} className="px-1 text-lg text-muted italic">
            {listener.interim}
          </p>
        )}
      </div>

      {nudge && (
        <div aria-live="polite" className="rounded-[var(--radius-field)] bg-neel-raised p-4">
          <p lang={L.tag} dir={L.rtl ? 'rtl' : undefined}>
            {w.tooShort}
          </p>
          <div className="mt-3 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => field.current?.focus()}
              className="min-h-12 rounded-full bg-chalk px-5 font-semibold text-neel hover:bg-white"
            >
              Add more
            </button>
            <button type="button" onClick={onContinue} disabled={busy} className="min-h-12 rounded-full px-4 underline underline-offset-4 hover:text-white disabled:cursor-not-allowed disabled:text-muted">
              Continue anyway
            </button>
          </div>
        </div>
      )}

      <div className="sticky bottom-0 -mx-5 bg-neel px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <button
          type="button"
          onClick={submit}
          disabled={!story.trim() || busy}
          className="min-h-14 w-full rounded-full bg-chalk px-6 text-lg font-semibold text-neel transition-colors hover:bg-white disabled:cursor-not-allowed disabled:bg-neel-raised disabled:text-muted"
        >
          {busy ? 'Reading your story…' : 'Continue'}
        </button>
      </div>
    </div>
  );
}
