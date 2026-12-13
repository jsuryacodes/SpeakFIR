import type { Analysis } from '../schema.ts';
import data from './stories.json' with { type: 'json' };

export type Labelled = 'name' | 'contact' | 'when' | 'place' | 'accused' | 'witnesses' | 'property' | 'injuries' | 'evidence' | 'urgency' | 'offence';
export interface Story {
  id: string;
  lang: string;
  story: string;
  expect: Partial<Record<Labelled, string[]>>;
}
export const STORIES = data.stories as Story[];
export const LABELLED: Labelled[] = ['name', 'contact', 'when', 'place', 'accused', 'witnesses', 'property', 'injuries', 'evidence', 'urgency', 'offence'];

/** Lowercase letters and digits only, so "₹15,000" matches "15000" and "9:00 PM" matches "9 00 pm". */
const norm = (s: string) => s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, '');

const valueOf = (a: Analysis, f: Labelled) => (f === 'offence' ? a.complaint.offences.map((o) => o.section).join(' ') : a.complaint[f]);

/** One labelled check: right when the output contains any of the accepted answers. */
export const isRight = (a: Analysis, f: Labelled, accepted: string[]) => {
  const out = norm(valueOf(a, f));
  return !!out && accepted.some((x) => out.includes(norm(x)));
};

export interface Tally {
  right: number;
  total: number;
}
export interface Score {
  overall: Tally;
  byField: Partial<Record<Labelled, Tally>>;
  byLang: Record<string, Tally>;
  /** Story id and field of every miss, to look at. */
  misses: { id: string; field: Labelled }[];
}

/** Scores readings of the stories, given in the same order as STORIES (a missing reading counts as wrong). */
export function score(readings: (Analysis | null)[], stories = STORIES): Score {
  const s: Score = { overall: { right: 0, total: 0 }, byField: {}, byLang: {}, misses: [] };
  stories.forEach((story, i) => {
    for (const f of LABELLED) {
      const accepted = story.expect[f];
      if (!accepted) continue;
      const ok = !!readings[i] && isRight(readings[i]!, f, accepted);
      for (const t of [s.overall, (s.byField[f] ??= { right: 0, total: 0 }), (s.byLang[story.lang] ??= { right: 0, total: 0 })]) {
        t.total++;
        if (ok) t.right++;
      }
      if (!ok) s.misses.push({ id: story.id, field: f });
    }
  });
  return s;
}

export const pct = (t?: Tally) => (t && t.total ? Math.round((100 * t.right) / t.total) : 0);
