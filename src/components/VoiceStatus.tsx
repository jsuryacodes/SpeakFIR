import type { Lang } from '../i18n.ts';
import { words } from '../i18n.ts';
import type { Listener } from '../speech.ts';

/** Says what the microphone is doing, and what to do when it cannot help. Announced to screen readers. */
export function VoiceStatus({ listener, lang }: { listener: Listener; lang: Lang }) {
  const w = words(lang.id);
  let text = '';
  let local = false;
  switch (listener.error) {
    case 'no-speech':
      text = w.cantHear;
      local = true;
      break;
    case 'denied':
      text =
        'The microphone is blocked. To allow it, tap the lock or settings icon next to the web address, choose Microphone, then Allow. You can type below in the meantime.';
      break;
    case 'no-mic':
      text = 'No microphone was found on this device. You can type below.';
      break;
    case 'network':
      text = 'Voice typing needs an internet connection right now. You can type below.';
      break;
    case 'language':
      text = `Voice typing isn’t available for ${lang.english} in this browser. You can type below, or choose another language.`;
      break;
    case 'other':
      text = 'Voice typing stopped unexpectedly. Please try again, or type below.';
      break;
    default:
      if (listener.listening) {
        text = w.listening;
        local = true;
      }
  }
  // While listening, the mic button already says so on screen; only screen readers need the announcement.
  return (
    <p
      aria-live="polite"
      lang={local ? lang.tag : 'en'}
      dir={local && lang.rtl ? 'rtl' : undefined}
      className={listener.error ? 'max-w-md text-center text-base text-chalk' : 'sr-only'}
    >
      {text}
    </p>
  );
}
