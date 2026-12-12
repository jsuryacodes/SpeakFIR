import { LanguagePicker } from '../components/LanguagePicker.tsx';
import { MicButton } from '../components/MicButton.tsx';
import { Icon } from '../components/Icons.tsx';
import { useLayoutEffect, useRef } from 'react';
import { langById, words, type LangId } from '../i18n.ts';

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
}

const ENGLISH_PROMISE = 'Speak your complaint. We’ll write it properly.';
const heroSize = () => (innerWidth >= 1024 ? 340 : Math.min(300, Math.round(innerWidth * 0.72)));

export function Start({ lang, onLang, onSpeak, onType, canListen, provider, aiOn, onAi, onDevice, resume, discard }: StartProps) {
  const L = langById(lang);
  const w = words(lang);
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
    <div className="mx-auto grid max-w-5xl gap-x-16 gap-y-10 px-5 pt-8 pb-16 [overflow-anchor:none] lg:grid-cols-[1.15fr_1fr] lg:pt-14 lg:[grid-template-areas:'title_mic''picker_mic''notes_mic']">
      <div className="lg:[grid-area:title]">
        {/* A steady minimum height per breakpoint absorbs most of the difference between scripts; the scroll anchor
            below absorbs the rest, so the picker never moves under the finger. */}
        <div className="min-h-[8.5rem] lg:min-h-[22rem]">
          <h1 tabIndex={-1} lang={L.tag} dir={L.rtl ? 'rtl' : undefined} className="display hero focus:outline-none">
            {w.promise}
          </h1>
          {lang !== 'en' && <p className="mt-3 text-lg text-muted">{ENGLISH_PROMISE}</p>}
        </div>
        {resume && (
          <div className="mt-6 flex flex-wrap items-center gap-3 rounded-[var(--radius-field)] bg-neel-raised p-4">
            <p className="mr-auto">You have an unfinished complaint on this device.</p>
            <button type="button" onClick={resume} className="min-h-12 rounded-full bg-chalk px-5 font-semibold text-neel hover:bg-white">
              Continue it
            </button>
            <button type="button" onClick={discard} className="min-h-12 rounded-full px-4 text-muted underline underline-offset-4 hover:text-chalk">
              Start fresh
            </button>
          </div>
        )}
      </div>

      <div className="flex flex-col items-center gap-4 lg:[grid-area:mic] lg:self-center">
        {canListen ? (
          <MicButton size={heroSize()} listening={false} onPress={onSpeak} label={w.tapToSpeak} langTag={L.tag} drawIn />
        ) : (
          <p className="max-w-sm rounded-[var(--radius-field)] bg-neel-raised p-4 text-muted">
            Voice typing isn’t available in this browser. You can type your story, or dictate it with an app like Wispr Flow. For voice, open SpeakFIR in Chrome, Edge or Safari.
          </p>
        )}
        <button
          type="button"
          onClick={onType}
          className="inline-flex min-h-12 items-center gap-2 rounded-full px-5 text-chalk ring-1 ring-muted/50 hover:bg-neel-raised"
        >
          <Icon name="keyboard" size={20} />
          {canListen ? 'Type instead' : 'Type your story'}
        </button>
      </div>

      <div ref={picker} className="lg:[grid-area:picker]">
        <LanguagePicker value={lang} onChange={pick} />
      </div>

      <div className="flex flex-col gap-4 text-base text-muted lg:[grid-area:notes]">
        <p className="flex gap-3">
          <Icon name="lock" size={20} className="mt-0.5 shrink-0 text-chalk" />
          <span>
            {provider && aiOn
              ? `AI mode is on: your story is sent to ${provider === 'anthropic' ? 'Anthropic' : 'OpenAI'} to read it. Turn it off to keep your story on this device.`
              : 'Your story stays on this device unless you turn on AI mode.'}{' '}
            {onDevice ? 'Voice typing runs on this device too.' : 'Voice typing uses your browser’s speech service.'}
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
            <span>
              <span className="font-medium text-chalk">Use AI mode</span>
              <br />
              Sends your story to {provider === 'anthropic' ? 'Anthropic' : 'OpenAI'} to ask smarter questions and translate the complaint into your language. SpeakFIR does not keep a copy.
            </span>
          </label>
        ) : (
          <p className="flex items-start gap-3">
            <span className="mt-0.5 shrink-0 rounded-full bg-neel-raised px-2.5 py-0.5 text-sm text-chalk">Basic mode</span>
            <span>Add an AI key for smarter questions and translation.</span>
          </p>
        )}
        <p className="text-sm">
          SpeakFIR prepares your complaint. It does not file it and it is not legal advice. The police register the FIR.
        </p>
      </div>
    </div>
  );
}
