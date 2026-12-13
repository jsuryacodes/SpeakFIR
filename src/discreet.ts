/* Discreet mode's logic that does not need a screen: where drafts live, and the quick exit. Tested in test/discreet.test.ts. */
import { store, tabStore } from './store.ts';

export const DRAFT_KEY = 'speakfir:draft';
const EXITED_KEY = 'speakfir:exited';
/** Where the quick exit goes: a page that says nothing about why the person was here. */
export const EXIT_URL = 'https://www.google.com/';

/** In discreet mode the unfinished complaint lives only as long as the tab does. */
export const draftArea = (discreet: boolean) => (discreet ? tabStore : store);
export const readDraft = () => tabStore.get(DRAFT_KEY) ?? store.get(DRAFT_KEY);
export const clearDrafts = () => {
  store.remove(DRAFT_KEY);
  tabStore.remove(DRAFT_KEY);
};

/** Speech volume: full normally; in discreet mode a quiet voice, or none (the words stay on screen). */
export const voiceLevel = (discreet: boolean, whisper: string | null) => (!discreet ? 1 : whisper === 'off' ? 0 : 0.2);

/** Counts presses: true on the third one inside `ms`. Used for Esc three times and for a triple tap. */
export function tripleCounter(ms: number) {
  let times: number[] = [];
  return (now: number) => {
    times = [...times.filter((t) => now - t < ms), now];
    if (times.length < 3) return false;
    times = [];
    return true;
  };
}

/** A tap on a control or in a text box is ordinary use (three quick clicks select a paragraph), not a quick exit. */
export const EXIT_TAP_IGNORES = 'a,button,input,textarea,select,label,summary,dialog,[contenteditable]';

/**
 * Leaves at once: the unfinished complaint is cleared and this page is replaced, so Back does not return to it.
 * Earlier steps of the app can still be in this tab's history; `bounceBack` sends those away too.
 */
export function quickExit(loc: Pick<Location, 'replace'> = location) {
  clearDrafts();
  tabStore.set(EXITED_KEY, '1');
  if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
  if (typeof document !== 'undefined') document.documentElement.style.display = 'none';
  loc.replace(EXIT_URL);
}

/**
 * After a quick exit, Back or Forward into this tab's older SpeakFIR entries leaves again. Opening SpeakFIR afresh
 * (a link, a bookmark, the address bar) works as usual. Returns true when it sent the person away.
 */
export function bounceBack(navType: string | undefined, loc: Pick<Location, 'replace'> = location) {
  if (tabStore.get(EXITED_KEY) !== '1') return false;
  if (navType !== 'back_forward') {
    tabStore.remove(EXITED_KEY);
    return false;
  }
  loc.replace(EXIT_URL);
  return true;
}
