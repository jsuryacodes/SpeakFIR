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
