/**
 * The words that steer hands-free mode, in English, Hindi and Hinglish (plus "yes" in every app language). A command counts only when it is the whole
 * utterance (give or take "please" or "okay"), so an answer that merely contains "next" or "back" stays an answer.
 */
export type Command = 'skip' | 'repeat' | 'back' | 'stop' | 'yes' | 'no' | 'email' | 'download';

const PHRASES: Record<Command, string[]> = {
  skip: ['skip', 'skip this', 'skip it', 'skip this one', 'skip the question', 'next', 'next question', 'next one', 'agla', 'agla sawal', 'aage', 'aage badho', 'chhodo', 'अगला', 'अगला सवाल', 'आगे', 'आगे बढ़ो', 'छोड़ो', 'स्किप', 'नेक्स्ट'],
  repeat: ['repeat', 'repeat that', 'repeat the question', 'say that again', 'say it again', 'again', 'pardon', 'come again', 'dobara', 'phir se', 'fir se', 'phir se bolo', 'dobara bolo', 'दोबारा', 'फिर से', 'फिर से बोलो', 'दोबारा बोलो', 'रिपीट'],
  back: ['go back', 'back', 'previous', 'previous question', 'peeche', 'piche', 'peeche jao', 'pichla', 'pichhla', 'pichla sawal', 'पीछे', 'पीछे जाओ', 'पिछला', 'पिछला सवाल', 'गो बैक', 'बैक'],
  stop: ['stop', 'stop listening', 'pause', 'wait', 'hold on', 'ruko', 'ruk jao', 'bas', 'band karo', 'रुको', 'रुक जाओ', 'बस', 'बंद करो', 'स्टॉप', 'पॉज़'],
  yes: ['yes', 'yeah', 'yep', 'yes please', 'correct', 'its correct', 'that is correct', 'thats correct', 'it is correct', 'everything is correct', 'all correct', 'all good', 'yes its correct', 'yes everything is correct', 'yes correct', 'right', 'thats right', 'haan', 'han', 'haa', 'haan ji', 'ha ji', 'ji haan', 'haan sahi hai', 'sahi hai', 'sab sahi hai', 'theek hai', 'thik hai', 'हाँ', 'हां', 'हाँ जी', 'जी हाँ', 'सही है', 'सब सही है', 'ठीक है', 'येस', 'हो', 'होय', 'बरोबर आहे', 'हो बरोबर आहे', 'ஆம்', 'ஆமாம்', 'అవును', 'হ্যাঁ', 'ঠিক আছে', 'હા', 'બરાબર છે', 'ಹೌದು', 'അതെ', 'ഉവ്വ്', 'ਹਾਂ', 'ਹਾਂ ਜੀ', 'ਠੀਕ ਹੈ', 'ہاں', 'جی ہاں', 'ہاں جی', 'صحیح ہے'],
  no: ['no', 'nope', 'not correct', 'its not correct', 'wrong', 'nahi', 'nahin', 'galat', 'galat hai', 'नहीं', 'गलत', 'गलत है'],
  email: ['email the sp', 'email sp', 'email the s p', 'email s p', 'email the superintendent', 'email the superintendent of police', 'email', 'police refused', 'the police refused', 'sp ko email', 'sp ko email karo', 'एसपी को ईमेल', 'ईमेल द एसपी', 'ईमेल एसपी', 'एसपी को ईमेल करो', 'ईमेल'],
  download: ['download', 'download it', 'download the pdf', 'download pdf', 'pdf', 'the pdf', 'print', 'print it', 'save as pdf', 'डाउनलोड', 'पीडीएफ'],
};

/** Lower case, no punctuation, no filler at either end. */
export function normalize(text: string) {
  return text
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(?:(?:ok|okay|please|um|uh|so|and|ji)\s+)+/, '')
    .replace(/(?:\s+(?:please|ji|now|then))+$/, '');
}

const LOOKUP = new Map(Object.entries(PHRASES).flatMap(([cmd, list]) => list.map((p) => [normalize(p), cmd as Command])));

export function parseCommand(text: string): Command | null {
  return LOOKUP.get(normalize(text)) ?? null;
}

/** What to do after a silent turn: ask once more, then move on. Silence never means yes. */
export const onSilence = (tries: number): 'reask' | 'skip' => (tries < 1 ? 'reask' : 'skip');

export type Turn =
  | { action: 'answer'; text: string }
  | { action: 'skip' | 'repeat' | 'back' | 'stop' | 'reask' };

/**
 * One turn on the questions screen: what was heard after the question (empty when the person said nothing), and how
 * many silent turns came before on this question. Words that are not a steering command are the answer, "yes" and
 * "no" included.
 */
export function questionTurn(heard: string, tries: number): Turn {
  const text = heard.trim();
  if (!text) return { action: onSilence(tries) };
  const cmd = parseCommand(text);
  if (cmd === 'skip' || cmd === 'repeat' || cmd === 'back' || cmd === 'stop') return { action: cmd };
  return { action: 'answer', text };
}

/* ---------- the review screen: "Is everything correct?" ---------- */

/** Section ids, as in the complaint sheet. */
export type SectionId = 'complainant' | 'when' | 'place' | 'events' | 'accused' | 'witnesses' | 'property' | 'injuries' | 'evidence';

const SECTION_WORDS: [SectionId, string][] = [
  ['complainant', 'name|phone number|phone|mobile number|mobile|naam|मेरा नाम|नाम|फ़ोन|फोन'],
  ['when', 'date and time|the date|date|the time|time|when|tareekh|samay|waqt|तारीख|समय|वक्त'],
  ['place', 'the place|place|location|address|where|jagah|जगह'],
  ['events', 'what happened|the story|story|events|incident|kya hua|क्या हुआ'],
  ['accused', 'the accused|accused|suspects|suspect|the people|who did it|aaropi|आरोपी'],
  ['witnesses', 'witnesses|witness|gawah|गवाह'],
  ['property', 'property lost|property|what was taken|items|item|saaman|samaan|सामान'],
  ['injuries', 'injuries|injury|hurt|chot|चोट'],
  ['evidence', 'evidence|proof|saboot|सबूत'],
];
const SECTION_RE = new RegExp(
  `^(?:(?:please\\s+)?(?:change|correct|fix|update|edit)\\s+)?(?:(?:the|my)\\s+)?(${SECTION_WORDS.map(([, w]) => w).join('|')})(?![\\p{L}\\p{M}])(?:\\s+(?:to|is|was|were|are|should be|as|into|mein|में))?\\s*[:,-]?\\s*(.*)$`,
  'iu',
);

export type ReviewReply =
  | { kind: 'yes' }
  | { kind: 'edit'; section: SectionId; said: string }
  | { kind: 'which' }
  | { kind: 'command'; command: Command };

/** Reads the answer to "Is everything correct? Say yes, or tell me what to change." Only an explicit yes confirms. */
export function reviewReply(text: string): ReviewReply {
  const cmd = parseCommand(text);
  if (cmd === 'yes') return { kind: 'yes' };
  if (cmd === 'no') return { kind: 'which' };
  if (cmd) return { kind: 'command', command: cmd };
  const t = text.replace(/\s+/g, ' ').trim().replace(/^(?:no|nahi|nahin)\s*[,.]?\s+/i, '');
  const m = SECTION_RE.exec(t);
  if (m && m[2].trim()) {
    const word = m[1].toLowerCase();
    const hit = SECTION_WORDS.find(([, w]) => new RegExp(`^(?:${w})$`, 'iu').test(word));
    if (hit) return { kind: 'edit', section: hit[0], said: m[2].trim() };
  }
  return { kind: 'which' };
}

/** "SFIR-2026-482915" read out clearly: letters one by one, then the year, then the digits one by one. */
export function spokenRef(ref: string) {
  const [prefix, year, digits] = ref.split('-');
  return `${prefix.split('').join(' ')}, ${year}, ${(digits ?? '').split('').join(' ')}`;
}

/** A one-line summary of the story to read back: the first sentence, at most 20 words. */
export function storySummary(story: string) {
  const first = story.trim().split(/(?<=[.!?।])\s+/u)[0] ?? '';
  const words = first.split(/\s+/).filter(Boolean);
  const line = words.slice(0, 20).join(' ').replace(/[.!?।,;:]+$/u, '');
  return words.length > 20 ? `${line}…` : line;
}
