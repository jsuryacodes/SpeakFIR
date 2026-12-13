import { langById, ui, type LangId } from '../i18n.ts';
import type { Listener } from '../speech.ts';
import type { HandsFree } from '../useHandsFree.ts';
import { Icon } from './Icons.tsx';

/**
 * Hands-free mode's state, big enough to read from arm's length: Listening, Speaking or Thinking, with the line being
 * spoken (or the words being heard) underneath. Paused, it offers Resume; that button alone does not pause it again.
 */
export function HandsFreeBar({ hf, listener, lang, hint }: { hf: HandsFree; listener: Listener; lang: LangId; hint?: string }) {
  const L = langById(lang);
  const u = ui(lang);
  const t = { lang: L.tag, dir: L.rtl ? ('rtl' as const) : undefined };
  const paused = hf.mode === 'paused';
  const state = paused ? 'paused' : hf.speaking ? 'speaking' : listener.listening ? 'listening' : 'thinking';
  const label = { paused: u.hfPaused, speaking: u.hfSpeaking, listening: u.hfListening, thinking: u.hfThinking }[state];
  const sub = paused ? '' : hf.speaking ? hf.caption : listener.listening ? listener.interim || hint || hf.caption || u.hfTapToPause : u.hfTapToPause;
  return (
    <div className="mx-auto max-w-6xl px-5 pb-3 print:hidden">
      <div className="glass flex min-h-16 flex-wrap items-center gap-x-4 gap-y-2 rounded-[1.375rem] px-4 py-2.5 sm:px-5">
        <span aria-hidden="true" className="relative grid size-11 shrink-0 place-items-center">
          {state === 'listening' && <span className="absolute inset-0 rounded-full bg-haldi/35 motion-safe:animate-ping" />}
          <span
            className={`relative grid size-11 place-items-center rounded-full ${state === 'listening' ? 'bg-haldi text-neel' : state === 'speaking' ? 'bg-chalk text-neel' : 'bg-neel-raised text-chalk'}`}
          >
            {state === 'thinking' ? (
              <span className="flex gap-1">
                {[0, 1, 2].map((i) => (
                  <span key={i} className="size-1.5 rounded-full bg-current motion-safe:animate-pulse" style={{ animationDelay: `${i * 180}ms` }} />
                ))}
              </span>
            ) : (
              <Icon name={state === 'listening' ? 'mic' : state === 'speaking' ? 'speaker' : 'stop'} size={22} />
            )}
          </span>
        </span>
        <div role="status" aria-live="polite" className="min-w-[9rem] flex-1">
          <p {...t} className="display text-[1.5rem] leading-tight sm:text-[1.75rem]">
            {label}
          </p>
          {sub && (
            <p dir="auto" className="line-clamp-2 text-base text-muted">
              {sub}
            </p>
          )}
        </div>
        {paused && (
          <button
            type="button"
            data-hf-keep
            onClick={hf.resume}
            {...t}
            className="sheen relative ms-auto min-h-12 shrink-0 rounded-full bg-chalk px-5 font-semibold text-neel hover:bg-white"
          >
            {u.hfResume}
          </button>
        )}
      </div>
    </div>
  );
}
