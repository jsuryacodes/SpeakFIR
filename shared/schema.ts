/** The details SpeakFIR collects, in the order it asks for them. */
export const FIELDS = [
  'name',
  'contact',
  'when',
  'place',
  'events',
  'accused',
  'witnesses',
  'property',
  'injuries',
  'evidence',
  'urgency',
] as const;
export type Field = (typeof FIELDS)[number];

export interface Offence {
  id: string;
  section: string;
  title: string;
  reason: string;
}

/** The structured complaint. Every text field is plain English (or the speaker's own words in basic mode). */
export type Complaint = Record<Field, string> & {
  offences: Offence[];
  /** Fields to show with a "Please check" tag. */
  uncertain: Field[];
};

export interface Question {
  field: Field;
  /** Ready-made text in the speaker's language (AI mode). Basic mode uses the app's own translations. */
  text?: string;
  /** Two conflicting values to choose between. */
  options?: string[];
}

export interface Analysis {
  mode: 'basic' | 'ai';
  complaint: Complaint;
  questions: Question[];
  emergency: boolean;
  /** Shown to the person, for example when AI mode fell back to basic mode. */
  notice?: string;
}

const isField = (v: unknown): v is Field => typeof v === 'string' && (FIELDS as readonly string[]).includes(v);
const text = (v: unknown) => (typeof v === 'string' ? v : '');

/** Rebuilds a complaint from stored data, so a damaged or older entry can never break a screen. */
export function readComplaint(v: unknown): Complaint | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  const c = emptyComplaint();
  for (const f of FIELDS) c[f] = text(o[f]);
  c.offences = (Array.isArray(o.offences) ? o.offences : []).flatMap((x) => {
    const e = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>;
    const offence = { id: text(e.id), section: text(e.section), title: text(e.title), reason: text(e.reason) };
    return offence.id && offence.title ? [offence] : [];
  });
  c.uncertain = (Array.isArray(o.uncertain) ? o.uncertain : []).filter(isField);
  return c;
}

export const emptyComplaint = (): Complaint => ({
  name: '',
  contact: '',
  when: '',
  place: '',
  events: '',
  accused: '',
  witnesses: '',
  property: '',
  injuries: '',
  evidence: '',
  urgency: '',
  offences: [],
  uncertain: [],
});
