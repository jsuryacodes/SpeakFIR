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

/** found: said outright. inferred: worked out from what was said (a date from "yesterday"), or a guess. missing: not given. */
export type Confidence = 'found' | 'inferred' | 'missing';

/** Where a detail came from in the person's own words. */
export interface Trace {
  confidence: Confidence;
  /** The story, an answer (its index in the answers list), or a change typed or said on the review screen. */
  source: 'story' | 'edit' | number;
  /** Character ranges [start, end) in that text. */
  spans: [number, number][];
  /** AI details (names, amounts, dates, places, sections) that could not be found in the person's words. */
  unverified?: string[];
}

export interface Analysis {
  mode: 'basic' | 'ai';
  complaint: Complaint;
  questions: Question[];
  emergency: boolean;
  /** Shown to the person, for example when AI mode fell back to basic mode. */
  notice?: string;
  /** Where each detail came from. Basic mode always fills it; for AI mode the browser adds it with crossCheck. */
  trace?: Record<Field, Trace>;
  /** AI mode only: true when every detail was found in the person's words. */
  verified?: boolean;
  /** AI mode only: suggested-section text that could not be traced (for example a section not in the curated list). */
  unverifiedOffences?: string[];
  /** The story reads as a request to a chatbot, not an incident ("how to reverse a linked list"). */
  offTopic?: boolean;
  /** Why the server answered in basic mode although AI mode was asked for. */
  fallback?: Fallback;
}

/** no-key: no API key on the server. off/offline: the person turned AI off, or has no connection. */
export type Fallback = 'no-key' | 'timeout' | 'invalid-schema' | 'off-topic' | 'error' | 'off' | 'offline';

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
