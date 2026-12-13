import type { Lang } from '../i18n.ts';
import { voiceText } from '../voiceText.ts';
import type { Listener } from '../speech.ts';
import { QuietKolam } from './ClosingKolam.tsx';

/** Says what the microphone is doing, and what to do when it cannot help. Announced to screen readers. */
export function VoiceStatus({ listener, lang }: { listener: Listener; lang: Lang }) {
  const { text, local, tip } = voiceText(listener.error, listener.listening, lang, listener.failures);
  // While listening, the mic button already says so on screen; only screen readers need the announcement.
  // When the microphone cannot help, a small still kolam sits beside the way forward, so the moment reads as calm.
  return (
    <div className={listener.error ? 'glass flex max-w-md items-center gap-4 rounded-[var(--radius-field)] p-4 text-left' : 'contents'}>
      {listener.error && listener.error !== 'no-speech' && <QuietKolam size={52} />}
      <p
        aria-live="polite"
        lang={local ? lang.tag : 'en'}
        dir={local && lang.rtl ? 'rtl' : undefined}
        className={listener.error ? 'text-base text-chalk' : 'sr-only'}
      >
        {text}
        {tip && (
          <span lang="en" dir="ltr" className="mt-2 block">
            {tip}
          </span>
        )}
      </p>
    </div>
  );
}
