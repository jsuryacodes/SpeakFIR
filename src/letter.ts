import type { Complaint } from '../shared/schema.ts';
import type { LangId } from './i18n.ts';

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
}

export interface Block {
  id: string;
  label: string;
  text: string;
}

const KEY = 'speakfir:complaints';

export const loadSaved = (): Saved[] => {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
};
export const storeSaved = (list: Saved[]) => localStorage.setItem(KEY, JSON.stringify(list));

/** SFIR-2026-482915: six digits, easy to read out at a police station in any language. */
export function newReference(now = new Date()) {
  const digits = Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => b % 10).join('');
  return `SFIR-${now.getFullYear()}-${digits}`;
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
