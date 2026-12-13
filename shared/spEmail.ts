import type { Complaint } from './schema.ts';

/**
 * The email to the Superintendent of Police (or DCP) when a police station refuses to register an FIR.
 * Legal references come only from docs/LEGAL_NOTES.md: BNSS 173(2), 173(4) and 175(3). Nothing else is cited.
 */
export interface Refusal {
  station: string;
  /** Date of the visit, as the person said or typed it. */
  date: string;
  /** Time of the visit; optional. */
  time?: string;
  officer?: string;
  /** What the police said; optional. */
  said?: string;
}

export interface SpEmailInput {
  refusal: Refusal;
  complaint?: Complaint;
  /** The complainant's own words, kept as they are. */
  story?: string;
  ref?: string;
}

const BLANK = '____________________';
const clean = (s: string | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();

/** "Koramangala" becomes "Koramangala Police Station"; "Sector 18 thana" stays as it is. */
export function stationName(raw: string) {
  const s = clean(raw);
  if (!s) return '';
  return /\b(police|station|thana|ps|chowki|kotwali)\b/i.test(s) ? s : `${s} Police Station`;
}

export function spEmail({ refusal, complaint: c, story, ref }: SpEmailInput) {
  const station = stationName(refusal.station) || `${BLANK} Police Station`;
  const date = clean(refusal.date) || BLANK;
  const time = clean(refusal.time);
  const officer = clean(refusal.officer);
  const said = clean(refusal.said);
  const name = clean(c?.name) || BLANK;
  const words = (story ?? '').trim();

  const subject = `Request to register FIR – refused at ${station} on ${date}`;

  const incident: string[] = [];
  if (c && clean(c.when)) incident.push(`Date and time: ${clean(c.when)}`);
  if (c && clean(c.place)) incident.push(`Place: ${clean(c.place)}`);
  if (c && clean(c.accused)) incident.push(`Accused: ${clean(c.accused)}`);
  if (words) incident.push('What happened, in my own words:', `"${words}"`);
  else if (c && clean(c.events)) incident.push(`What happened: ${clean(c.events)}`);
  else incident.push('[Please write here, briefly, what happened, when and where.]');

  const refusalLines = [
    `On ${date}${time ? ` at ${time}` : ''}, I went to ${station} to give this information and asked them to register an FIR. They refused to record it.`,
    `Officer: ${officer || 'Name not known.'}`,
  ];
  if (said) refusalLines.push(`What I was told: ${said}`);

  const sign = [`Yours faithfully,`, name];
  if (c && clean(c.contact)) sign.push(`Phone: ${clean(c.contact)}`);
  if (ref) sign.push(`Reference: ${ref} (prepared with SpeakFIR)`);

  const body = [
    'To,',
    'The Superintendent of Police / Deputy Commissioner of Police,',
    `${BLANK} (district)`,
    '',
    'Sir or Madam,',
    '',
    `I, ${name}, am writing under section 173(4) of the Bharatiya Nagarik Suraksha Sanhita, 2023 (BNSS). ${station} refused to record my information about a cognizable offence. The substance of that information is below.`,
    '',
    '1. The incident',
    ...incident,
    '',
    '2. The refusal',
    ...refusalLines,
    '',
    '3. My request',
    `Please register the FIR, or direct the officer in charge of ${station} to register it, and have the case investigated. Please also make sure I get a free copy of the FIR, as section 173(2) of the BNSS provides.`,
    '',
    '4. Copy to the Magistrate',
    'If the FIR is not registered, I may apply to the Magistrate under section 175(3) of the BNSS, with an affidavit, and a copy of this email may go with that application.',
    '',
    ...sign,
  ].join('\n');

  return { subject, body };
}

/** A mailto: link with no recipient, so the person adds their district SP's address. Line breaks become CRLF (RFC 6068). */
export const mailto = (subject: string, body: string) =>
  `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body.replace(/\r?\n/g, '\r\n'))}`;
