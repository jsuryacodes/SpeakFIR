import { AnimatePresence, motion } from 'motion/react';
import type { ReactNode } from 'react';
import type { Complaint, Field } from '../../shared/schema.ts';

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

const FIELD_PREFIX: Partial<Record<Field, string>> = { contact: 'Phone: ', urgency: 'Safety now: ' };

/** Plain text of one section, for reading aloud and for printing. */
export function sectionText(c: Complaint, s: Section) {
  return s.fields
    .map((f) => (c[f].trim() ? `${FIELD_PREFIX[f] ?? ''}${c[f].trim()}` : ''))
    .filter(Boolean)
    .join(' ');
}

/** "Please check" marks a detail SpeakFIR inferred but is not sure of. It is drawn in pencil until confirmed. */
export function CheckTag() {
  return (
    <span className="ml-2 inline-flex items-center rounded-full bg-check-bg px-2 py-0.5 align-middle text-[0.8125rem] font-medium text-check-ink">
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
}) {
  return (
    <article className="paper px-5 py-6 sm:px-8 sm:py-8" aria-label={heading}>
      <h2 className="display mb-5 text-2xl text-ink">{heading}</h2>
      <dl className="flex flex-col">
        {/* A section that arrives grows open, pushing the ones below down with it, so text never lands on the next label. */}
        <AnimatePresence initial={false}>
          {SECTIONS.map((s) => {
            const text = sectionText(complaint, s);
            const unsure = s.fields.some((f) => complaint.uncertain.includes(f) && complaint[f].trim());
            if (preview && !text) return null;
            return (
              <motion.div
                key={s.id}
                initial={preview ? { height: 0, opacity: 0, paddingTop: 0, paddingBottom: 0 } : false}
                animate={{ height: 'auto', opacity: 1, paddingTop: 14, paddingBottom: 14 }}
                transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                data-section={s.id}
                className={`-mx-3 rounded-md border-t border-desk px-3 transition-colors duration-300 first:border-t-0 ${preview ? 'overflow-hidden' : ''} ${active === s.id ? 'bg-highlight' : ''}`}
              >
                <dt className="display flex flex-wrap items-center gap-y-1 text-[1.0625rem] text-ink" style={{ fontStretch: '105%' }}>
                  {s.label}
                  {unsure && <CheckTag />}
                  {tools && <span className="ml-auto flex gap-1">{tools(s)}</span>}
                </dt>
                <dd className="mt-1">
                  {editing !== s.id && (
                    <AnimatePresence mode="wait" initial={false}>
                      <motion.p
                        key={text}
                        initial={{ opacity: 0, y: 4, color: 'var(--color-pencil)' }}
                        animate={{ opacity: 1, y: 0, color: unsure ? 'var(--color-pencil)' : text ? 'var(--color-ink)' : 'var(--color-ink-2)' }}
                        exit={{ opacity: 0, transition: { duration: 0.12 } }}
                        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                        lang={s.id === 'events' ? lang : undefined}
                        dir="auto"
                        className={`whitespace-pre-line ${unsure ? 'underline decoration-pencil/60 decoration-dotted underline-offset-4' : ''}`}
                      >
                        {text || 'Not given'}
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
              className={`-mx-3 border-t border-desk px-3 ${preview ? 'overflow-hidden' : ''}`}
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
