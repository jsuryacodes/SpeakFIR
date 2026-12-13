import { useCallback, useEffect, useRef, useState } from 'react';

/* Minimal typings for the Web Speech API, which TypeScript's DOM library does not fully cover. */
interface RecognitionResult {
  isFinal: boolean;
  0: { transcript: string };
}
interface RecognitionEvent {
  resultIndex: number;
  results: ArrayLike<RecognitionResult>;
}
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  processLocally?: boolean;
  onresult: ((e: RecognitionEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(track?: MediaStreamTrack): void;
  stop(): void;
  abort(): void;
}
type RecognitionCtor = (new () => Recognition) & {
  available?: (o: { langs: string[]; processLocally: boolean }) => Promise<string>;
};

const Ctor: RecognitionCtor | undefined =
  typeof window === 'undefined'
    ? undefined
    : ((window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition);

export const canListen = !!Ctor;
// Chrome on Android cannot share the microphone between recognition and a level meter, so there is no meter there.
const android = typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent);

/** Locales to try in order: the language's own, then Indian English, then US English. */
export const withFallback = (locales: string[]) => [...new Set([...locales, 'en-IN', 'en-US'])];

/**
 * What a finished phrase adds. Chrome on Android, restarting phrase by phrase, often hands back the last phrase again
 * or the last phrase with more words on the end: the repeat is dropped, the extra words kept. Only within `window` ms.
 */
export function newWords(prev: { text: string; at: number } | null, text: string, now: number, window = 2500) {
  if (!prev || now - prev.at > window) return text;
  const a = prev.text.toLowerCase();
  const b = text.toLowerCase();
  if (a === b) return '';
  if (b.startsWith(a + ' ')) return text.slice(prev.text.length).trim();
  return text;
}

/** Whether the browser says it is connected. Without a connection only on-device voice typing and basic mode work. */
export function useOnline() {
  const [online, setOnline] = useState(() => typeof navigator === 'undefined' || navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(navigator.onLine);
    addEventListener('online', on);
    addEventListener('offline', on);
    return () => {
      removeEventListener('online', on);
      removeEventListener('offline', on);
    };
  }, []);
  return online;
}

export type ListenError = 'denied' | 'no-speech' | 'no-mic' | 'network' | 'language' | 'other';

/**
 * Hands-free timing. `pause`: stop this long after the last word (default 12 s). `silence`: stop this long when
 * nothing at all is said (default 6 s). `onEnd` is called once whenever listening stops, for any reason, with whether
 * anything was heard; with it, silence is not shown as an error, because the caller decides what silence means.
 */
export interface ListenOptions {
  pause?: number;
  silence?: number;
  onEnd?: (heard: boolean) => void;
}

interface Meter {
  track?: MediaStreamTrack;
  bands: () => Float32Array;
  close: () => void;
}

/** Microphone level split into eight voice bands, one per loop of the threshold line. */
async function openMeter(): Promise<Meter> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
  });
  const ctx = new AudioContext();
  void ctx.resume();
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 256;
  analyser.smoothingTimeConstant = 0.55;
  ctx.createMediaStreamSource(stream).connect(analyser);
  const freq = new Uint8Array(analyser.frequencyBinCount);
  const out = new Float32Array(8);
  // Speech sits roughly between 150 Hz and 4 kHz: bins 1 to 21 at 48 kHz.
  const edges = [1, 2, 3, 4, 6, 8, 11, 15, 21];
  return {
    track: stream.getAudioTracks()[0],
    bands() {
      analyser.getByteFrequencyData(freq);
      for (let j = 0; j < 8; j++) {
        let sum = 0;
        for (let k = edges[j]; k < edges[j + 1]; k++) sum += freq[k];
        const v = sum / (edges[j + 1] - edges[j]) / 255;
        out[j] = Math.min(1, Math.max(0, (v - 0.3) * 2.2));
      }
      return out;
    },
    close() {
      stream.getTracks().forEach((t) => t.stop());
      void ctx.close();
    },
  };
}

/**
 * Speech to text in the chosen language. Words arrive through `onText` as each phrase is finished;
 * `interim` holds the phrase still being spoken.
 */
export function useListener(locales: string[]) {
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const [error, setError] = useState<ListenError | null>(null);
  const [onDevice, setOnDevice] = useState(false);
  // Failures in a row; after two the screens offer the box and the keyboard's own microphone.
  const [failures, setFailures] = useState(0);
  const last = useRef<{ text: string; at: number } | null>(null);
  const rec = useRef<Recognition | null>(null);
  const meter = useRef<Meter | null>(null);
  const sink = useRef<(text: string) => void>(() => {});
  const wanted = useRef(false);
  const heard = useRef(false);
  const timer = useRef<number | undefined>(undefined);
  const restarts = useRef<number[]>([]);
  const localeAt = useRef(0);
  const opts = useRef<ListenOptions>({});
  // The phrase still being spoken, so stopping on a pause keeps it.
  const live = useRef('');
  const key = locales.join(',');
  const tries = withFallback(locales);

  useEffect(() => {
    let alive = true;
    setOnDevice(false);
    Ctor?.available?.({ langs: [locales[0]], processLocally: true })
      .then((s) => alive && setOnDevice(s === 'available'))
      .catch(() => {});
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const halt = useCallback((err: ListenError | null) => {
    const end = opts.current.onEnd;
    opts.current = {};
    live.current = '';
    wanted.current = false;
    clearTimeout(timer.current);
    rec.current?.abort();
    rec.current = null;
    meter.current?.close();
    meter.current = null;
    setListening(false);
    setInterim('');
    setError(end && err === 'no-speech' ? null : err);
    if (err) setFailures((n) => n + 1);
    else if (heard.current) setFailures(0);
    end?.(heard.current);
  }, []);

  // Stop when nothing is recognised for a while: 6 seconds before any words, 12 seconds after (or the caller's timing).
  const arm = useCallback(() => {
    clearTimeout(timer.current);
    const o = opts.current;
    timer.current = window.setTimeout(
      () => {
        if (live.current.trim()) sink.current(live.current.trim());
        halt(heard.current ? null : 'no-speech');
      },
      heard.current ? (o.pause ?? 12000) : (o.silence ?? 6000),
    );
  }, [halt]);

  const liveRef = (text: string) => (live.current = text);
  const run = useCallback(() => {
    const now = Date.now();
    restarts.current = restarts.current.filter((t) => now - t < 3000).concat(now);
    if (restarts.current.length > 6) return halt('other');

    const r = new Ctor!();
    r.lang = tries[localeAt.current] ?? tries[0];
    r.interimResults = true;
    // One phrase per session, restarted on end: continuous mode ends at once or repeats words on Android.
    r.continuous = false;
    r.maxAlternatives = 1;
    if (onDevice && localeAt.current === 0) r.processLocally = true;
    let done = 0;
    r.onresult = (e) => {
      let live = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (!res.isFinal) live += res[0].transcript;
        else if (i >= done) {
          done = i + 1;
          const said = res[0].transcript.trim();
          const now = Date.now();
          const text = newWords(last.current, said, now);
          if (said) last.current = { text: said, at: now };
          if (text) {
            heard.current = true;
            sink.current(text);
          }
        }
      }
      if (live.trim()) heard.current = true;
      liveRef(live);
      setInterim(live);
      arm();
    };
    r.onerror = (e) => {
      if (e.error === 'aborted') return;
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') return halt('denied');
      if (e.error === 'no-speech') return halt(heard.current ? null : 'no-speech');
      if (e.error === 'network') return halt('network');
      if (e.error === 'language-not-supported') {
        // onend follows and restarts with the next locale.
        if (localeAt.current < tries.length - 1) localeAt.current++;
        else halt('language');
        return;
      }
      if (e.error === 'audio-capture') {
        // Some phones cannot share the microphone between the level meter and recognition: drop the meter.
        if (meter.current) {
          meter.current.close();
          meter.current = null;
        } else halt('no-mic');
        return;
      }
      halt('other');
    };
    r.onend = () => {
      setInterim('');
      if (wanted.current && rec.current === r) run();
    };
    rec.current = r;
    try {
      r.start(meter.current?.track);
    } catch {
      halt('other');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, onDevice, arm, halt]);

  // Not async: Android Chrome only lets recognition start inside the tap itself, so nothing is awaited before run().
  const start = useCallback(
    (onText: (text: string) => void, options: ListenOptions = {}) => {
      if (!Ctor) return options.onEnd?.(false);
      if (wanted.current) halt(null);
      stopSpeaking();
      sink.current = onText;
      opts.current = options;
      wanted.current = true;
      heard.current = false;
      // Browser voice typing goes through an online speech service: offline, say so at once instead of failing later.
      if (!navigator.onLine && !onDevice) return halt('network');
      localeAt.current = 0;
      last.current = null;
      setError(null);
      setListening(true);
      // Recognition asks for the microphone itself; a refusal arrives as 'not-allowed'.
      run();
      arm();
      if (android) return;
      // The level meter is decoration: opened after recognition has started, and skipped if it fails.
      openMeter()
        .then((m) => {
          if (wanted.current && !meter.current) meter.current = m;
          else m.close();
        })
        .catch(() => {});
    },
    [run, arm, halt, onDevice],
  );

  const stop = useCallback(() => halt(null), [halt]);
  useEffect(() => () => halt(null), [halt]);

  const levels = useCallback(() => meter.current?.bands() ?? null, []);

  const clearError = useCallback(() => setError(null), []);

  return { listening, interim, error, failures, onDevice, start, stop, levels, clearError };
}

export type Listener = ReturnType<typeof useListener>;

/* ---------- Speaking aloud ---------- */

type VoiceLike = Pick<SpeechSynthesisVoice, 'name' | 'lang' | 'localService' | 'default' | 'voiceURI'>;
const norm = (lang: string) => lang.toLowerCase().replace('_', '-');
// macOS ships joke voices (Albert, Bubbles, Zarvox…) that must never read a complaint.
const NOVELTY = /\b(albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox)\b/i;

/** How natural a voice sounds: neural (Edge "Natural"/"Online", Apple Premium/Enhanced), then Google, then Indian, then any. */
function score(v: VoiceLike) {
  if (NOVELTY.test(v.name)) return 0;
  const tier = /natural|online|premium|enhanced/i.test(v.name) ? 4 : /google/i.test(v.name) ? 3 : norm(v.lang).endsWith('-in') ? 2 : 1;
  // Within a tier, an Indian voice wins (an en-IN neural voice beats en-US), then the system default.
  return tier * 4 + (norm(v.lang).endsWith('-in') ? 2 : 0) + (v.default ? 1 : 0);
}

/** Voices for a language prefix ("en", "hi"), most natural first. */
export function rankVoices<V extends VoiceLike>(all: V[], prefix: string): V[] {
  return all
    .filter((v) => norm(v.lang).split('-')[0] === prefix && score(v) > 0)
    .sort((a, b) => score(b) - score(a));
}

let voices: SpeechSynthesisVoice[] = [];
const best = new Map<string, SpeechSynthesisVoice | undefined>();
const listeners = new Set<() => void>();
if (typeof speechSynthesis !== 'undefined') {
  // Voices load asynchronously (Chrome fills the list after the first `voiceschanged`).
  const load = () => {
    voices = speechSynthesis.getVoices();
    best.clear();
    listeners.forEach((f) => f());
  };
  load();
  speechSynthesis.addEventListener?.('voiceschanged', load);
}

const pickKey = (prefix: string) => `speakfir:voice:${prefix}`;

/** The voice for a language: the one the person picked, else the most natural one installed. Cached. */
export function findVoice(prefix: string) {
  if (!best.has(prefix)) {
    const list = rankVoices(voices, prefix);
    const chosen = safeGet(pickKey(prefix));
    best.set(prefix, list.find((v) => v.voiceURI === chosen) ?? list[0]);
  }
  return best.get(prefix);
}

/** Remembers the person's voice for a language; null goes back to automatic. */
export function chooseVoice(prefix: string, voiceURI: string | null) {
  if (voiceURI) localStorage.setItem(pickKey(prefix), voiceURI);
  else localStorage.removeItem(pickKey(prefix));
  best.delete(prefix);
  listeners.forEach((f) => f());
}

/** The voices for a language, most natural first, and the one in use; updates when voices load or the choice changes. */
export function useVoices(prefix: string) {
  const [, bump] = useState(0);
  useEffect(() => {
    const f = () => bump((n) => n + 1);
    listeners.add(f);
    return () => void listeners.delete(f);
  }, []);
  return { list: rankVoices(voices, prefix), current: findVoice(prefix), picked: !!safeGet(pickKey(prefix)) };
}
function safeGet(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/**
 * Text as a voice should hear it: no web addresses, no [labels], no stray symbols; dashes become commas so the voice
 * pauses there (voices already pause at commas).
 */
export function speakable(text: string) {
  return text
    .replace(/\bhttps?:\/\/\S+|\bwww\.\S+/gi, '')
    .replace(/\[[^\]]*\]/g, '')
    .replace(/\s*[–—]\s*/g, ', ')
    .replace(/&/g, ' and ')
    .replace(/(\D)\/|\/(\D)/g, '$1 $2')
    .replace(/[*#_|~^<>{}()•·→=+\\"“”«»]/g, ' ')
    .replace(/\s+([,.;:!?।])/g, '$1')
    .replace(/([,;:])(?:\s*[,;:])+/g, '$1')
    .replace(/^[\s,;:]+/, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

// Chrome stops an utterance after about 15 seconds, so no piece is longer than this.
const MAX_PIECE = 180;

/** Splits text into sentences (long ones at commas), each short enough to be spoken whole. */
export function sentences(text: string) {
  const out: string[] = [];
  for (const s of text.split(/(?<=[.!?।؟])\s+/)) {
    if (s.length <= MAX_PIECE) {
      if (s.trim()) out.push(s.trim());
      continue;
    }
    let cur = '';
    for (const part of s.split(/(?<=[,;:])\s+|\s+/)) {
      if (cur && cur.length + part.length + 1 > MAX_PIECE) {
        out.push(cur);
        cur = part;
      } else cur = cur ? `${cur} ${part}` : part;
    }
    if (cur) out.push(cur);
  }
  return out;
}

// Each call to speak() gets a number; a newer call or stopSpeaking() silences the older one's queued sentences.
let run = 0;
let gapTimer: ReturnType<typeof setTimeout> | undefined;
// 1 is the normal voice. Discreet mode lowers it, or sets 0: nothing is spoken and the words stay on screen.
let level = 1;
export const setVoiceLevel = (v: number) => {
  level = v;
};

/**
 * Speaks `text` with a voice for `prefix`, sentence by sentence with a short breath between. Returns false when this
 * device has voices but none for the language. `onWord` gets how far through the text the voice is (0 to 1), on
 * voices that report word boundaries.
 */
export function speak(text: string, prefix: string, onEnd?: () => void, onWord?: (fraction: number) => void) {
  if (typeof speechSynthesis === 'undefined') return false;
  if (level === 0) {
    // Silent: wait about as long as the line takes to read, so hands-free still gives time before it listens.
    stopSpeaking();
    const me = ++run;
    gapTimer = setTimeout(() => me === run && onEnd?.(), Math.min(6000, 700 + text.length * 45));
    return true;
  }
  const voice = findVoice(prefix);
  // Voices not loaded yet: speak anyway and let the browser choose. Loaded but none for this language: say so.
  if (!voice && voices.length) return false;
  stopSpeaking();
  const me = ++run;
  const clean = speakable(text);
  const pieces = sentences(clean);
  let at = 0;
  let pos = 0;
  let ended = false;
  const finish = () => {
    if (ended) return;
    ended = true;
    onEnd?.();
  };
  const next = () => {
    if (me !== run) return finish();
    const piece = pieces[at++];
    if (piece === undefined) return finish();
    const offset = Math.max(0, clean.indexOf(piece, pos));
    pos = offset + piece.length;
    const u = new SpeechSynthesisUtterance(piece);
    if (voice) u.voice = voice;
    u.lang = voice?.lang ?? `${prefix}-IN`;
    u.rate = 0.95;
    u.pitch = 1;
    u.volume = level;
    let done = false;
    const after = () => {
      if (done) return;
      done = true;
      clearTimeout(guard);
      if (me !== run) return finish();
      gapTimer = setTimeout(next, at < pieces.length ? 220 : 0);
    };
    u.onend = after;
    u.onerror = after;
    if (onWord)
      u.onboundary = (e) =>
        e.name === 'word' && onWord(Math.min(1, (offset + e.charIndex + (e.charLength || 1)) / clean.length));
    // Some phones never fire `end`; do not leave the person waiting.
    const guard = setTimeout(after, 2500 + piece.length * 110);
    speechSynthesis.speak(u);
  };
  next();
  return true;
}

export const stopSpeaking = () => {
  run++;
  clearTimeout(gapTimer);
  if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
};
