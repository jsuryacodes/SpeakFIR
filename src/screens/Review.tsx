import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { applyVoiceEdit } from '../../shared/edit.ts';
import { emergencyCount, type Answer } from '../../shared/extract.ts';
import type { Complaint, Field } from '../../shared/schema.ts';
import { GrowField } from '../components/GrowField.tsx';
import { Icon } from '../components/Icons.tsx';
import { OFFENCES_LABEL, SECTIONS, Sheet, sectionText, type Section } from '../components/Sheet.tsx';
import { langById, type LangId } from '../i18n.ts';
import { canListen, findVoice, speak, stopSpeaking, type Listener } from '../speech.ts';

const PHONE = /(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}/;
/** The field a spoken or typed change goes to, for each section. */
const MAIN: Record<string, Field> = { complainant: 'name', events: 'events' };
const mainField = (s: Section) => MAIN[s.id] ?? s.fields[0];

/** Picks a voice from the script the text is written in, so mixed-language sections are read sensibly. */
function voiceFor(text: string) {
  const scripts: [RegExp, string][] = [
    [/[ऀ-ॿ]/, 'hi'], [/[ঀ-৿]/, 'bn'], [/[਀-੿]/, 'pa'], [/[઀-૿]/, 'gu'],
    [/[஀-௿]/, 'ta'], [/[ఀ-౿]/, 'te'], [/[ಀ-೿]/, 'kn'], [/[ഀ-ൿ]/, 'ml'], [/[؀-ۿ]/, 'ur'],
  ];
  const hit = scripts.find(([re]) => re.test(text))?.[1];
  return hit && findVoice(hit) ? hit : 'en';
}

export function Review({
  lang,
  complaint,
  story,
  answers,
  mode,
  notice,
  listener,
  onEdit,
  onConfirm,
  onTyping,
}: {
  lang: LangId;
  complaint: Complaint;
  story: string;
  answers: Answer[];
  mode: 'basic' | 'ai';
  notice?: string;
  listener: Listener;
  onEdit: (changes: Partial<Record<Field, string>>) => void;
  onConfirm: () => void;
  /** Danger phrases an edit being typed adds to the section, so the 112 card comes forward while typing. */
  onTyping: (dangerPhrases: number) => void;
}) {
  const L = langById(lang);
  const [reading, setReading] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState<Partial<Record<Field, string>>>({});
  const [voiceFor_, setVoiceFor] = useState<string | null>(null);
  const [undo, setUndo] = useState<{ section: string; before: Partial<Record<Field, string>> } | null>(null);
  const stopped = useRef(false);
  const canRead = !!findVoice('en');

  useEffect(() => {
    listener.clearError();
    return () => {
      listener.stop();
      stopSpeaking();
    };
  }, [listener.stop, listener.clearError]);
  useEffect(() => {
    if (!listener.listening) setVoiceFor(null);
  }, [listener.listening]);

  useEffect(() => {
    const added = (f: string, v = '') => Math.max(0, emergencyCount(v) - emergencyCount(complaint[f as Field]));
    onTyping(editing ? Object.entries(draft).reduce((n, [f, v]) => n + added(f, v), 0) : 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft, editing, onTyping]);
  useEffect(() => () => onTyping(0), [onTyping]);

  const scrollTo = (id: string) =>
    document.querySelector(`[data-section="${id}"]`)?.scrollIntoView({
      block: 'center',
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    });

  const readBack = () => {
    if (reading) {
      stopped.current = true;
      stopSpeaking();
      setReading(null);
      return;
    }
    const items = SECTIONS.map((s) => ({ id: s.id, text: `${s.label}. ${sectionText(complaint, s) || 'Not given.'}` }));
    items.push({
      id: 'offences',
      text: `${OFFENCES_LABEL.replace('–', ',')}. ${complaint.offences.map((o) => `${o.title}, ${o.section.replace('BNS', 'B N S section')}`).join('. ') || 'None suggested.'}`,
    });
    stopped.current = false;
    let i = 0;
    const next = () => {
      if (stopped.current || i >= items.length) return setReading(null);
      const item = items[i++];
      setReading(item.id);
      scrollTo(item.id);
      if (!speak(item.text, voiceFor(item.text), next)) setReading(null);
    };
    next();
  };

  const change = (section: string, changes: Partial<Record<Field, string>>) => {
    const before = Object.fromEntries(Object.keys(changes).map((f) => [f, complaint[f as Field]]));
    setUndo({ section, before });
    onEdit(changes);
  };

  const sayChange = (s: Section) => {
    if (listener.listening) return listener.stop();
    stopSpeaking();
    setReading(null);
    setEditing(null);
    setVoiceFor(s.id);
    void listener.start((said) => {
      listener.stop();
      const field = s.id === 'complainant' && PHONE.test(said) ? 'contact' : mainField(s);
      change(s.id, { [field]: field === 'contact' ? said : applyVoiceEdit(complaint[field], said) });
    });
  };

  const openEditor = (s: Section) => {
    stopSpeaking();
    setReading(null);
    setEditing(s.id);
    setDraft(Object.fromEntries((s.id === 'complainant' ? (['name', 'contact'] as Field[]) : [mainField(s)]).map((f) => [f, complaint[f]])));
  };

  const tools = (s: Section) => (
    <>
      <button
        type="button"
        onClick={() => openEditor(s)}
        aria-label={`Edit ${s.label}`}
        className="grid size-11 place-items-center rounded-full text-link hover:bg-desk"
      >
        <Icon name="pencil" size={20} />
      </button>
      {canListen && (
        <button
          type="button"
          onClick={() => sayChange(s)}
          aria-pressed={voiceFor_ === s.id && listener.listening}
          aria-label={`Say a change to ${s.label}`}
          className={`grid size-11 place-items-center rounded-full hover:bg-desk ${voiceFor_ === s.id && listener.listening ? 'bg-highlight text-ink' : 'text-link'}`}
        >
          <Icon name="mic" size={20} />
        </button>
      )}
    </>
  );

  const editor = (s: Section) => {
    if (editing !== s.id) {
      return (
        <AnimatePresence initial={false}>
          {voiceFor_ === s.id && listener.listening && (
            <motion.p key="listen" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mt-2 text-base text-ink-2" aria-live="polite">
              Listening. Say what to change, for example “it was two men, not three”.
            </motion.p>
          )}
          {undo?.section === s.id && (
            <motion.p key="undo" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mt-2 flex items-center gap-2 text-base text-ink-2" aria-live="polite">
              Changed.
              <button
                type="button"
                onClick={() => {
                  onEdit(undo.before);
                  setUndo(null);
                }}
                className="inline-flex min-h-11 items-center gap-1 rounded-full px-2 font-medium text-link underline underline-offset-4"
              >
                <Icon name="undo" size={18} />
                Undo
              </button>
            </motion.p>
          )}
          {s.fields.some((f) => complaint.uncertain.includes(f)) && undo?.section !== s.id && (
            <motion.div key="confirm" className="mt-2">
              <button
                type="button"
                onClick={() => change(s.id, { [mainField(s)]: complaint[mainField(s)] })}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-base font-medium text-link ring-1 ring-link/40 hover:bg-desk"
              >
                <Icon name="check" size={18} />
                This is right
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      );
    }
    return (
      <form
        className="mt-2 flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          change(s.id, draft);
          setEditing(null);
        }}
      >
        {Object.keys(draft).map((f) => (
          <label key={f} className="flex flex-col gap-1 text-base text-ink-2">
            {f === 'contact' ? 'Phone number' : f === 'name' ? 'Name' : s.label}
            {f === 'contact' || f === 'name' ? (
              <input
                name={f}
                type={f === 'contact' ? 'tel' : 'text'}
                autoComplete={f === 'contact' ? 'tel' : 'name'}
                value={draft[f as Field] ?? ''}
                onChange={(e) => setDraft({ ...draft, [f]: e.target.value })}
                className="min-h-12 rounded-[var(--radius-field)] bg-desk px-3 text-lg text-ink"
              />
            ) : (
              <GrowField
                name={f}
                autoComplete="off"
                dir="auto"
                value={draft[f as Field] ?? ''}
                onChange={(e) => setDraft({ ...draft, [f]: e.target.value })}
                className="min-h-[4lh] rounded-[var(--radius-field)] bg-desk px-3 py-2 text-lg text-ink"
              />
            )}
          </label>
        ))}
        <div className="flex gap-3">
          <button type="submit" className="min-h-12 rounded-full bg-link px-5 font-semibold text-paper hover:bg-ink">
            Save
          </button>
          <button type="button" onClick={() => setEditing(null)} className="min-h-12 rounded-full px-4 text-link underline underline-offset-4">
            Cancel
          </button>
        </div>
      </form>
    );
  };

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 pt-8 pb-12 text-ink sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-xl">
          <h1 tabIndex={-1} className="display text-[clamp(1.9rem,6vw,2.6rem)] leading-tight focus:outline-none">
            Check your complaint
          </h1>
          <p className="mt-2 text-ink-2">
            Change anything that is wrong: tap the pencil to type, or the microphone to say it. Parts marked “Please check” are SpeakFIR’s best guess.
          </p>
        </div>
        {canRead && (
          <button
            type="button"
            onClick={readBack}
            aria-pressed={!!reading}
            className="inline-flex min-h-12 items-center gap-2 rounded-full bg-paper px-5 font-semibold text-link shadow-[0_1px_2px_rgb(23_27_69/0.12)] ring-1 ring-link/30 hover:bg-white"
          >
            <Icon name={reading ? 'stop' : 'speaker'} size={20} />
            {reading ? 'Stop reading' : 'Read it to me'}
          </button>
        )}
      </div>

      {notice && <p className="rounded-[var(--radius-field)] bg-paper p-4 text-ink-2 ring-1 ring-desk">{notice}</p>}
      {mode === 'basic' && lang !== 'en' && (
        <p className="text-base text-ink-2">
          In basic mode, “What happened” keeps your own words. With an AI key, SpeakFIR writes it in formal English and translates the complaint for you.
        </p>
      )}

      <Sheet complaint={complaint} lang={L.tag} active={reading} tools={tools} editor={editor} editing={editing} heading="Your complaint" />

      <details className="rounded-[var(--radius-field)] bg-paper px-5 py-4 ring-1 ring-desk">
        <summary className="cursor-pointer font-semibold text-link">Your own words</summary>
        <p lang={L.tag} dir="auto" className="mt-3 whitespace-pre-line text-ink-2">
          {story}
        </p>
        {answers.some((a) => !a.skipped) && (
          <ul className="mt-3 flex flex-col gap-2 text-ink-2">
            {answers
              .filter((a) => !a.skipped)
              .map((a, i) => (
                <li key={i} lang={L.tag} dir="auto">
                  {a.question && <span className="block text-sm">{a.question}</span>}
                  {a.text}
                </li>
              ))}
          </ul>
        )}
      </details>

      <div className="sticky bottom-0 -mx-4 bg-desk/95 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:-mx-6 sm:px-6">
        <button
          type="button"
          onClick={() => {
            stopSpeaking();
            listener.stop();
            onConfirm();
          }}
          className="min-h-14 w-full rounded-full bg-neel px-6 text-lg font-semibold text-chalk hover:bg-neel-deep"
        >
          Get my complaint
        </button>
      </div>
    </div>
  );
}
