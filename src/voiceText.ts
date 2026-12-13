import { ui, words, type Lang } from './i18n.ts';
import type { ListenError } from './speech.ts';

/** What to say about the microphone: every way it can fail has a kind way forward. `local`: in the person's language. */
export const KEYBOARD_TIP =
  'Voice typing is having trouble here. Tap the box below and use the microphone key on your phone’s keyboard instead.';

/** `failures`: failures in a row; from two on, `tip` points to the box and the keyboard's own microphone. */
export function voiceText(error: ListenError | null, listening: boolean, lang: Lang, failures = 0) {
  const w = words(lang.id);
  let text = '';
  let local = false;
  switch (error) {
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
      text = ui(lang.id).offlineVoice;
      local = true;
      break;
    case 'language':
      text = `Voice typing isn’t available for ${lang.english} in this browser. You can type below, or choose another language.`;
      break;
    case 'other':
      text = 'Voice typing stopped unexpectedly. Please try again, or type below.';
      break;
    default:
      if (listening) {
        text = w.listening;
        local = true;
      }
  }
  return { text, local, tip: error && failures >= 2 ? KEYBOARD_TIP : '' };
}

