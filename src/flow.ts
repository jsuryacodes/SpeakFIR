/* The app's flow logic that does not need a browser: history entries and what is read back from storage. Tested in test/flow.test.ts. */
import type { Answer } from '../shared/extract.ts';
import { LANGS, type LangId } from '../shared/langs.ts';
import { FIELDS, readComplaint, type Analysis, type Field, type Question } from '../shared/schema.ts';

export type Edits = Partial<Record<Field, string>>;
export type ScreenId = 'start' | 'story' | 'questions' | 'review' | 'confirm' | 'complaints';
const SCREENS: ScreenId[] = ['start', 'story', 'questions', 'review', 'confirm', 'complaints'];
/** The steps that belong to one complaint while it is being written. */
export const FLOW_SCREENS: ScreenId[] = ['story', 'questions', 'review'];

/**
 * One browser history entry. `flow` ties the story, questions and review screens to the complaint they belong to,
 * so Back cannot show one complaint's step with another complaint's data. `ref` names the saved complaint on confirm.
 */
export interface Entry {
  screen: ScreenId;
  flow?: string;
  ref?: string;
}

/** AI mode: the server's reading of the story. `final` once it has merged every answer. */
export interface Remote {
  analysis: Analysis;
  final: boolean;
}

/** The unfinished complaint kept on this device, so a reload or a closed tab loses nothing. */
export interface Draft {
  story: string;
  answers: Answer[];
  edits: Edits;
  /** The history entries of this complaint carry the same id. */
  flow: string;
  remote?: Remote;
  /** Set once the complaint was saved: confirming it again updates that saved complaint. */
  savedAs?: string;
}

const isField = (v: unknown): v is Field => typeof v === 'string' && (FIELDS as readonly string[]).includes(v);
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

export const newFlowId = () => Math.random().toString(36).slice(2, 10);

/** A history entry written by SpeakFIR, or null (for example the entry a #main link adds). */
export function readEntry(v: unknown): Entry | null {
  if (!isObj(v) || !SCREENS.includes(v.screen as ScreenId)) return null;
  return {
    screen: v.screen as ScreenId,
    ...(typeof v.flow === 'string' ? { flow: v.flow } : {}),
    ...(typeof v.ref === 'string' ? { ref: v.ref } : {}),
  };
}

/**
 * The screen to show for a history entry, given what is in memory now. Back, Forward and reload can land on
 * an entry whose data is gone: a step of an earlier complaint, a deleted complaint, or questions before any story.
 */
export function resolveEntry(e: Entry, now: { flow: string; hasStory: boolean; hasRef: (ref: string) => boolean }): Entry {
  switch (e.screen) {
    case 'story':
    case 'questions':
    case 'review':
      if (e.flow !== now.flow) return { screen: 'start' };
      return e.screen === 'story' || now.hasStory ? e : { screen: 'story', flow: now.flow };
    case 'confirm':
      return e.ref && now.hasRef(e.ref) ? e : { screen: 'complaints' };
    default:
      return e;
  }
}

function readRemote(v: unknown): Remote | undefined {
  if (!isObj(v) || typeof v.final !== 'boolean' || !isObj(v.analysis)) return undefined;
  const a = v.analysis;
  const complaint = readComplaint(a.complaint);
  if (!complaint) return undefined;
  const questions = (Array.isArray(a.questions) ? a.questions : []).flatMap((q): Question[] =>
    isObj(q) && isField(q.field)
      ? [
          {
            field: q.field,
            ...(typeof q.text === 'string' ? { text: q.text } : {}),
            ...(Array.isArray(q.options) && q.options.length === 2 && q.options.every((o) => typeof o === 'string') ? { options: q.options as string[] } : {}),
          },
        ]
      : [],
  );
  return { analysis: { mode: 'ai', complaint, questions, emergency: a.emergency === true }, final: v.final };
}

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
  const remote = readRemote(d.remote);
  return {
    story: d.story,
    answers,
    edits,
    flow: typeof d.flow === 'string' ? d.flow : '',
    ...(remote ? { remote } : {}),
    ...(typeof d.savedAs === 'string' ? { savedAs: d.savedAs } : {}),
  };
}

/** The language saved on this device, if it is one SpeakFIR offers. */
export const readLang = (v: string | null): LangId | null => LANGS.find((l) => l.id === v)?.id ?? null;

/**
 * The 112 card after "I'm safe": it comes back only when there are more danger phrases than when the person
 * said they were safe. Deleted phrases lower that mark, so new ones written in their place still count.
 */
export const alertStep = (danger: number, safeAt: number) => ({ raise: danger > safeAt, safeAt: Math.min(safeAt, danger) });
