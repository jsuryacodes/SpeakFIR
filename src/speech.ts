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
// Chrome on Android repeats earlier words in continuous mode, so there we listen phrase by phrase and restart.
const phraseByPhrase = typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent);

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
    r.lang = locales[localeAt.current] ?? locales[0];
    r.interimResults = true;
    r.continuous = !phraseByPhrase;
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
          const text = res[0].transcript.trim();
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
        if (localeAt.current < locales.length - 1) localeAt.current++;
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
  }, [locales, onDevice, arm, halt]);

  const start = useCallback(
    async (onText: (text: string) => void, options: ListenOptions = {}) => {
      if (!Ctor) return options.onEnd?.(false);
      if (wanted.current) halt(null);
      stopSpeaking();
      sink.current = onText;
      opts.current = options;
      wanted.current = true;
      heard.current = false;
      localeAt.current = 0;
      setError(null);
      setListening(true);
      try {
        // Opening the meter also asks for microphone permission.
        meter.current = await openMeter();
      } catch (e) {
        const name = (e as DOMException)?.name;
        if (name === 'NotAllowedError' || name === 'SecurityError') return halt('denied');
        if (name === 'NotFoundError') return halt('no-mic');
        meter.current = null;
      }
      if (!wanted.current) {
        meter.current?.close();
        meter.current = null;
        return;
      }
      run();
      arm();
    },
    [run, arm, halt],
  );

  const stop = useCallback(() => halt(null), [halt]);
  useEffect(() => () => halt(null), [halt]);

  const levels = useCallback(() => meter.current?.bands() ?? null, []);

  const clearError = useCallback(() => setError(null), []);

  return { listening, interim, error, onDevice, start, stop, levels, clearError };
}

export type Listener = ReturnType<typeof useListener>;

/* ---------- Speaking aloud ---------- */

let voices: SpeechSynthesisVoice[] = [];
if (typeof speechSynthesis !== 'undefined') {
  const load = () => (voices = speechSynthesis.getVoices());
  load();
  speechSynthesis.addEventListener?.('voiceschanged', load);
}

/** The best installed voice for a language: Indian region first, then on-device. */
export function findVoice(prefix: string) {
  const norm = (lang: string) => lang.toLowerCase().replace('_', '-');
  const list = voices.filter((v) => norm(v.lang).split('-')[0] === prefix);
  return (
    list.find((v) => norm(v.lang).endsWith('-in') && v.localService) ??
    list.find((v) => norm(v.lang).endsWith('-in')) ??
    list[0]
  );
}

/**
 * Speaks `text` with a voice for `prefix`. Returns false when no such voice exists on this device.
 * `onWord` gets how far through the text the voice is (0 to 1), on voices that report word boundaries.
 */
export function speak(text: string, prefix: string, onEnd?: () => void, onWord?: (fraction: number) => void) {
  if (typeof speechSynthesis === 'undefined') return false;
  const voice = findVoice(prefix);
  if (!voice) return false;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.voice = voice;
  u.lang = voice.lang;
  u.rate = 0.95;
  let ended = false;
  const end = () => {
    if (ended) return;
    ended = true;
    clearTimeout(guard);
    onEnd?.();
  };
  u.onend = end;
  u.onerror = end;
  if (onWord) u.onboundary = (e) => e.name === 'word' && onWord((e.charIndex + (e.charLength || 1)) / text.length);
  // Some phones never fire `end`; do not leave the person waiting.
  const guard = setTimeout(end, 2500 + text.length * 110);
  speechSynthesis.speak(u);
  return true;
}

export const stopSpeaking = () => typeof speechSynthesis !== 'undefined' && speechSynthesis.cancel();
