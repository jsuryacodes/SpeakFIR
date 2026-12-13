import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { applyVoiceEdit } from '../../shared/edit.ts';
import type { Answer } from '../../shared/extract.ts';
import type { Complaint, Field } from '../../shared/schema.ts';
import { GrowField } from '../components/GrowField.tsx';
import { Icon } from '../components/Icons.tsx';
import { OFFENCES_LABEL, SECTIONS, Sheet, isUnsure, sectionText, type Section } from '../components/Sheet.tsx';
import { langById, ui, words, type LangId } from '../i18n.ts';
import { canListen, findVoice, speak, stopSpeaking, type Listener } from '../speech.ts';
import { onSilence, reviewReply } from '../../shared/handsfree.ts';
import { voiceOf, type HandsFree } from '../useHandsFree.ts';
import { appendText } from './Story.tsx';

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

/** The complaint as lines to read aloud, one per section, then the suggested sections. */
function readItems(complaint: Complaint) {
  const items = SECTIONS.map((s) => ({ id: s.id, text: `${s.label}. ${sectionText(complaint, s) || 'Not given.'}` }));
  items.push({
    id: 'offences',
    text: `${OFFENCES_LABEL.replace('–', ',')}. ${complaint.offences.map((o) => `${o.title}, ${o.section.replace('BNS', 'B N S section')}`).join('. ') || 'None suggested.'}`,
  });
  return items;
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
  onUndo,
  onConfirm,
  hf,
}: {
  hf: HandsFree;
  lang: LangId;
  complaint: Complaint;
  story: string;
  answers: Answer[];
  mode: 'basic' | 'ai';
  notice?: string;
  listener: Listener;
  onEdit: (changes: Partial<Record<Field, string>>) => void;
  /** Puts back the edits as they were before the last change, so a guessed detail returns to pencil. */
  onUndo: () => void;
  onConfirm: () => void;
}) {
  const L = langById(lang);
  const u = ui(lang);
  const [reading, setReading] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState<Partial<Record<Field, string>>>({});
  const [voiceFor_, setVoiceFor] = useState<string | null>(null);
  const [undo, setUndo] = useState<{ section: string; confirmed?: boolean } | null>(null);
  // The section last spoken to, so a recognition error can be shown where the person was looking.
  const [spokeTo, setSpokeTo] = useState<string | null>(null);
  // One live region for the whole screen, always mounted, so screen readers hear each change.
  const [announce, setAnnounce] = useState('');
  // "Get my complaint": the sheet lifts off the desk (220 ms) while everything around it fades, then it is sealed.
  const [lifting, setLifting] = useState(false);
  const w = words(lang);
  const voiceError = listener.error ? (listener.error === 'no-speech' ? w.cantHear : 'Voice typing stopped. Please try again, or tap the pencil to type.') : '';
  useEffect(() => {
    if (voiceError) setAnnounce(voiceError);
  }, [voiceError]);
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
    const items = readItems(complaint);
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

  const confirmNow = () => {
    if (lifting) return;
    stopSpeaking();
    listener.stop();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return onConfirm();
    setLifting(true);
    setTimeout(onConfirm, 220);
  };

  // Hands-free: read the complaint section by section, then ask "Is everything correct?". A spoken correction that
  // names its section ("place, near the temple") is made and read back; only an explicit yes moves on. Silence is
  // asked about once more, then hands-free pauses: it never counts as a yes.
  const complaintNow = useRef(complaint);
  complaintNow.current = complaint;
  // The loop below outlives renders, so it calls the latest callbacks (which read the complaint as it is now).
  const latest = useRef({ confirmNow, change: (s: string, c: Partial<Record<Field, string>>) => change(s, c) });
  latest.current = { confirmNow, change: (s, c) => change(s, c) };
  const readOnce = useRef(false);
  useEffect(() => {
    if (!hf.active) return;
    let alive = true;
    const live = () => alive && hf.isOn();
    const own = voiceOf(lang);
    const readAll = async () => {
      await hf.say(u.hfReview, own);
      for (const item of readItems(complaintNow.current)) {
        if (!live()) return;
        setReading(item.id);
        scrollTo(item.id);
        await hf.say(item.text, voiceFor(item.text));
      }
      setReading(null);
    };
    void (async () => {
      if (!readOnce.current) {
        await readAll();
        if (!live()) return;
        readOnce.current = true;
      }
      let ask = u.hfAsk;
      let tries = 0;
      while (live()) {
        await hf.say(ask, own);
        if (!live()) return;
        let got = '';
        await hf.listen((said) => (got = appendText(got, said)), 2000);
        if (!live()) return;
        ask = u.hfAsk;
        if (!got.trim()) {
          if (onSilence(tries++) === 'skip') return hf.pause();
          continue;
        }
        tries = 0;
        const reply = reviewReply(got);
        if (reply.kind === 'yes') {
          await hf.say(u.hfThanks, own);
          if (live()) latest.current.confirmNow();
          return;
        }
        if (reply.kind === 'edit') {
          const s = SECTIONS.find((x) => x.id === reply.section)!;
          const field = s.id === 'complainant' && PHONE.test(reply.said) ? 'contact' : mainField(s);
          const value =
            field === 'name' || field === 'contact' ? reply.said.replace(/[.!?।]+$/u, '') : applyVoiceEdit(complaintNow.current[field], reply.said);
          latest.current.change(s.id, { [field]: value });
          scrollTo(s.id);
          await hf.say(u.changed, own);
          if (live()) await hf.say(`${s.label}: ${value}`, voiceFor(value));
          continue;
        }
        if (reply.kind === 'command') {
          if (reply.command === 'stop') return hf.pause();
          if (reply.command === 'back') return history.back();
          if (reply.command === 'repeat') await readAll();
          continue;
        }
        ask = u.hfWhich;
      }
    })();
    return () => {
      alive = false;
      setReading(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hf.active]);

  // "Changed. Undo" steps aside on its own after a while; the change stays.
  useEffect(() => {
    if (!undo) return;
    // Never while the keyboard is on it.
    const t = setTimeout(() => !document.activeElement?.closest('[data-undo]') && setUndo(null), 8000);
    return () => clearTimeout(t);
  }, [undo]);

  const change = (section: string, changes: Partial<Record<Field, string>>, confirmed = false) => {
    setUndo({ section, confirmed });
    setAnnounce(confirmed ? u.markedRight : u.changed);
    onEdit(changes);
  };

  const sayChange = (s: Section) => {
    if (listener.listening) return listener.stop();
    stopSpeaking();
    setReading(null);
    setEditing(null);
    setVoiceFor(s.id);
    setSpokeTo(s.id);
    setAnnounce('Listening. Say what to change.');
    void listener.start((said) => {
      listener.stop();
      const field = s.id === 'complainant' && PHONE.test(said) ? 'contact' : mainField(s);
      change(s.id, { [field]: field === 'contact' ? said : applyVoiceEdit(complaint[field], said) });
    });
  };

  // Opening the editor puts the cursor in its field; closing it (Save, Cancel or Escape) returns focus to that
  // section's edit button, so keyboard and screen-reader users never lose their place.
  const closedFrom = useRef<string | null>(null);
  useEffect(() => {
    if (editing) {
      document.querySelector<HTMLElement>(`[data-section="${editing}"] form :is(input, textarea)`)?.focus();
    } else if (closedFrom.current) {
      document.querySelector<HTMLElement>(`[data-section="${closedFrom.current}"] [data-edit]:not([data-ghost] *)`)?.focus();
      closedFrom.current = null;
    }
  }, [editing]);
  const closeEditor = () => {
    closedFrom.current = editing;
    setEditing(null);
  };

  const openEditor = (s: Section) => {
    stopSpeaking();
    setReading(null);
    setEditing(s.id);
    setDraft(Object.fromEntries((s.id === 'complainant' ? (['name', 'contact'] as Field[]) : [mainField(s)]).map((f) => [f, complaint[f]])));
  };

  // Edit and speak sit together in one quiet pill: ink-2 at rest, link colour on hover or focus. The pill is small,
  // but each button's hit area is 48px tall and wide.
  const toolButton = 'relative grid h-9 w-12 place-items-center rounded-full transition-[color,background-color] duration-150 before:absolute before:inset-x-0 before:-inset-y-1.5 hover:text-link focus-visible:text-link';
  const tools = (s: Section) => (
    <span className="inline-flex items-center rounded-full bg-paper ring-1 ring-ink/15">
      <button type="button" data-edit onClick={() => openEditor(s)} aria-label={`Edit ${s.label}`} className={`${toolButton} text-ink-2`}>
        <Icon name="pencil" size={18} />
      </button>
      {canListen && (
        <>
          <span aria-hidden="true" className="h-5 w-px bg-ink/15" />
          <button
            type="button"
            onClick={() => sayChange(s)}
            aria-pressed={voiceFor_ === s.id && listener.listening}
            aria-label={`Say a change to ${s.label}`}
            className={`${toolButton} ${voiceFor_ === s.id && listener.listening ? 'bg-highlight text-ink' : 'text-ink-2'}`}
          >
            <Icon name="mic" size={18} />
          </button>
        </>
      )}
    </span>
  );

  const editor = (s: Section) => {
    if (editing !== s.id) {
      return (
        <AnimatePresence initial={false}>
          {voiceFor_ === s.id && listener.listening && (
            <motion.p key="listen" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mt-2 text-base text-ink-2">
              Listening. Say what to change, for example “it was two men, not three”.
            </motion.p>
          )}
          {spokeTo === s.id && voiceError && !listener.listening && (
            <motion.p key="error" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mt-2 text-base text-ink-2">
              {voiceError}
            </motion.p>
          )}
          {undo?.section === s.id && (
            <motion.p
              key="undo"
              data-undo
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 12 }}
              transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              className="mt-2 flex items-center gap-2 text-base text-ink-2"
            >
              <span lang={L.tag}>{undo.confirmed ? u.markedRight : u.changed}</span>
              <button
                type="button"
                lang={L.tag}
                onClick={() => {
                  onUndo();
                  setUndo(null);
                  setAnnounce('');
                  // The Undo button goes away; keep the keyboard on this section.
                  requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-section="${s.id}"] [data-edit]:not([data-ghost] *)`)?.focus());
                }}
                className="inline-flex min-h-12 items-center gap-1 rounded-full px-2 font-medium text-link underline underline-offset-4"
              >
                <Icon name="undo" size={18} />
                {u.undo}
              </button>
            </motion.p>
          )}
          {isUnsure(complaint, s) && undo?.section !== s.id && (
            <motion.div key="confirm" className="mt-2">
              <button
                type="button"
                lang={L.tag}
                onClick={() => change(s.id, Object.fromEntries(s.fields.filter((f) => complaint.uncertain.includes(f)).map((f) => [f, complaint[f]])), true)}
                className="inline-flex min-h-12 items-center gap-1.5 rounded-full px-3 text-base font-medium text-link ring-1 ring-link/40 hover:bg-desk"
              >
                <Icon name="check" size={18} />
                {u.isRight}
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      );
    }
    // Writing on the paper itself: a ruled line under the words, no grey box, and the section's own heading as the
    // field's name. Only the complainant section, with two fields, names each one.
    // Focus shows as a thicker indigo rule and a highlighter wash, instead of a box around a field that has no box.
    const field = 'w-full rounded-none border-b-2 border-ink-2 bg-transparent px-0 text-lg text-ink focus-visible:border-b-[3px] focus-visible:border-link focus-visible:bg-highlight/45 focus-visible:outline-none';
    return (
      // The editor unfolds downward from the line the words sat on.
      <motion.form
        initial={{ opacity: 0, clipPath: 'inset(-2% -4% 100% -4%)' }}
        animate={{ opacity: 1, clipPath: 'inset(-12% -4% -12% -4%)' }}
        transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
        className="mt-1 flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          change(s.id, draft);
          closeEditor();
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') closeEditor();
        }}
      >
        {Object.keys(draft).map((f) => {
          const two = s.id === 'complainant';
          const input =
            f === 'contact' || f === 'name' ? (
              <input
                name={f}
                type={f === 'contact' ? 'tel' : 'text'}
                autoComplete={f === 'contact' ? 'tel' : 'name'}
                aria-labelledby={two ? undefined : `sec-${s.id}`}
                value={draft[f as Field] ?? ''}
                onChange={(e) => setDraft({ ...draft, [f]: e.target.value })}
                className={`min-h-12 ${field}`}
              />
            ) : (
              <GrowField
                name={f}
                autoComplete="off"
                dir="auto"
                aria-labelledby={`sec-${s.id}`}
                value={draft[f as Field] ?? ''}
                onChange={(e) => setDraft({ ...draft, [f]: e.target.value })}
                className={`ruled min-h-[4lh] py-0 ${field}`}
              />
            );
          return two ? (
            <label key={f} className="flex flex-col gap-1 text-base text-ink-2">
              {f === 'contact' ? 'Phone number' : 'Name'}
              {input}
            </label>
          ) : (
            <div key={f}>{input}</div>
          );
        })}
        <div className="flex items-center gap-2">
          <button
            type="submit"
            lang={L.tag}
            className="relative inline-flex h-10 items-center rounded-full bg-link px-5 text-base font-semibold text-paper before:absolute before:inset-x-0 before:-inset-y-1 hover:bg-ink"
          >
            {u.save}
          </button>
          <button type="button" lang={L.tag} onClick={closeEditor} className="min-h-12 px-3 text-base text-link underline underline-offset-4">
            {u.cancel}
          </button>
        </div>
      </motion.form>
    );
  };

  return (
    <div
      className={`mx-auto flex max-w-3xl flex-col gap-6 px-4 pt-8 pb-12 text-ink sm:px-6 [&>*]:transition-opacity [&>*]:duration-200 ${lifting ? '[&>*:not(.lift-keep)]:opacity-0' : ''}`}
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-xl">
          <h1 tabIndex={-1} className="display text-[clamp(1.9rem,6vw,2.6rem)] leading-tight focus:outline-none">
            Check your complaint
          </h1>
          <p className="mt-2 text-ink-2">
            {canListen
              ? 'Change anything that is wrong: tap the pencil to type, or the microphone to say it.'
              : 'Change anything that is wrong: tap the pencil to type it.'}{' '}
            Parts marked “Please check” are SpeakFIR’s best guess.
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
            <span lang={L.tag}>{reading ? u.stopReading : u.readToMe}</span>
          </button>
        )}
      </div>

      {notice && <p className="rounded-[var(--radius-field)] bg-paper p-4 text-ink-2 ring-1 ring-desk">{notice}</p>}
      {mode === 'basic' && lang !== 'en' && (
        <p className="text-base text-ink-2">
          In basic mode, “What happened” keeps your own words. With an AI key, SpeakFIR writes it in formal English and translates the complaint for you.
        </p>
      )}

      <p aria-live="polite" className="sr-only">
        {announce}
      </p>

      <div
        className={`lift-keep rounded-[var(--radius-sheet)] [view-transition-name:complaint-paper] transition-[translate,box-shadow] duration-200 ease-out ${lifting ? '-translate-y-[3px] shadow-[0_30px_60px_-18px_rgb(23_27_69/0.45)]' : ''}`}
      >
      <Sheet
        complaint={complaint}
        lang={L.tag}
        active={reading}
        tools={tools}
        editor={editor}
        editing={editing}
        heading="Your complaint"
        letterhead={`Prepared on ${new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}`}
      />
      </div>

      {/* Their words stay theirs: kept beside the formal version, quiet but one tap away. */}
      <details className="group border-t border-ink/15 px-1">
        <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 font-semibold text-link underline-offset-4 hover:underline [&::-webkit-details-marker]:hidden">
          Your own words
          <span className="text-base font-normal text-ink-2 group-open:hidden">(show)</span>
        </summary>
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

      {/* Full width, so the bar has no edge floating in the middle of the desk. */}
      {/* The app's chrome floats over your paper as indigo glass: the sheet stays softly visible as it scrolls beneath. */}
      <div className="bottom-bar glass-strong shadow-[inset_0_1px_0_rgb(243_244_251/0.16),0_-14px_32px_-16px_rgb(13_16_58/0.75)] sticky bottom-0 ml-[calc(50%-50vw)] w-screen pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <button
            type="button"
            onClick={confirmNow}
            lang={L.tag}
            dir={L.rtl ? 'rtl' : undefined}
            className="sheen relative min-h-14 w-full rounded-full bg-chalk px-6 text-lg font-semibold text-neel transition-[background-color] duration-150 hover:bg-white"
          >
            {u.getComplaint}
          </button>
        </div>
      </div>
    </div>
  );
}
