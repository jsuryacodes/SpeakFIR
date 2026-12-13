import { readAmounts } from './extract.ts';
import { parseCommand } from './handsfree.ts';
import type { Complaint, Field } from './schema.ts';

/**
 * The cyber-crime fast lane. It spots a cyber crime in the person's words and lays the details out in the order the
 * National Cyber Crime Reporting Portal (cybercrime.gov.in) asks for them. Rule-based and offline, like extract.ts:
 * every number, ID and link is copied from what the person said, never invented. SpeakFIR does not file anything.
 */

const word = (src: string, flags = 'iu') => new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])(?:${src})(?![\\p{L}\\p{M}\\p{N}])`, flags);
const uniq = <T>(list: T[]) => [...new Set(list)];
const digits = (s: string) => s.replace(/\D/g, '');
const rupees = (n: number) => `₹${new Intl.NumberFormat('en-IN').format(Math.round(n))}`;

/* ---------- detection ---------- */

/** Cyber fraud, whatever else was said. */
const STRONG = word(
  'otp|kyc|phishing|digital arrest|sim swap|upi (?:fraud|scam)|online (?:fraud|scam|thagi)|cyber ?(?:fraud|crime)|' +
    'fake (?:call|link|website|app|customer care)|loan app|clicked (?:on )?(?:a |the |that )?link|link (?:par|pe) click|' +
    'money (?:was |got )?(?:deducted|debited|cut)|(?:deducted|debited) from my|paise kat (?:gaye|gaya)|khate se paise|' +
    'ओटीपी|साइबर|पैसे कट गए|खाते से पैसे',
);
/** Being cheated is a cyber crime only when it happened over a phone or the internet. */
const TRICKED = word('cheat(?:ed|ing|er|s)?|fraud(?:ster|sters|ulent)?|scam(?:med|mer|mers)?|tricked|duped|dhokh?a|thagi|thag(?:a|i|e|ne)?|धोखा|धोखाधड़ी|ठगी|ठग(?:ा|ी|े|ने)?');
const ONLINE = word(
  'upi|online|internet|net ?banking|link|website|app|qr(?: code)?|screen ?shar(?:e|ed|ing)|anydesk|teamviewer|' +
    'paytm|phonepe|phone pe|google pay|gpay|g pay|bhim|e-?wallet|(?:credit|debit|atm) card|cvv|crypto(?:currency)?|bitcoin|' +
    'whatsapp|telegram|instagram|insta|facebook|sms|e-?mail|customer care|' +
    'call(?:ed)? me|got a call|received a call|call from|caller|call aay[ai]|phone aaya|bank account|' +
    'यूपीआई|लिंक|ऑनलाइन|कॉल|फोन आया|फ़ोन आया|व्हाट्सएप|वॉट्सऐप',
);
const HACKED = word('hack(?:ed|ing|er|ers)?|(?:account|profile|id|e-?mail|phone) (?:was |got |has been |is )?(?:compromised|taken over)|hack ho (?:gaya|gayi)|हैक');
const INTIMATE = word('nudes?|naked|obscene|morph(?:ed|ing)?|private (?:photos?|videos?|pictures?|pics?|images?)|intimate|video call|ashleel|अश्लील|नग्न');
const BLACKMAIL = word('blackmail(?:ed|ing|s)?|threat(?:en|ened|ening|s)?|extort(?:ed|ing|ion)?|viral|leak(?:ed|ing)?|dhamki|dhamka\\p{L}*|badnaam|ब्लैकमेल|धमकी|वायरल|बदनाम');
const SOCIAL = word(
  'online|internet|social media|whatsapp|telegram|instagram|insta|facebook|fb|snapchat|twitter|youtube|e-?mail|dating app|video call|website|' +
    'dms?|viral|leak(?:ed|ing)?|morph(?:ed|ing)?|posted|posting|upload(?:ed|ing)?|' +
    'व्हाट्सएप|वॉट्सऐप|इंस्टाग्राम|फेसबुक|ऑनलाइन|वायरल',
);
const ABUSE = word(
  'harass(?:es|ed|ing|ment)?|abus(?:e|es|ed|ing|ive)|bully(?:ing)?|bullied|troll(?:ed|ing|s)?|stalk(?:s|ed|ing|er)?|threat(?:en|ened|ening|s)?|' +
    'blackmail(?:ed|ing|s)?|vulgar|obscene|dirty (?:messages?|comments?|photos?|pictures?|videos?)|keeps? (?:messaging|calling|texting)|' +
    'defam(?:e|ed|ing|ation)|impersonat(?:e|ed|es|ing|ion)|fake (?:\\p{L}+ )?(?:profile|account|id)|pareshan|tang kar\\p{L}*|dhamki|gaali|' +
    'गाली|परेशान|धमकी|तंग',
);
const PAID = word('paid|sent|transferred|deducted|debited|bhej(?:e|a| diye| diya)|de diye|kat (?:gaye|gaya)|भेजे|भेज दिए|दे दिए|कट गए');

const FRAUD_KINDS: [RegExp, string][] = [
  [word('digital arrest'), 'digital arrest scam'],
  [word('upi|paytm|phonepe|phone pe|google pay|gpay|g pay|bhim|qr(?: code)?|यूपीआई'), 'UPI fraud'],
  [word('(?:credit|debit|atm) card|cvv|sim swap'), 'debit or credit card fraud'],
  [word('net ?banking|internet banking'), 'internet banking fraud'],
  [word('e-?wallet'), 'e-wallet fraud'],
  [word('otp|kyc|fake call|call(?:ed)? me|got a call|received a call|call from|caller|customer care|call aay[ai]|phone aaya|ओटीपी|कॉल'), 'fraud call (vishing)'],
  [word('link|website|phishing|लिंक'), 'fake link or website (phishing)'],
  [word('job|loan|investment|trading|crypto(?:currency)?|bitcoin'), 'online job, loan or investment fraud'],
];

export interface Cyber {
  /** A plain description of the kind of cyber crime. The portal's own list is the last word: the person picks the closest. */
  category: string;
  /** Money left the person's account: 1930 can try to freeze it, and the pack asks for the transaction. */
  money: boolean;
}

/** Whether the person's words (and the offences suggested for them) describe a cyber crime, and which kind. */
export function detectCyber(text: string, offences: { id: string }[] = []): Cyber | null {
  const fraud = STRONG.test(text) || ((TRICKED.test(text) || offences.some((o) => o.id === 'cheating')) && ONLINE.test(text));
  const money = fraud || (PAID.test(text) && readAmounts(text).length > 0);
  if (/sextortion/i.test(text) || (INTIMATE.test(text) && BLACKMAIL.test(text) && SOCIAL.test(text))) {
    return { category: 'Sextortion (blackmail with private photos or videos)', money };
  }
  if (fraud) return { category: `Online financial fraud – ${FRAUD_KINDS.find(([re]) => re.test(text))?.[1] ?? 'other'}`, money };
  if (HACKED.test(text)) return { category: 'Hacked account or identity theft', money };
  // Harassment counts as online only when the same sentence names where it happened.
  if (text.split(/(?<=[.!?।])\s+|\n+/).some((s) => ABUSE.test(s) && SOCIAL.test(s))) return { category: 'Online harassment, stalking or bullying', money };
  return null;
}

/* ---------- reading numbers, IDs and links ---------- */

const PHONE = /(?<![\d@])(?:\+?91[\s-]?|0)?([6-9]\d{4})[\s-]?(\d{5})(?![\d@])/g;
/** name@handle. With a dot after the @ it is an email address; without one it is a UPI ID. */
const AT = /(?<![\w.@-])([\w.-]{2,64})@([A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*)/g;
const LINK = /(?<![@\w.-])(?:https?:\/\/|www\.)[^\s<>"'“”‘’)\]]+/gi;
// A bare address ("sbi-kyc-update.in") counts only in lower case, so a missing space after a full stop ("gaya.In") is not a link.
const DOMAIN = /(?<![@\w.\/:-])(?:[a-z0-9-]+\.)+(?:com|in|net|org|info|xyz|online|site|app|io|co|me|link|live|top|shop|store|club|vip|cc|biz|ly|tech)(?![\w-])(?:\/[^\s<>"'“”‘’)\]]*)?/g;
const HANDLE = /(?<![\w@.\/-])@([A-Za-z0-9_][A-Za-z0-9_.]{1,28}[A-Za-z0-9_])/g;
const NAMED_HANDLE =
  /\b(instagram|insta|telegram|facebook|fb|snapchat|twitter|youtube)\s+(?:id|handle|account|profile|username|user ?name|page|channel)(?:\s+(is|named|called)\s+@?|\s*([:-])\s*@?|\s+(@))([A-Za-z0-9_][A-Za-z0-9_.]{1,28}[A-Za-z0-9_])/gi;
const PLATFORM_NAME: Record<string, string> = { insta: 'Instagram', fb: 'Facebook' };
const TXN = /(?<![\p{L}])(?:utr|rrn|transaction|txn|trxn|reference|ref)\.?\s*(?:id|no\.?|number|num|code)?\s*(?:is|was|:|#|-)?\s*(\d{4}[\s-]\d{4}[\s-]\d{4}|[A-Za-z0-9]{8,22})(?![A-Za-z0-9])/giu;
const BARE_12 = /(?<![\d@+])\d{12}(?!\d)/g;
const ACCOUNT = /(?<![\p{L}])(?:account|a\/c|acct?|khata|khaata|खाता|खाते)\.?\s*(?:no\.?|number|num|nambar|नंबर)?\s*(?:is|was|:|#|-|hai)?\s*(\d{9,18})(?!\d)/giu;

const BANKS: [RegExp, string][] = [
  [word('sbi|state bank(?: of india)?'), 'State Bank of India'],
  [word('hdfc'), 'HDFC Bank'],
  [word('icici'), 'ICICI Bank'],
  [word('axis'), 'Axis Bank'],
  [word('kotak'), 'Kotak Mahindra Bank'],
  [word('pnb|punjab national'), 'Punjab National Bank'],
  [word('bob|bank of baroda'), 'Bank of Baroda'],
  [word('canara'), 'Canara Bank'],
  [word('union bank'), 'Union Bank of India'],
  [word('indusind'), 'IndusInd Bank'],
  [word('yes bank'), 'Yes Bank'],
  [word('idfc'), 'IDFC First Bank'],
  [word('idbi'), 'IDBI Bank'],
  [word('federal bank'), 'Federal Bank'],
  [word('(?<!state |central |union )bank of india'), 'Bank of India'],
  [word('central bank'), 'Central Bank of India'],
  [word('indian bank'), 'Indian Bank'],
  [word('airtel payments?(?: bank)?'), 'Airtel Payments Bank'],
  [word('india post payments?(?: bank)?|ippb'), 'India Post Payments Bank'],
  [word('paytm'), 'Paytm'],
  [word('phonepe|phone pe'), 'PhonePe'],
  [word('google pay|gpay|g pay'), 'Google Pay'],
  [word('amazon pay'), 'Amazon Pay'],
  [word('bhim'), 'BHIM'],
  [word('mobikwik'), 'MobiKwik'],
];
const PLATFORMS: [RegExp, string][] = [
  [word('whatsapp|व्हाट्सएप|वॉट्सऐप'), 'WhatsApp'],
  [word('telegram'), 'Telegram'],
  [word('instagram|insta|इंस्टाग्राम'), 'Instagram'],
  [word('facebook|fb|फेसबुक'), 'Facebook'],
  [word('snapchat'), 'Snapchat'],
  [word('twitter'), 'X (Twitter)'],
  [word('youtube'), 'YouTube'],
  [word('call(?:s|ed|er|ing)?|phone aaya|कॉल|फोन आया|फ़ोन आया'), 'Phone call'],
  [word('sms|text message'), 'SMS'],
  [word('e-?mail'), 'Email'],
  [word('upi|paytm|phonepe|phone pe|google pay|gpay|g pay|bhim|qr(?: code)?|यूपीआई'), 'UPI app'],
  [word('net ?banking|internet banking'), 'Internet banking'],
  [word('link|website|लिंक'), 'Website or link'],
  [word('app'), 'Mobile app'],
];

export interface CyberDetails {
  phones: string[];
  upiIds: string[];
  emails: string[];
  urls: string[];
  accounts: string[];
  handles: string[];
  txnIds: string[];
  amounts: number[];
  banks: string[];
  platforms: string[];
}

const named = (list: [RegExp, string][], text: string) => list.filter(([re]) => re.test(text)).map(([, name]) => name);

/** Every phone number, UPI ID, link, account number, handle, transaction ID, amount, bank and platform in the text. */
export function cyberDetails(text: string): CyberDetails {
  const ats = [...text.matchAll(AT)];
  const upiIds = uniq(ats.filter((m) => !m[2].includes('.')).map((m) => m[0].toLowerCase()));
  const emails = uniq(ats.filter((m) => m[2].includes('.')).map((m) => m[0].toLowerCase()));
  const urls = uniq([...text.matchAll(LINK), ...text.matchAll(DOMAIN)].sort((a, b) => a.index - b.index).map((m) => m[0].replace(/[.,;:!?।]+$/u, '')));
  const accounts = uniq([...text.matchAll(ACCOUNT)].map((m) => m[1]));
  const phones = uniq([...text.matchAll(PHONE)].map((m) => `+91 ${m[1]} ${m[2]}`)).filter((p) => !accounts.includes(digits(p).slice(2)));
  const handles = uniq([
    ...[...text.matchAll(HANDLE)].map((m) => `@${m[1]}`),
    // After "is", only a name with a digit, dot or underscore is a handle: "Instagram account is hacked" has none.
    ...[...text.matchAll(NAMED_HANDLE)]
      .filter((m) => m[2]?.toLowerCase() !== 'is' || /[\d_.]/.test(m[5]))
      .map((m) => `${PLATFORM_NAME[m[1].toLowerCase()] ?? m[1][0].toUpperCase() + m[1].slice(1).toLowerCase()}: ${m[5]}`),
  ]).filter((h, _, all) => !(h.includes(': ') && all.includes(`@${h.split(': ')[1]}`)));
  const txnIds = uniq([
    ...[...text.matchAll(TXN)].map((m) => m[1].replace(/[\s-]/g, '').toUpperCase()).filter((id) => digits(id).length >= 6),
    // A bare 12-digit number is a UPI or IMPS reference, unless it is a phone number with 91 in front or an Aadhaar number.
    ...[...text.matchAll(BARE_12)].filter((m) => !/^91[6-9]/.test(m[0]) && !/aadh?aa?r|आधार/iu.test(text.slice(Math.max(0, m.index - 25), m.index))).map((m) => m[0]),
  ]).filter((id) => !accounts.includes(id));
  return { phones, upiIds, emails, urls, accounts, handles, txnIds, amounts: readAmounts(text), banks: named(BANKS, text), platforms: named(PLATFORMS, text) };
}

/* ---------- details the person adds by voice or by typing ---------- */

export type AskKey = 'txn' | 'bank' | 'upi';
/** The details SpeakFIR asks for when they are missing, in the order it asks. */
export const ASK_KEYS: AskKey[] = ['txn', 'bank', 'upi'];
export type CyberExtra = Partial<Record<AskKey, string>>;

/** "I don't know", "skip" or "no" in reply to a question about a missing detail. */
export function declined(text: string) {
  const cmd = parseCommand(text);
  return !text.trim() || cmd === 'skip' || cmd === 'no' || /don['’]?t (?:know|have|remember)|do not (?:know|have|remember)|not sure|no idea|nahi+n? (?:pata|hai|maloom)|pata nahi|maloom nahi|नहीं पता|पता नहीं|नहीं है|मालूम नहीं/iu.test(text);
}

/** A typed or spoken answer, tidied: "4123 4567 8901." is one transaction ID, "ramesh at okaxis" is a UPI ID. */
export function tidyExtra(key: AskKey, said: string) {
  const t = said.replace(/\s+/g, ' ').trim().replace(/[.!?।]+$/u, '');
  if (key === 'txn') {
    const joined = t.replace(/[\s-]/g, '').toUpperCase();
    return cyberDetails(`transaction id ${t}`).txnIds[0] ?? (/^[A-Z0-9]{8,22}$/.test(joined) && digits(joined).length >= 6 ? joined : t);
  }
  if (key === 'upi') {
    const at = t.replace(/\s+(?:at the rate(?: of)?|at)\s+/i, '@');
    if (at.includes('@')) return cyberDetails(at.replace(/\s/g, '')).upiIds[0] ?? at.replace(/\s/g, '').toLowerCase();
    return cyberDetails(t).phones[0] ?? t;
  }
  return named(BANKS, t).join(', ') || t;
}

/* ---------- the pack ---------- */

export interface PackField {
  id: string;
  label: string;
  value: string;
  missing: boolean;
  /** Set when SpeakFIR can ask for this detail. */
  ask?: AskKey;
}

export interface PackInput {
  cyber: Cyber;
  complaint: Complaint;
  /** The story in the person's own words. */
  story: string;
  /** Their answers to the follow-up questions. */
  said?: string[];
  extra?: CyberExtra;
}

/**
 * The cyber complaint, in the order the National Cyber Crime Reporting Portal asks: incident category, date and time,
 * platform, description, suspect details, transactions, evidence. Numbers and IDs come only from the offline reader.
 */
export function cyberPack({ cyber, complaint: c, story, said = [], extra = {} }: PackInput): PackField[] {
  // A detail still marked "Please check" (for example, an AI detail that is not in the person's words) is left out.
  const sure = (f: Field) => (c.uncertain.includes(f) ? '' : c[f].trim());
  const d = cyberDetails([story, ...said, sure('events'), sure('accused'), sure('property'), sure('evidence')].join('\n'));
  const own = digits(c.contact).slice(-10);
  const given = (k: AskKey) => (extra[k]?.trim() ? [tidyExtra(k, extra[k])] : []);
  const row = (id: string, label: string, values: string[] | string, ask?: AskKey): PackField => {
    const value = typeof values === 'string' ? values.trim() : uniq(values).join(', ');
    return { id, label, value, missing: !value, ...(ask ? { ask } : {}) };
  };
  const ids = [
    row('phones', 'Suspect phone numbers', d.phones.filter((p) => digits(p).slice(-10) !== own)),
    row('upi', 'Suspect UPI ID', [...d.upiIds, ...given('upi')], 'upi'),
    row('urls', 'Websites or links', d.urls),
    row('accounts', 'Suspect bank account numbers', d.accounts),
    row('handles', 'Suspect social media handles', d.handles),
    row('emails', 'Suspect email addresses', d.emails),
  ].filter((f) => !f.missing || (f.ask && cyber.money));
  const when = c.when.trim();
  return [
    row('category', 'Incident category', cyber.category),
    row('when', 'Date and time of incident', when),
    row('platform', 'Platform or medium', d.platforms),
    // The AI's wording is used only when the cross-check found nothing in it that the person did not say.
    row('description', 'Description of the incident', sure('events') || story.trim()),
    ...(sure('accused') ? [row('suspect', 'Suspect description', sure('accused'))] : []),
    ...(ids.some((f) => !f.missing) || cyber.money ? ids : [row('ids', 'Suspect phone number, profile link or ID', '')]),
    ...(cyber.money
      ? [
          row('amount', 'Amount lost', d.amounts.map(rupees)),
          row('txnWhen', 'Transaction date and time', when),
          row('txn', 'Transaction ID (UTR or reference number)', [...d.txnIds, ...given('txn')], 'txn'),
          row('bank', 'Bank or wallet', [...d.banks, ...given('bank')], 'bank'),
        ]
      : []),
    row('evidence', 'Evidence you have', sure('evidence')),
  ];
}

/** The whole pack as plain text, for "Copy all". */
export const packText = (fields: PackField[]) => fields.map((f) => `${f.label}: ${f.value || 'Not given'}`).join('\n\n');
