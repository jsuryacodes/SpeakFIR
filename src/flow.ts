/* The app's flow logic that does not need a browser: what is read back from storage. Tested in test/flow.test.ts. */
import type { Answer } from '../shared/extract.ts';
import { LANGS, type LangId } from '../shared/langs.ts';
import { FIELDS, type Field } from '../shared/schema.ts';

export type Edits = Partial<Record<Field, string>>;

/** The unfinished complaint kept on this device, so a reload or a closed tab loses nothing. */
export interface Draft {
  story: string;
  answers: Answer[];
  edits: Edits;
}

const isField = (v: unknown): v is Field => typeof v === 'string' && (FIELDS as readonly string[]).includes(v);
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/** Reads the saved draft. Anything damaged is dropped instead of breaking the app later. */
export function parseDraft(json: string | null): Draft | null {
  let d: unknown;
  try {
    d = JSON.parse(json ?? 'null');
  } catch {
    return null;
  }
  if (!isObj(d) || typeof d.story !== 'string' || !d.story.trim()) return null;
  const answers = (Array.isArray(d.answers) ? d.answers : []).flatMap((a): Answer[] =>
    isObj(a) && isField(a.field) && typeof a.text === 'string'
      ? [{ field: a.field, text: a.text, skipped: a.skipped === true, ...(typeof a.question === 'string' ? { question: a.question } : {}) }]
      : [],
  );
  const edits: Edits = {};
  if (isObj(d.edits)) for (const [f, v] of Object.entries(d.edits)) if (isField(f) && typeof v === 'string') edits[f] = v;
  return { story: d.story, answers, edits };
}

/** The language saved on this device, if it is one SpeakFIR offers. */
export const readLang = (v: string | null): LangId | null => LANGS.find((l) => l.id === v)?.id ?? null;
