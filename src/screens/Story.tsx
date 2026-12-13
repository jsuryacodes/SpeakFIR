import { useEffect, useRef, useState } from 'react';
import { GrowField } from '../components/GrowField.tsx';
import { MicButton } from '../components/MicButton.tsx';
import { VoiceStatus } from '../components/VoiceStatus.tsx';
import { langById, ui, words, type LangId } from '../i18n.ts';
import { onSilence, parseCommand, storySummary } from '../../shared/handsfree.ts';
import { canListen, type Listener } from '../speech.ts';
import { voiceOf, type HandsFree } from '../useHandsFree.ts';
import { fill } from '../i18n.ts';
import { analyze } from '../../shared/extract.ts';
import { MAX_STORY, robust } from '../i18n-robust.ts';

export const appendText = (base: string, add: string) => (base.trim() ? `${base.replace(/\s+$/, '')} ${add}` : add);
const micSize = () => (innerWidth >= 1024 ? 380 : 210);
const wordCount = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

export function Story({
  lang,
  story,
  onStory,
  listener,
  onContinue,
  busy,
  hf,
}: {
  hf: HandsFree;
  lang: LangId;
  story: string;
  onStory: (next: string | ((prev: string) => string)) => void;
  listener: Listener;
  onContinue: () => void;
  busy: boolean;
}) {
  const L = langById(lang);
  const w = words(lang);
  const u = ui(lang);
  const t = { lang: L.tag, dir: L.rtl ? ('rtl' as const) : undefined };
  const field = useRef<HTMLTextAreaElement>(null);
  // Why the story needs another look before moving on: too short, or not about an incident at all.
  const [nudge, setNudge] = useState<'short' | 'offTopic' | false>(false);
  const storyNow = useRef(story);
  storyNow.current = story;
  // The loop below outlives renders: it calls the latest onContinue, which reads the story as it is now.
  const continueNow = useRef(onContinue);
  continueNow.current = onContinue;

  // Hands-free: listen until a pause of about 2.5 s, read back a one-line summary, then move on by itself.
  // Silence: ask once more, then pause and leave the buttons to it.
  useEffect(() => {
    if (!hf.active) return;
    let alive = true;
    const live = () => alive && hf.isOn();
    const voice = voiceOf(lang);
    void (async () => {
      let all = storyNow.current;
      for (let tries = 0; ; tries++) {
        let turn = '';
        await hf.listen((said) => {
          turn = appendText(turn, said);
          all = appendText(all, said);
          onStory((prev) => appendText(prev, said));
        }, 2500);
        if (!live()) return;
        if (parseCommand(turn) === 'stop') {
          onStory((prev) => (prev.endsWith(turn) ? prev.slice(0, -turn.length).trimEnd() : prev));
          return hf.pause();
        }
        if (all.trim()) break;
        if (onSilence(tries) === 'skip') return hf.pause();
        await hf.say(u.hfStoryAgain, voice);
        if (!live()) return;
      }
      await hf.say(fill(u.hfHeard, { s: storySummary(all) }), voice);
      if (live()) continueNow.current();
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hf.active]);

  useEffect(() => () => listener.stop(), [listener.stop]);
  useEffect(() => {
    if (listener.error && (listener.error !== 'no-speech' || listener.failures >= 2)) field.current?.focus();
  }, [listener.error, listener.failures]);

  const toggle = () =>
    listener.listening ? listener.stop() : listener.start((t) => onStory((prev) => appendText(prev, t)));

  const submit = () => {
    listener.stop();
    if (!nudge && analyze(story).offTopic) return setNudge('offTopic');
    if (!nudge && wordCount(story) < 8) return setNudge('short');
    onContinue();
  };

  return (
    // Desktop: the kolam microphone holds the left of the stage and the story box sits to its right.
    // Phones keep the single column: question, microphone, box.
    <div className="mx-auto flex max-w-2xl flex-col gap-6 px-5 pt-4 pb-10 lg:grid lg:max-w-6xl lg:grid-cols-[auto_minmax(0,1fr)] lg:gap-x-16 lg:gap-y-6 lg:pt-10 lg:[grid-template-areas:'mic_head''mic_form']">
      <h1 tabIndex={-1} lang={L.tag} dir={L.rtl ? 'rtl' : undefined} className="display question focus:outline-none lg:self-end lg:[grid-area:head]">
        {w.storyPrompt}
      </h1>

      {canListen && (
        <div className="flex flex-col items-center gap-2 lg:sticky lg:top-32 lg:self-start lg:[grid-area:mic]">
          <MicButton
            size={micSize()}
            listening={listener.listening}
            onPress={toggle}
            label={listener.listening ? w.listening : w.tapToSpeak}
            langTag={L.tag}
            levels={listener.levels}
          />
          <VoiceStatus listener={listener} lang={L} />
        </div>
      )}

      <div className="flex flex-col gap-6 lg:[grid-area:form]">
        <div className="flex flex-col gap-2">
          <label htmlFor="story" {...t} className="display text-lg">
            {u.yourStory}
          </label>
          <p id="story-hint" {...t} className="text-base text-muted">
            {canListen ? u.storyHint : u.storyHintNoMic}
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
            maxLength={MAX_STORY}
            onChange={(e) => {
              onStory(e.target.value.slice(0, MAX_STORY));
              if (nudge === 'short' && wordCount(e.target.value) >= 8) setNudge(false);
              if (nudge === 'offTopic') setNudge(false);
            }}
            placeholder={u.storyPh}
            className="min-h-[9lh] w-full rounded-[var(--radius-field)] bg-neel-raised px-4 py-3 text-lg text-chalk placeholder:text-muted/80 focus-visible:outline-3 focus-visible:outline-haldi"
          />
          {listener.interim && (
            <p aria-hidden="true" lang={L.tag} className="px-1 text-lg text-muted italic">
              {listener.interim}
            </p>
          )}
        </div>

        {story.length >= MAX_STORY && (
          <p aria-live="polite" lang={L.tag} dir={L.rtl ? 'rtl' : undefined} className="glass rounded-[var(--radius-field)] p-4">
            {robust[lang].tooLong}
          </p>
        )}

        {nudge && (
          <div aria-live="polite" className="glass rounded-[var(--radius-field)] p-4">
            <p lang={L.tag} dir={L.rtl ? 'rtl' : undefined}>
              {nudge === 'offTopic' ? robust[lang].offTopic : w.tooShort}
            </p>
            <div className="mt-3 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => field.current?.focus()}
                {...t}
                className="min-h-12 rounded-full bg-chalk px-5 font-semibold text-neel hover:bg-white"
              >
                {u.addMore}
              </button>
              <button type="button" onClick={onContinue} disabled={busy} {...t} className="min-h-12 rounded-full px-4 underline underline-offset-4 hover:text-white disabled:cursor-not-allowed disabled:text-muted">
                {u.continueAnyway}
              </button>
            </div>
          </div>
        )}

        <div className="bottom-bar glass-strong shadow-[inset_0_1px_0_rgb(243_244_251/0.16),0_-14px_32px_-16px_rgb(13_16_58/0.75)] sticky bottom-0 -mx-5 px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] lg:static lg:mx-0 lg:bg-transparent lg:p-0 lg:shadow-none lg:after:hidden">
          <button
            type="button"
            onClick={submit}
            disabled={!story.trim() || busy}
            {...t}
            className="sheen relative min-h-14 w-full rounded-full bg-chalk px-6 text-lg font-semibold text-neel transition-colors hover:bg-white disabled:cursor-not-allowed disabled:bg-transparent disabled:text-muted disabled:ring-1 disabled:ring-muted/40"
          >
            {busy ? u.reading : u.continue}
          </button>
        </div>
      </div>
    </div>
  );
}
