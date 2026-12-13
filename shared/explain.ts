import { isEmergency } from './extract.ts';
import type { Analysis, Fallback, Field, Offence, Question } from './schema.ts';

/** Plain names for the "Under the hood" view. */
export const FIELD_NAME: Record<Field, string> = {
  name: 'name',
  contact: 'phone number',
  when: 'date and time',
  place: 'place',
  events: 'what happened',
  accused: 'who did it',
  witnesses: 'witnesses',
  property: 'what was lost',
  injuries: 'injuries',
  evidence: 'evidence',
  urgency: 'safety right now',
};

/** A clock time inside a written date ("Sunday, 29 November 2026, around 9:00 PM" gives "9:00 PM"). */
const short = (s: string) => /\d{1,2}(?::\d\d)?\s?[AP]M/i.exec(s)?.[0] ?? s;

/** Why SpeakFIR asks this question, in a few words: "place is missing", "two times: 9:00 PM vs 10:00 PM". */
export function questionReason(q: Question, a: Analysis, story: string): string {
  const name = FIELD_NAME[q.field];
  if (q.options?.length) return `two ${q.field === 'when' ? 'times' : 'answers'}: ${q.options.map(short).join(' vs ')}`;
  if (q.field === 'urgency') return isEmergency(story) ? 'danger words in the story' : 'this kind of offence can still be going on';
  if (q.field === 'events') return `story is short (${story.trim().split(/\s+/).filter(Boolean).length} words)`;
  const t = a.trace?.[q.field];
  if (t?.unverified?.length) return `${name}: AI wrote "${t.unverified[0]}", not found in your words`;
  if (a.complaint.uncertain.includes(q.field) || t?.confidence === 'inferred') return `${name} is a guess`;
  if (!a.complaint[q.field].trim()) return `${name} is missing`;
  return a.mode === 'ai' ? `AI asked about ${name}` : `${name} needs checking`;
}

/** The words in the story that suggested an offence (the reader puts them in its reason as You said "…"). */
export const triggerWords = (o: Offence) => /“([^”]+)”/.exec(o.reason)?.[1] ?? null;

export const FALLBACK_TEXT: Record<Fallback, string> = {
  'no-key': 'no API key on the server',
  timeout: 'the AI took too long',
  'invalid-schema': 'the AI reply did not fit the schema',
  'off-topic': 'the story is not about an incident',
  error: 'the AI service returned an error',
  off: 'AI mode is turned off',
  offline: 'no internet connection',
};
