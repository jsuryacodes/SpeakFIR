import { LanguagePicker } from '../components/LanguagePicker.tsx';
import { MicButton } from '../components/MicButton.tsx';
import { Icon } from '../components/Icons.tsx';
import { useLayoutEffect, useRef } from 'react';
import { fill, langById, ui, words, type LangId } from '../i18n.ts';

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
// On desktop the kolam is the stage's anchor; on phones it stays the size it always was.
const heroSize = () => (innerWidth >= 1024 ? 420 : Math.min(300, Math.round(innerWidth * 0.72)));

export function Start({ lang, onLang, onSpeak, onType, canListen, provider, aiOn, onAi, onDevice, resume, discard }: StartProps) {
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
        <div className="min-h-[8.5rem] lg:min-h-[20rem]">
          <h1 tabIndex={-1} lang={L.tag} dir={L.rtl ? 'rtl' : undefined} className="display hero focus:outline-none">
            {w.promise}
          </h1>
          {lang !== 'en' && <p className="mt-3 text-lg text-muted">{ENGLISH_PROMISE}</p>}
        </div>
        {resume && (
          <div className="mt-6 flex flex-wrap items-center gap-3 rounded-[var(--radius-field)] bg-neel-raised p-4">
            <p {...t} className="mr-auto">
              {u.unfinished}
            </p>
            <button type="button" onClick={resume} {...t} className="min-h-12 rounded-full bg-chalk px-5 font-semibold text-neel hover:bg-white">
              {u.continueIt}
            </button>
            <button type="button" onClick={discard} {...t} className="min-h-12 rounded-full px-4 text-muted underline underline-offset-4 hover:text-chalk">
              {u.startFresh}
            </button>
          </div>
        )}
      </div>

      <div className="flex flex-col items-center gap-4 lg:[grid-area:mic] lg:self-center lg:justify-self-center">
        {canListen ? (
          <MicButton size={heroSize()} listening={false} onPress={onSpeak} label={w.tapToSpeak} langTag={L.tag} drawIn />
        ) : (
          <p {...t} className="max-w-sm rounded-[var(--radius-field)] bg-neel-raised p-4 text-muted">
            {u.noVoice}
          </p>
        )}
        <button
          type="button"
          onClick={onType}
          className="inline-flex min-h-12 items-center gap-2 rounded-full px-5 text-chalk ring-1 ring-muted/50 hover:bg-neel-raised"
        >
          <Icon name="keyboard" size={20} />
          <span {...t}>{canListen ? u.typeInstead : u.typeStory}</span>
        </button>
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
