import { useCallback, useEffect, useRef, useState } from 'react';
import { langById, type LangId } from './i18n.ts';
import { speak, stopSpeaking, type Listener } from './speech.ts';

/** The voice for hands-free lines: Hinglish is written in Latin letters, which an English (India) voice reads best. */
export const voiceOf = (lang: LangId) => (lang === 'hinglish' ? 'en' : langById(lang).voice);

export type HandsFreeMode = 'off' | 'on' | 'paused';

/**
 * Hands-free mode: SpeakFIR speaks, then listens, then acts, with no taps. Speaking and listening never overlap, so
 * the app never hears its own voice. Any tap or key press pauses it; a microphone error pauses it too, and the
 * screen's buttons and the error message take over.
 */
export function useHandsFree(listener: Listener) {
  const [mode, setModeState] = useState<HandsFreeMode>('off');
  const [speaking, setSpeaking] = useState(false);
  // The line being spoken, shown too, so it still reaches someone whose device has no voice for this language.
  const [caption, setCaption] = useState('');
  // Read by running loops between steps. Updated at once on pause, before React re-renders.
  const on = useRef(false);
  const setMode = useCallback((m: HandsFreeMode) => {
    on.current = m === 'on';
    setModeState(m);
  }, []);
  const { stop, clearError } = listener;
  const resume = useCallback(() => {
    clearError();
    setMode('on');
  }, [clearError, setMode]);

  const pause = useCallback(() => {
    if (!on.current) return;
    setMode('paused');
    stop();
    stopSpeaking();
    setSpeaking(false);
  }, [setMode, stop]);

  const active = mode === 'on';
  useEffect(() => {
    if (!active) return;
    const tap = (e: Event) => {
      if (!(e.target as Element | null)?.closest?.('[data-hf-keep]')) pause();
    };
    addEventListener('pointerdown', tap, true);
    addEventListener('keydown', tap, true);
    return () => {
      removeEventListener('pointerdown', tap, true);
      removeEventListener('keydown', tap, true);
    };
  }, [active, pause]);

  useEffect(() => {
    if (active && listener.error) pause();
  }, [active, listener.error, pause]);

  /** Speaks a line and resolves when it has finished, plus a short breath so the voice's tail is not heard. */
  const say = useCallback(
    (text: string, voice: string, onWord?: (fraction: number) => void) =>
      new Promise<void>((resolve) => {
        setCaption(text);
        setSpeaking(true);
        const done = () => {
          setSpeaking(false);
          setTimeout(resolve, 250);
        };
        if (!speak(text, voice, done, onWord)) {
          setSpeaking(false);
          resolve();
        }
      }),
    [],
  );

  /** Listens until a pause after speech (`pauseMs`) or 8 s of silence. Resolves with whether anything was heard. */
  const listen = useCallback(
    (onText: (text: string) => void, pauseMs: number) =>
      new Promise<boolean>((resolve) => {
        void listener.start(onText, { pause: pauseMs, silence: 8000, onEnd: resolve });
      }),
    [listener.start],
  );

  return { mode, setMode, active, speaking, caption, say, listen, pause, resume, isOn: () => on.current };
}

export type HandsFree = ReturnType<typeof useHandsFree>;
