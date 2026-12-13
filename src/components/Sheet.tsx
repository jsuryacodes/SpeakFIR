import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef, type ReactNode } from 'react';
import type { Complaint, Field } from '../../shared/schema.ts';
import { KolamMark } from './Icons.tsx';

export interface Section {
  id: string;
  label: string;
  fields: Field[];
}

/** The complaint's sections, in the order police expect them. */
export const SECTIONS: Section[] = [
  { id: 'complainant', label: 'Complainant', fields: ['name', 'contact'] },
  { id: 'when', label: 'Incident date and time', fields: ['when'] },
  { id: 'place', label: 'Place', fields: ['place'] },
  { id: 'events', label: 'What happened', fields: ['events', 'urgency'] },
  { id: 'accused', label: 'Accused', fields: ['accused'] },
  { id: 'witnesses', label: 'Witnesses', fields: ['witnesses'] },
  { id: 'property', label: 'Property lost', fields: ['property'] },
  { id: 'injuries', label: 'Injuries', fields: ['injuries'] },
  { id: 'evidence', label: 'Evidence', fields: ['evidence'] },
];
export const OFFENCES_LABEL = 'Suggested sections – for the police to confirm';

/** Urdu text is inked in from the right, where it starts. */
const RTL = /^[^A-Za-z\u0900-\u0DFF]*[\u0600-\u06FF]/;

const FIELD_PREFIX: Partial<Record<Field, string>> = { contact: 'Phone: ', urgency: 'Safety now: ' };

/** Plain text of one section, for reading aloud and for printing. */
export function sectionText(c: Complaint, s: Section) {
  return s.fields
    .map((f) => (c[f].trim() ? `${FIELD_PREFIX[f] ?? ''}${c[f].trim()}` : ''))
    .filter(Boolean)
    .join(' ');
}

/** "Please check" marks a detail SpeakFIR inferred but is not sure of. It is drawn in pencil until confirmed. */
/** A detail is unsure when SpeakFIR guessed it and it has a value; an empty field just says "Not given". */
export const isUnsure = (c: Complaint, s: Section) => s.fields.some((f) => c.uncertain.includes(f) && c[f].trim());

export function CheckTag() {
  return (
    <span className="inline-flex items-center rounded-full bg-check-bg px-2 py-0.5 align-middle text-[0.9375rem] font-medium text-check-ink" style={{ fontStretch: '100%' }}>
      Please check
    </span>
  );
}

/**
 * The complaint as one sheet of paper. Each detail settles from pencil grey into ink as it arrives.
 * `tools` renders per-section controls (review screen); `active` highlights the section being read aloud.
 */
export function Sheet({
  complaint,
  lang,
  preview = false,
  active,
  tools,
  editor,
  editing,
  heading = 'Your complaint',
  letterhead,
  status,
  picked,
  onPick,
}: {
  complaint: Complaint;
  lang: string;
  preview?: boolean;
  active?: string | null;
  tools?: (s: Section) => ReactNode;
  /** Extra controls under a section; while `editing` names the section, they replace its text. */
  editor?: (s: Section) => ReactNode;
  editing?: string | null;
  heading?: string;
  /** The letterhead's date line ("Prepared on …"). With it, the sheet opens with a letterhead strip instead of a plain heading. */
  letterhead?: string;
  /** Where each section's words came from: a bar in the margin, and its name for screen readers. */
  status?: (s: Section) => { tone: string; label: string };
  /** The section whose source words are shown; tapping a section's text picks it. */
  picked?: string | null;
  onPick?: (s: Section) => void;
}) {
  // Wide sheets hang their labels in a column on the left; narrow ones (phones, the preview beside the questions)
  // keep them above. Measured on the sheet itself, so zoom and the narrow preview both fall back to stacked labels.
  const hang = preview ? '' : '@xl:grid @xl:grid-cols-[11rem_minmax(0,1fr)] @xl:gap-x-6';
  // Details present when the sheet first appears are simply there; anything that arrives or changes after that
  // writes itself in.
  const ready = useRef(false);
  useEffect(() => {
    ready.current = true;
  }, []);
  const reduce = useReducedMotion();
  return (
    <article className="paper @container px-5 py-6 sm:px-8 sm:py-8" aria-label={heading}>
      {letterhead ? (
        <header className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-ink/20 pb-4">
          <span className="text-link">
            <KolamMark size={22} />
          </span>
          <h2 className="display text-2xl text-ink">{heading}</h2>
          <p className="tabular ml-auto text-base text-ink-2">{letterhead}</p>
        </header>
      ) : (
        <h2 className="display mb-5 text-2xl text-ink">{heading}</h2>
      )}
      <dl className="flex flex-col">
        {/* A section that arrives grows open, pushing the ones below down with it, so text never lands on the next label. */}
        <AnimatePresence initial={false}>
          {SECTIONS.map((s) => {
            const text = sectionText(complaint, s);
            const unsure = isUnsure(complaint, s);
            const st = status?.(s);
            if (preview && !text) return null;
            return (
              <motion.div
                key={s.id}
                initial={preview ? { height: 0, opacity: 0, paddingTop: 0, paddingBottom: 0 } : false}
                animate={{ height: 'auto', opacity: 1, paddingTop: 14, paddingBottom: 14 }}
                transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                data-section={s.id}
                onClick={onPick && ((e) => !(e.target as Element).closest('button, a, input, textarea, form') && onPick(s))}
                className={`relative isolate -mx-3 border-t border-ink/15 px-3 transition-colors duration-300 first:border-t-0 ${hang} ${preview ? 'overflow-hidden' : ''} ${active === s.id ? 'bg-highlight' : picked === s.id ? 'bg-highlight/40' : ''} ${onPick ? 'cursor-pointer' : ''}`}
              >
                {st && <span aria-hidden="true" className={`absolute inset-y-3.5 left-0 w-1 rounded-full ${st.tone}`} />}
                {/* The section a detail lands in glows with the highlighter, then fades over 1.2 s. */}
                <motion.span
                  key={text}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 -z-10 bg-highlight"
                  initial={{ opacity: ready.current ? 0.85 : 0 }}
                  animate={{ opacity: 0 }}
                  transition={{ duration: 1.2, ease: 'easeOut' }}
                />
                <dt id={`sec-${s.id}`} className="display flex flex-wrap items-center gap-x-2 gap-y-1 self-start text-[1.0625rem] text-ink @xl:pt-0.5" style={{ fontStretch: '105%' }}>
                  <span className="text-balance">{s.label}</span>
                  {st && <span className="sr-only">({st.label})</span>}
                  {unsure && <CheckTag />}
                </dt>
                <dd className="mt-1 @xl:mt-0">
                  {/* Change controls sit at the start of the details, outside the term, so the label reads alone. */}
                  {tools && editing !== s.id && <span className="relative z-[1] float-right -mt-1 ml-3 rtl:float-left">{tools(s)}</span>}
                  {editing !== s.id && (
                    <AnimatePresence mode="wait" initial={ready.current}>
                      {/* A detail writes itself in: pencil grey, then ink drawn across it from where reading starts,
                          as it settles 4px. The ink layer is a copy for the eye only; the pencil text is what is read. */}
                      <motion.p
                        key={text}
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, transition: { duration: 0.12 } }}
                        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                        lang={s.id === 'events' ? lang : undefined}
                        dir="auto"
                        className={`relative whitespace-pre-line text-pencil ${unsure ? 'underline decoration-pencil/60 decoration-dotted underline-offset-4' : ''}`}
                      >
                        {text || 'Not given'}
                        {!unsure && (
                          <motion.span
                            aria-hidden="true"
                            dir="auto"
                            className={`pointer-events-none absolute inset-0 whitespace-pre-line ${text ? 'text-ink' : 'text-ink-2'}`}
                            initial={reduce ? false : { clipPath: RTL.test(text) ? 'inset(0 0% 0 100%)' : 'inset(0 100% 0 0%)' }}
                            animate={{ clipPath: 'inset(0 0% 0 0%)' }}
                            transition={{ duration: 0.75, delay: 0.08, ease: [0.4, 0, 0.2, 1] }}
                          >
                            {/* The same pill, invisible, so the ink copy wraps around it exactly as the text does. */}
                            {tools && (
                              <span inert data-ghost className="invisible float-right -mt-1 ml-3 rtl:float-left">
                                {tools(s)}
                              </span>
                            )}
                            {text || 'Not given'}
                          </motion.span>
                        )}
                      </motion.p>
                    </AnimatePresence>
                  )}
                  {editor?.(s)}
                </dd>
              </motion.div>
            );
          })}
          {(!preview || complaint.offences.length > 0) && (
            <motion.div
              key="offences"
              initial={preview ? { height: 0, opacity: 0, paddingTop: 0, paddingBottom: 0 } : false}
              animate={{ height: 'auto', opacity: 1, paddingTop: 14, paddingBottom: 14 }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              className={`-mx-3 border-t border-ink/15 px-3 ${preview ? 'overflow-hidden' : ''}`}
              data-section="offences"
            >
              <dt className="display text-[1.0625rem] text-ink" style={{ fontStretch: '105%' }}>
                {OFFENCES_LABEL}
              </dt>
              <dd className="mt-1">
                {complaint.offences.length ? (
                  <ul className="flex flex-col gap-2.5">
                    {complaint.offences.map((o) => (
                      <li key={o.id}>
                        <span className="font-semibold">{o.title}</span>{' '}
                        <span className="tabular whitespace-nowrap text-ink-2">({o.section})</span>
                        <br />
                        <span className="text-ink-2">{o.reason}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-ink-2">None suggested. The police will decide which sections apply.</p>
                )}
              </dd>
            </motion.div>
          )}
        </AnimatePresence>
      </dl>
    </article>
  );
}
