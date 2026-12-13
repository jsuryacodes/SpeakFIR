import { ASK_KEYS, type CyberExtra } from '../shared/cyber.ts';
import { langById } from '../shared/langs.ts';
import { readComplaint, type Complaint } from '../shared/schema.ts';
import { fill, safe, type LangId } from './i18n.ts';
import { store } from './store.ts';
import { fingerprint } from '../shared/seal.ts';

/** One saved complaint, kept only in this browser's storage. */
export interface Saved {
  ref: string;
  createdAt: string;
  lang: LangId;
  complaint: Complaint;
  story: string;
  translation?: Block[];
  done?: string[];
  state?: string;
  /** Made in discreet mode: it lives in memory only and is not written to this device, unless it is saved for later. */
  discreet?: boolean;
  /** "Save for later": when the person chose to keep it, and the complaint's SHA-256 fingerprint at that moment. */
  later?: { at: string; hash: string };
  /** The person's answers to the follow-up questions, in their own words: the cyber complaint reads IDs and numbers from them. */
  answers?: string[];
  /** Details added for the cyber complaint: transaction ID, bank, UPI ID. */
  cyber?: CyberExtra;
}

export interface Block {
  id: string;
  label: string;
  text: string;
}

const KEY = 'speakfir:complaints';

const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : undefined);

/** Saved complaints from storage. Damaged entries are dropped, so one bad entry cannot break the app. */
export function parseSaved(json: string | null): Saved[] {
  let list: unknown;
  try {
    list = JSON.parse(json ?? '[]');
  } catch {
    return [];
  }
  if (!Array.isArray(list)) return [];
  const seen = new Set<string>();
  return list.flatMap((v): Saved[] => {
    const s = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
    const complaint = readComplaint(s.complaint);
    const { ref, createdAt } = s;
    const given = (s.cyber && typeof s.cyber === 'object' ? s.cyber : {}) as Record<string, unknown>;
    const cyber = Object.fromEntries(ASK_KEYS.flatMap((k) => (typeof given[k] === 'string' ? [[k, given[k]]] : []))) as CyberExtra;
    if (typeof ref !== 'string' || !ref || seen.has(ref) || !complaint) return [];
    if (typeof createdAt !== 'string' || Number.isNaN(Date.parse(createdAt))) return [];
    seen.add(ref);
    const translation = Array.isArray(s.translation)
      ? s.translation.flatMap((b) => {
          const o = (b && typeof b === 'object' ? b : {}) as Record<string, unknown>;
          return typeof o.id === 'string' && typeof o.label === 'string' && typeof o.text === 'string' ? [{ id: o.id, label: o.label, text: o.text }] : [];
        })
      : undefined;
    return [
      {
        ref,
        createdAt,
        lang: langById(String(s.lang)).id,
        complaint,
        story: typeof s.story === 'string' ? s.story : '',
        ...(translation?.length ? { translation } : {}),
        ...(strings(s.done) ? { done: strings(s.done) } : {}),
        ...(typeof s.state === 'string' ? { state: s.state } : {}),
        ...(strings(s.answers)?.length ? { answers: strings(s.answers) } : {}),
        ...(Object.keys(cyber).length ? { cyber } : {}),
        ...(s.discreet === true ? { discreet: true } : {}),
        ...(readLater(s.later) ? { later: readLater(s.later) } : {}),
      },
    ];
  });
}

export const loadSaved = () => parseSaved(store.get(KEY));
/** False when the browser would not keep the list (storage full or blocked). */
export const storeSaved = (list: Saved[]) => store.set(KEY, JSON.stringify(list.filter(isKept)));
/** On this device and in "My complaints": everything except a discreet-mode complaint that was not saved for later. */
export const isKept = (s: Saved) => !s.discreet || !!s.later;

function readLater(v: unknown): Saved['later'] {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  return typeof o.at === 'string' && !Number.isNaN(Date.parse(o.at)) && typeof o.hash === 'string' && /^[0-9a-f]{64}$/.test(o.hash) ? { at: o.at, hash: o.hash } : undefined;
}

/**
 * "Save for later": the time, and the same SHA-256 fingerprint the letter and its QR code carry (shared/seal.ts).
 * It is worked out on this device; nothing is sent anywhere.
 */
export async function laterRecord(saved: Pick<Saved, 'ref' | 'createdAt' | 'complaint'>, now = new Date()): Promise<NonNullable<Saved['later']>> {
  return { at: now.toISOString(), hash: await fingerprint(saved) };
}

/** SFIR-2026-482915: six digits, easy to read out at a police station in any language. */
export function newReference(now = new Date()) {
  const digits = Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => b % 10).join('');
  return `SFIR-${now.getFullYear()}-${digits}`;
}

/**
 * Saves a confirmed complaint. Confirming the same complaint again, after going back to fix something,
 * updates the saved one instead of adding a copy with a second reference number.
 */
export function saveComplaint(list: Saved[], data: Pick<Saved, 'lang' | 'complaint' | 'story' | 'discreet' | 'answers' | 'cyber'>, savedAs: string | null, now = new Date()) {
  const old = savedAs ? list.find((s) => s.ref === savedAs) : undefined;
  if (!old) {
    const record: Saved = { ref: newReference(now), createdAt: now.toISOString(), ...data };
    return { list: [record, ...list], ref: record.ref };
  }
  const same = old.lang === data.lang && JSON.stringify(old.complaint) === JSON.stringify(data.complaint);
  // A changed complaint needs a fresh translation, its next steps may differ, and its saved fingerprint no longer fits.
  const { translation: _t, done: _d, later: _l, ...kept } = old;
  const record: Saved = same ? { ...old, ...data } : { ...kept, ...data };
  return { list: list.map((s) => (s.ref === old.ref ? record : s)), ref: old.ref };
}

export const timestamp = (iso: string) =>
  `${new Intl.DateTimeFormat('en-IN', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Asia/Kolkata' }).format(new Date(iso))} IST`;

const line = (label: string, text: string) => ({ label, text: text.trim() || 'Not given.' });

/**
 * The complaint as a formal letter, the way an application is written for a police station.
 * The same blocks are sent for translation, so the translated page has the same shape.
 */
export function letterBlocks(c: Complaint, saved: Pick<Saved, 'ref' | 'createdAt'>): Block[] {
  const main = c.offences[0]?.title.toLowerCase();
  const subject = [
    `Complaint about ${main ? main : 'an incident'}`,
    c.when && !c.when.startsWith('Around') ? `on ${c.when.split(',').slice(0, 2).join(',')}` : '',
    c.place ? c.place.charAt(0).toLowerCase() + c.place.slice(1) : '',
  ]
    .filter(Boolean)
    .join(' ');
  const blocks: Block[] = [
    { id: 'to', label: 'To', text: 'The Officer in Charge,\n____________________ Police Station' },
    { id: 'subject', label: 'Subject', text: subject },
    { id: 'greeting', label: '', text: 'Sir or Madam,' },
    {
      id: 'intro',
      label: '',
      text: `I, ${c.name.trim() || '____________________'}, wish to give the following information about an incident, and request you to register an FIR.`,
    },
    { id: 'when', ...line('Date and time', c.when) },
    { id: 'place', ...line('Place', c.place) },
    { id: 'events', ...line('What happened', c.events) },
  ];
  if (c.urgency.trim()) blocks.push({ id: 'urgency', ...line('Safety now', c.urgency) });
  blocks.push(
    { id: 'accused', ...line('Accused', c.accused) },
    { id: 'witnesses', ...line('Witnesses', c.witnesses) },
    { id: 'property', ...line('Property lost', c.property) },
    { id: 'injuries', ...line('Injuries', c.injuries) },
    { id: 'evidence', ...line('Evidence', c.evidence) },
    {
      id: 'offences',
      label: 'Suggested sections – for the police to confirm',
      text: c.offences.length
        ? c.offences.map((o) => `${o.title} (${o.section}): ${o.reason}`).join('\n')
        : 'None suggested. The police will decide which sections apply.',
    },
    {
      id: 'request',
      label: '',
      text: 'I request you to register an FIR and investigate. Please give me a free copy of the FIR, as provided in section 173(2) of the Bharatiya Nagarik Suraksha Sanhita, 2023.',
    },
    {
      id: 'sign',
      label: 'Signature or left thumb impression of the complainant',
      text: `\n\nName: ${c.name.trim() || '____________________'}\nPhone: ${c.contact.trim() || '____________________'}\nDate: ____________________`,
    },
    {
      id: 'footer',
      label: '',
      text: `Prepared with SpeakFIR on ${timestamp(saved.createdAt)}. Reference: ${saved.ref}. SpeakFIR prepared this information. It is not an FIR and it is not legal advice. The police register the FIR.`,
    },
  );
  return blocks;
}

/** The letter as plain text, for sharing or copying. */
export const letterText = (blocks: Block[]) => blocks.map((b) => (b.label ? `${b.label}: ${b.text}` : b.text)).join('\n\n');

/** What "Share with someone I trust" sends: a short summary, then the whole complaint, and its fingerprint when there is one. */
export function shareText(saved: Pick<Saved, 'ref' | 'createdAt' | 'complaint'>, fingerprint?: string) {
  const blocks = letterBlocks(saved.complaint, saved);
  const subject = blocks.find((b) => b.id === 'subject')?.text ?? '';
  return [
    safe.shareIntro,
    fill(safe.shareSummary, { s: subject, r: saved.ref, t: timestamp(saved.createdAt) }),
    letterText(blocks),
    ...(fingerprint ? [fill(safe.shareFingerprint, { h: fingerprint })] : []),
  ].join('\n\n');
}
