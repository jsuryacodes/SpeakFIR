import { OFFENCES, detectOffences } from './offences.ts';
import { FIELDS, emptyComplaint, type Analysis, type Complaint, type Field, type Question, type Trace } from './schema.ts';

/**
 * Basic mode: a rule-based reader for English, Hinglish (romanised Hindi) and some Hindi in Devanagari.
 * It never invents facts. When it is not sure, the field is marked "Please check".
 */

export interface Answer {
  field: Field;
  text: string;
  skipped?: boolean;
  /** The question as it was shown, so AI mode knows what was asked. */
  question?: string;
}

/* ---------- helpers ---------- */

const w = (src: string, flags = 'giu') => new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])(?:${src})(?![\\p{L}\\p{M}\\p{N}])`, flags);
const clean = (s: string) => s.replace(/\s+/g, ' ').trim();
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const sentence = (s: string) => {
  const t = cap(clean(s));
  return t && !/[.!?।؟]$/.test(t) ? `${t}.` : t;
};
const rupees = (n: number) => `₹${new Intl.NumberFormat('en-IN').format(Math.round(n))}`;
type Span = [number, number];
/** Every place the patterns match in the text, merged where they overlap. */
const spansOf = (text: string, ...res: RegExp[]): Span[] =>
  merge(res.flatMap((re) => [...text.matchAll(new RegExp(re.source, re.flags.includes('g') ? re.flags : `${re.flags}g`))].map((m): Span => [m.index, m.index + m[0].length])));
const merge = (spans: Span[]) =>
  spans
    .filter(([a, b]) => b > a)
    .sort((x, y) => x[0] - y[0])
    .reduce<Span[]>((out, s) => {
      const last = out.at(-1);
      if (last && s[0] <= last[1]) last[1] = Math.max(last[1], s[1]);
      else out.push([...s]);
      return out;
    }, []);
/** Splits text into short clauses, so a matching clause can be quoted on its own. */
const clauses = (text: string) =>
  text
    .split(/(?<=[.!?।؟])\s+|\n+|,\s+(?=(?:and|then|but|phir|aur|lekin|और|फिर|लेकिन)\s)/iu)
    .map(clean)
    .filter(Boolean);
const quoteMatching = (text: string, re: RegExp, max = 2) =>
  clauses(text)
    .filter((c) => {
      re.lastIndex = 0;
      return re.test(c);
    })
    .slice(0, max)
    .map(sentence)
    .join(' ');

const NUMBER_WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
  fifteen: 15, twenty: 20, thirty: 30, forty: 40, fifty: 50,
  ek: 1, do: 2, teen: 3, char: 4, chaar: 4, paanch: 5, panch: 5, chhe: 6, chhah: 6, chheh: 6, saat: 7, aath: 8, nau: 9, das: 10,
  gyarah: 11, barah: 12, pandrah: 15, bees: 20, pachees: 25, tees: 30, chalis: 40, pachas: 50, pachaas: 50,
  'एक': 1, 'दो': 2, 'तीन': 3, 'चार': 4, 'पाँच': 5, 'पांच': 5, 'छह': 6, 'छः': 6, 'सात': 7, 'आठ': 8, 'नौ': 9, 'दस': 10,
  'ग्यारह': 11, 'बारह': 12, 'पंद्रह': 15, 'बीस': 20, 'पच्चीस': 25, 'तीस': 30, 'चालीस': 40, 'पचास': 50,
  dedh: 1.5, 'डेढ़': 1.5, dhai: 2.5, 'ढाई': 2.5,
};
const NUM = `\\d+(?:[.,]\\d+)*|${Object.keys(NUMBER_WORDS).join('|')}`;
const NUM_WORDS = Object.keys(NUMBER_WORDS).join('|');
const toNumber = (s: string) => {
  const k = s.toLowerCase();
  if (k in NUMBER_WORDS) return NUMBER_WORDS[k];
  // Devanagari digits ०-९ count too.
  const digits = k.replace(/[०-९]/g, (d) => String('०१२३४५६७८९'.indexOf(d)));
  return Number(digits.replace(/,/g, ''));
};

/* ---------- emergency ---------- */

const EMERGENCY = w(
  'right now|happening now|following me|is following|bachao|bacha lo|help me|save me|he is here|they are here|is still here|outside my (?:door|house|room)|' +
    'chasing me|abhi(?! tak| bhi| bhee)|बचाओ|बचा लो|मदद करो|अभी(?! तक| भी)|पीछा कर रहा है',
  'iu',
);
const EMERGENCY_ALL = new RegExp(EMERGENCY.source, 'giu');
/** "right now" and "abhi" only say when: in "I am safe right now" they are not danger. */
const ONLY_TIME = /^(?:right now|abhi|अभी)$/iu;
/** How many danger phrases a text contains; a rising count means new danger words were said. */
export const emergencyCount = (text: string) =>
  clauses(text).reduce((n, c) => {
    const hits = c.match(EMERGENCY_ALL) ?? [];
    return n + (SAFE_NOW.test(c) ? hits.filter((h) => !ONLY_TIME.test(h)).length : hits.length);
  }, 0);
export const isEmergency = (text: string) => emergencyCount(text) > 0;

/* ---------- date and time ---------- */

const MONTHS: [RegExp, number][] = [
  [/^jan|^जनवरी/, 0], [/^feb|^farvar|^फरवरी|^फ़रवरी/, 1], [/^mar|^मार्च/, 2], [/^apr|^अप्रैल/, 3], [/^may|^mai$|^मई/, 4],
  [/^jun|^joon|^जून/, 5], [/^jul|^julai|^जुलाई/, 6], [/^aug|^agast|^अगस्त/, 7], [/^sep|^sitam|^सितंबर|^सितम्बर/, 8],
  [/^oct|^aktu|^अक्टूबर/, 9], [/^nov|^navam|^नवंबर|^नवम्बर/, 10], [/^dec|^disam|^दिसंबर|^दिसम्बर/, 11],
];
const MONTH = 'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|janvari|farvari|agast|sitambar|aktubar|navambar|disambar|जनवरी|फरवरी|फ़रवरी|मार्च|अप्रैल|मई|जून|जुलाई|अगस्त|सितंबर|सितम्बर|अक्टूबर|नवंबर|नवम्बर|दिसंबर|दिसम्बर';
const monthIndex = (s: string) => MONTHS.find(([re]) => re.test(s.toLowerCase()))?.[1] ?? -1;
const WEEKDAYS: [RegExp, number][] = [
  [/^(sun|ravivar|raviwar|itwar|रविवार|इतवार)/i, 0], [/^(mon|somvaa?r|सोमवार)/i, 1], [/^(tue|mangalvaa?r|मंगलवार)/i, 2],
  [/^(wed|budhvaa?r|बुधवार)/i, 3], [/^(thu|guruvaa?r|brihaspativaa?r|गुरुवार|बृहस्पतिवार)/i, 4], [/^(fri|shukravaa?r|शुक्रवार)/i, 5],
  [/^(sat|shanivaa?r|शनिवार)/i, 6],
];
const WEEKDAY = 'sunday|monday|tuesday|wednesday|thursday|friday|saturday|ravivaa?r|raviwar|itwar|somvaa?r|mangalvaa?r|budhvaa?r|guruvaa?r|brihaspativaa?r|shukravaa?r|shanivaa?r|रविवार|इतवार|सोमवार|मंगलवार|बुधवार|गुरुवार|बृहस्पतिवार|शुक्रवार|शनिवार';

/** Today's date in India, whatever the clock of the machine running this. */
const indiaDate = (now: Date, minusDays = 0) => {
  const d = new Date(now.getTime() + 330 * 60_000);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - minusDays));
};
const formatDate = (d: Date) =>
  new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(d);
const formatTime = (h: number, m: number) => {
  const hh = ((h + 11) % 12) + 1;
  return `${hh}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};

interface When {
  dates: string[];
  times: string[];
  part?: string;
  /** The words the date and time were read from. */
  spans: Span[];
  /** The date was worked out from "yesterday", "2 din pehle" or a weekday, not said outright. */
  worked: boolean;
}

/** Dates written out in full: "12 November", "November 12, 2026", "12/11/2026". */
function explicitDates(lower: string, now: Date, spans: Span[] = []) {
  const dates: string[] = [];
  const addDate = (m: RegExpMatchArray, day: number, month: number, year?: number) => {
    if (month < 0 || month > 11 || day < 1 || day > 31) return;
    const t = indiaDate(now);
    let y = year ? (year < 100 ? 2000 + year : year) : t.getUTCFullYear();
    let d = new Date(Date.UTC(y, month, day));
    if (!year && d > t) d = new Date(Date.UTC(--y, month, day));
    const f = formatDate(d);
    if (!dates.includes(f)) dates.push(f);
    spans.push([m.index!, m.index! + m[0].length]);
  };
  for (const m of lower.matchAll(w(`(\\d{1,2})(?:st|nd|rd|th)? (?:of )?(${MONTH})(?:,? (\\d{4}))?`))) addDate(m, +m[1], monthIndex(m[2]), m[3] ? +m[3] : undefined);
  for (const m of lower.matchAll(w(`(${MONTH}) (\\d{1,2})(?:st|nd|rd|th)?(?:,? (\\d{4}))?`))) addDate(m, +m[2], monthIndex(m[1]), m[3] ? +m[3] : undefined);
  for (const m of lower.matchAll(w('(\\d{1,2})[/.-](\\d{1,2})[/.-](\\d{2,4})'))) addDate(m, +m[1], +m[2] - 1, +m[3]);
  return dates;
}

const DAY_PART: [RegExp, string, 'am' | 'pm' | 'late' | 'noon'][] = [
  [w('early morning|morning|subah|savere|सुबह|सवेरे', 'iu'), 'in the morning', 'am'],
  [w('afternoon|dopahar|dopeher|दोपहर', 'iu'), 'in the afternoon', 'noon'],
  [w('evening|shaam|sham|शाम', 'iu'), 'in the evening', 'pm'],
  [w('midnight|aadhi raat|आधी रात', 'iu'), 'around midnight', 'late'],
  [w('night|tonight|raat|रात', 'iu'), 'at night', 'late'],
];

function readWhen(text: string, now: Date): When {
  const dates = new Set<string>();
  const times = new Set<string>();
  const spans: Span[] = [];
  const at = (m: RegExpMatchArray) => spans.push([m.index!, m.index! + m[0].length]);
  // Lower case keeps every character's position for the scripts SpeakFIR reads, so spans point into `text`.
  const lower = text.toLowerCase();

  const rel: [RegExp, number][] = [
    [w('day before yesterday|parso|parson|परसों'), 2],
    [w('yesterday|last night|kal raat|kal sham|kal shaam|kal subah|गुजरी रात|कल रात|कल शाम|कल सुबह'), 1],
    [w('kal|कल'), 1], // In a complaint about the past, "kal" means yesterday.
    [w('today|this morning|this afternoon|this evening|tonight|aaj|आज'), 0],
  ];
  for (const [re, minus] of rel) {
    const m = re.exec(lower);
    if (m) {
      at(m);
      dates.add(formatDate(indiaDate(now, minus)));
      if (minus) break;
    }
  }
  for (const m of lower.matchAll(w(`(${NUM}) (?:days?|din|दिन) (?:ago|back|pehle|pahle|पहले)`))) {
    const n = toNumber(m[1]);
    if (n > 0 && n < 400) {
      at(m);
      dates.add(formatDate(indiaDate(now, Math.round(n))));
    }
  }
  for (const m of lower.matchAll(w(`(?:last |pichhle |पिछले )?(${WEEKDAY})(?: ko| को)?`))) {
    const target = WEEKDAYS.find(([re]) => re.test(m[1]))?.[1];
    if (target === undefined) continue;
    at(m);
    const today = indiaDate(now).getUTCDay();
    // Said on the same weekday, it means last week: people say "today" for today.
    dates.add(formatDate(indiaDate(now, (today - target + 7) % 7 || 7)));
  }
  const worked = dates.size > 0;
  const explicit = explicitDates(lower, now, spans);
  for (const d of explicit) dates.add(d);

  // Times: 9 pm, 9:30 pm, 21:30, 9 baje, saade 9 baje, raat 2 baje.
  let part: When['part'];
  let partKind: 'am' | 'pm' | 'late' | 'noon' | undefined;
  for (const [re, label, kind] of DAY_PART) {
    const m = re.exec(lower);
    if (m) {
      at(m);
      part = label;
      partKind = kind;
      break;
    }
  }
  const withPart = (h: number) => {
    if (h > 12 || partKind === undefined) return h;
    if (partKind === 'am') return h === 12 ? 0 : h;
    if (partKind === 'noon') return h < 6 || h === 12 ? (h === 12 ? 12 : h + 12) : h;
    if (partKind === 'pm') return h === 12 ? 12 : h + 12;
    return h === 12 ? 0 : h <= 4 ? h : h + 12; // late night: 1 to 4 is after midnight
  };
  const ranges = [...lower.matchAll(w(`between (\\d{1,2})(?:[:.](\\d{2}))? ?(am|pm|a\\.m\\.|p\\.m\\.)? and (\\d{1,2})(?:[:.](\\d{2}))? ?(am|pm|a\\.m\\.|p\\.m\\.)`))];
  for (const m of ranges) {
    at(m);
    const mer = m[6].startsWith('p') ? 12 : 0;
    const h1 = (+m[1] % 12) + (m[3] ? (m[3].startsWith('p') ? 12 : 0) : mer);
    const h2 = (+m[4] % 12) + mer;
    times.add(`between ${formatTime(h1, +(m[2] ?? 0))} and ${formatTime(h2, +(m[5] ?? 0))}`);
  }
  // The range is blanked out with as many spaces, so later matches keep their positions.
  const rest = ranges.length ? lower.replace(ranges[0][0], ' '.repeat(ranges[0][0].length)) : lower;
  for (const m of rest.matchAll(w('(\\d{1,2})(?:[:.](\\d{2}))? ?(am|pm|a\\.m\\.|p\\.m\\.)'))) {
    const h = (+m[1] % 12) + (m[3].startsWith('p') ? 12 : 0);
    if (+m[1] <= 12) {
      at(m);
      times.add(formatTime(h, +(m[2] ?? 0)));
    }
  }
  for (const m of rest.matchAll(w('([01]?\\d|2[0-3]):([0-5]\\d)(?! ?(?:am|pm|a\\.m|p\\.m))'))) {
    at(m);
    times.add(formatTime(withPart(+m[1]), +m[2]));
  }
  for (const m of rest.matchAll(w(`(saa?dh?e|sadhe|saade|sava|sawa|paune|पौने|साढ़े|सवा)? ?(${NUM}) ?(?:baje|bje|बजे|o'?clock)`))) {
    let h = toNumber(m[2]);
    let min = 0;
    const q = m[1] ?? '';
    if (/^(saa?dh?e|sadhe|saade|साढ़े)$/.test(q)) min = 30;
    else if (/^(sava|sawa|सवा)$/.test(q)) min = 15;
    else if (/^(paune|पौने)$/.test(q)) {
      h -= 1;
      min = 45;
    } else if (h % 1) {
      min = 30; // dedh = 1:30, dhai = 2:30
      h = Math.floor(h);
    }
    if (h >= 0 && h <= 24) {
      at(m);
      times.add(formatTime(withPart(h) % 24, min));
    }
  }
  return { dates: [...dates], times: [...times], part, spans: merge(spans), worked: worked && !explicit.length };
}

const describeWhen = (when: When, d = when.dates[0], t = when.times[0]) => {
  if (d && t) return `${d}, ${t.startsWith('between') ? t : `around ${t}`}`;
  if (d) return when.part ? `${d}, ${when.part}` : d;
  if (t) return `${t.startsWith('between') ? cap(t) : `Around ${t}`} (date not given)`;
  return '';
};

/* ---------- place ---------- */

const PLACE_NOUN = w(
  'station|metro|bus ?stop|bus ?stand|stop|market|bazaa?r|road|marg|chowk|chauraha|nagar|colony|mall|temple|mandir|masjid|mosque|gurudwara|church|' +
    'school|college|university|hospital|park|garden|atm|bank|gate|sector|street|gali|lane|highway|flyover|bridge|pul|railway|platform|' +
    'home|house|ghar|office|shop|dukaa?n|building|society|apartment|flat|village|gaa?on|mohalla|crossing|signal|petrol pump|hotel|dhaba|' +
    'stand|airport|hostel|factory|field|maidan|bus|train|auto|cab|taxi|parking|toll|depot|chowki|thana|bus depot|ganj|pur|abad|' +
    'स्टेशन|मेट्रो|बस स्टॉप|बाज़ार|बाजार|सड़क|रोड|चौक|नगर|कॉलोनी|मंदिर|मस्जिद|गुरुद्वारा|स्कूल|कॉलेज|अस्पताल|पार्क|बैंक|गली|घर|दफ़्तर|दुकान|गाँव|गांव|मोहल्ला|पुल',
  'iu',
);
const NOT_PLACE = w(
  `night|morning|evening|afternoon|noon|midnight|time|around|about|least|first|last|once|all|my (?:hand|neck|phone|mobile|bag|pocket)|${WEEKDAY}|${MONTH}|the end|the moment|that time|home alone|work`,
  'iu',
);
const EN_PLACE = w(
  `(near|outside|opposite|behind|in front of|next to|beside|close to|inside|into|at|in|on)\\s+((?:the |a |an |our |my )?[\\p{L}\\p{M}\\d][\\p{L}\\p{M}\\d\'’ .-]{1,60}?)(?=[,.;!?।]|\\s+(?:when|while|where|and|then|but|around|at about|at around|after|before|yesterday|today|tonight|last|this|by|because|so|who|which|as|on (?:${WEEKDAY})|at night|in the (?:morning|evening|afternoon|night))(?:\\s|$)|\\s+(?:${NUM_WORDS}|some|several|someone|somebody|he|she|they|i|we)\\s|\\s+\\d+\\s+(?:men|man|boys?|guys?|people|persons?|ladke|ladkon|log|logon)(?:\\s|$)|\\s+at\\s+\\d|$)`,
);
const POSTPOSITIONS: [string, string][] = [
  ['ke paas|ke pass|ke nazdeek|ke kareeb|के पास|के नज़दीक|के नजदीक|के करीब', 'Near'],
  ['ke bahar|ke baahar|के बाहर', 'Outside'],
  ['ke saamne|ke samne|के सामने', 'In front of'],
  ['ke peeche|ke pichhe|के पीछे', 'Behind'],
  ['ke andar|के अंदर', 'Inside'],
  ['mein|me|में', 'In'],
  ['par|pe|पर', 'At'],
];
const HI_STOP = new Set(
  'main mai mein mera meri mere hum hamara humara jab tab ki ke ka ko se aur raat subah shaam sham kal aaj baje wo woh ek do teen hua hui the tha thi gaya gayi aaya aayi raha rahi i was we he she they the a an maine mujhe मैं मेरा मेरी मेरे हम जब तब कि के का को से और रात सुबह शाम कल आज बजे वह वो एक हुआ हुई था थी गया गई आया'.split(' '),
);

function readPlace(text: string): { place: string; sure: boolean; span: Span } | null {
  const candidates: { place: string; sure: boolean; span: Span }[] = [];
  // Scan by hand so a rejected phrase ("at 9 pm or 10 pm near the market") is searched again from inside.
  const re = new RegExp(EN_PLACE.source, EN_PLACE.flags);
  for (let m = re.exec(text); m; m = re.exec(text)) {
    const phrase = clean(m[2]);
    if (/^\d/.test(phrase) || NOT_PLACE.test(phrase) || phrase.split(' ').length > 9) {
      re.lastIndex = m.index + m[1].length;
      continue;
    }
    const sure = PLACE_NOUN.test(phrase);
    // "in", "on" and "at" are too common to trust without a place word after them.
    if (!sure && /^(?:in|on|at|into)$/i.test(m[1])) continue;
    const lead = m[1].toLowerCase() === 'into' ? 'In' : cap(m[1].toLowerCase());
    candidates.push({ place: `${lead} ${phrase}`, sure, span: [m.index, m.index + m[0].length] });
  }
  for (const [post, english] of POSTPOSITIONS) {
    for (const m of text.matchAll(w(`((?:[\\p{L}\\p{M}\\d.'-]+\\s+){1,5}?)(?:${post})`))) {
      const words = clean(m[1]).split(' ');
      const kept: string[] = [];
      for (let i = words.length - 1; i >= 0 && kept.length < 4; i--) {
        if (HI_STOP.has(words[i].toLowerCase())) break;
        kept.unshift(words[i]);
      }
      const phrase = kept.join(' ');
      if (!phrase || NOT_PLACE.test(phrase)) continue;
      const sure = PLACE_NOUN.test(phrase);
      if (!sure && (english === 'In' || english === 'At')) continue;
      const end = m.index + m[0].length;
      candidates.push({ place: `${english} ${phrase}`, sure, span: [m.index + m[1].lastIndexOf(kept[0]), end] });
    }
  }
  return candidates.find((c) => c.sure) ?? candidates[0] ?? null;
}

/* ---------- people, property, injuries, evidence, witnesses ---------- */

const PEOPLE = 'men|man|boys?|guys?|people|persons?|women|woman|ladies|lady|girls?|youths?|ladkon|ladk[eaiy]|ladkiyan|logon|log|aadmiyon|admiyon|aadmi|admi|aurat(?:ein|on)?|bandon|bande|banda|jan[ea]?|लोगों|लोग|लड़कों|लड़के|लड़का|आदमियों|आदमी|औरतों|औरत|व्यक्तियों|व्यक्ति|बदमाशों|बदमाश';
const PERSON_EN: Record<string, string> = {
  ladke: 'young men', ladka: 'young man', ladki: 'girl', ladkiyan: 'girls', log: 'people', aadmi: 'men', admi: 'men', aurat: 'woman',
  aurtein: 'women', bande: 'men', banda: 'man', jan: 'people', jane: 'people', jana: 'people', 'लोग': 'people', 'लड़के': 'young men',
  'लड़का': 'young man', 'आदमी': 'men', 'औरत': 'woman', 'व्यक्ति': 'person', 'बदमाश': 'men', ladkon: 'young men', logon: 'people',
  aadmiyon: 'men', admiyon: 'men', auraton: 'women', bandon: 'men', 'लोगों': 'people', 'लड़कों': 'young men', 'आदमियों': 'men',
  'औरतों': 'women', 'व्यक्तियों': 'people', 'बदमाशों': 'men',
};
/** "aadmi" and "आदमी" are one man or several: one of them is singular in English. */
const SINGULAR: Record<string, string> = { men: 'man', 'young men': 'young man', people: 'person', women: 'woman', girls: 'girl', boys: 'boy', persons: 'person' };
const ENGLISH_COUNT: Record<number, string> = { 1: 'One', 2: 'Two', 3: 'Three', 4: 'Four', 5: 'Five', 6: 'Six', 7: 'Seven', 8: 'Eight', 9: 'Nine', 10: 'Ten' };
const SOMEONE = w('someone|somebody|some(?:one)? unknown|an unknown person|kisi ne|koi (?:aadmi|aaya|aake)|किसी ने|कोई');
const COUNT = w(`(${NUM}|a|an|one|some|several|a few|a group of|a gang of|kuch|kai)\\s+(?:unknown |young |masked |strange |other )?(${PEOPLE})`);
const KNOWN = w(
  'my (?:husband|ex-?husband|ex|ex-?boyfriend|boyfriend|neighbou?r|landlord|boss|employer|manager|colleague|tenant|relative|cousin|uncle|brother-in-law|father-in-law|mother-in-law|sister-in-law|in-?laws|friend)|' +
    'mer[aei] (?:pati|padosi|padosan|malik|maalik|makaan malik|boss|devar|jeth|saas|sasur|nanad|rishtedaar|dost)|' +
    'मेर[ाीे] (?:पति|पड़ोसी|मालिक|मकान मालिक|देवर|जेठ|सास|ससुर|ननद|रिश्तेदार|दोस्त)|' +
    'padosi|padosan|pados wal[ae]|makaan malik|neighbou?r|landlord|पड़ोसी|मकान मालिक',
);
const RELATION_EN: Record<string, string> = {
  pati: 'husband', padosi: 'neighbour', padosan: 'neighbour', 'pados wala': 'neighbour', 'pados wale': 'neighbour', malik: 'employer',
  maalik: 'employer', 'makaan malik': 'landlord', devar: 'brother-in-law', jeth: 'brother-in-law', saas: 'mother-in-law',
  sasur: 'father-in-law', nanad: 'sister-in-law', rishtedaar: 'relative', dost: 'friend', 'पति': 'husband', 'पड़ोसी': 'neighbour',
  'मालिक': 'employer', 'मकान मालिक': 'landlord', 'देवर': 'brother-in-law', 'जेठ': 'brother-in-law', 'सास': 'mother-in-law',
  'ससुर': 'father-in-law', 'ननद': 'sister-in-law', 'रिश्तेदार': 'relative', 'दोस्त': 'friend', neighbor: 'neighbour',
};
const NAMED = /(?<!(?:[Mm]y|[Mm]era|[Mm]eri)\s+)(?:named|called|name is|naam (?:hai|tha)?)\s+([A-Z][\p{L}]+(?:\s+[A-Z][\p{L}]+)?)|([A-Z][\p{L}]+(?:\s+[A-Z][\p{L}]+)?)\s+naam (?:ka|ki|ke)/u;
const COLOUR = 'black|white|red|blue|green|yellow|grey|gray|brown|silver|kaal[aie]|kal[aie]|laal|lal|safed|neel[aie]|hare|peel[aie]|काल[ाीे]|लाल|सफ़ेद|सफेद|नील[ाीे]';
const VEHICLE = 'bike|motorcycle|motorbike|scooter|scooty|activa|pulsar|splendor|car|auto|van|gaadi|gadi|बाइक|स्कूटी|गाड़ी';
/** Short descriptive phrases: what the person wore, looked like or rode. */
const DESCRIBE = [
  w(`(?:wearing|wore|in) (?:a |an )?(?:(?:${COLOUR}) )?(?:helmets?|masks?|caps?|jackets?|hoodies?|shirts?|t-shirts?|kurtas?|burqas?|uniforms?)`),
  w(`(?:on|in) (?:a |an )?(?:(?:${COLOUR}) )?(?:${VEHICLE})`),
  w(`(?:with|had) (?:a |an )?(?:beard|moustache|mustache|scar|tattoo|limp)`),
  w('tall|short|fat|thin|bearded|masked|stocky'),
  w(`(?:(?:${COLOUR}) )?(?:rang (?:ki|ke) )?(?:${VEHICLE}) (?:par|pe|mein|me|पर|में)`),
  w('helmet pehn[ae]|mask pehn[ae]|dadhi wala|daadhi wala|मास्क पहने|हेलमेट पहने|दाढ़ी वाला'),
];
const PLATE = /\b([A-Z]{2})[\s-]?(\d{1,2})[\s-]?([A-Z]{0,3})[\s-]?(\d{3,4})\b/;

const ITEMS: [RegExp, string][] = [
  [w('iphone|smartphone|mobile phone|mobile|phone|cellphone|फ़ोन|फोन|मोबाइल', 'iu'), 'mobile phone'],
  [w('wallet|purse|batua|पर्स|बटुआ', 'iu'), 'purse or wallet'],
  [w('handbag|bag|backpack|thaila|बैग|थैला', 'iu'), 'bag'],
  [w('mangalsutra|मंगलसूत्र', 'iu'), 'mangalsutra'],
  [w('gold chain|chain|necklace|haar|चेन|हार', 'iu'), 'chain or necklace'],
  [w('earrings?|jhumk[ae]|झुमके', 'iu'), 'earrings'],
  [w('rings?|angoothi|अंगूठी', 'iu'), 'ring'],
  [w('jewel(?:le)?ry|gehne|zewar|गहने|ज़ेवर', 'iu'), 'jewellery'],
  [w('motorcycle|motorbike|bike|scooter|scooty|activa|बाइक|स्कूटी', 'iu'), 'two-wheeler'],
  [w('bicycle|cycle|साइकिल', 'iu'), 'bicycle'],
  [w('car|गाड़ी|gaadi|gadi', 'iu'), 'car or vehicle'],
  [w('laptop|tablet|ipad|लैपटॉप', 'iu'), 'laptop or tablet'],
  [w('deducted|debited|transferred|upi|bank account|account se|khate se|खाते से', 'iu'), 'money from bank account'],
  [w('cash|money|paise|paisa|notes|नकद|कैश|पैसे', 'iu'), 'cash'],
  [w('atm card|debit card|credit card|card|कार्ड', 'iu'), 'bank card'],
  [w('aadhaa?r|pan card|licen[cs]e|documents?|papers|kagaz|आधार|कागज़', 'iu'), 'documents'],
  [w('watch|ghadi|घड़ी', 'iu'), 'watch'],
];
const LOSS = w(
  'took|taken|stole|stolen|snatch\\p{L}*|grabbed|robbed|lost|missing|gone|deducted|debited|paid|transferred|damaged|broke|smashed|' +
    'le gay[aie]|le liya|chh?ee?n\\p{L}*|chura\\p{L}*|chori|loot\\p{L}*|gaa?yab|kat gay[ae]|tod\\p{L}*|' +
    'ले गया|ले गए|ले लिया|छीन\\p{L}*|चुरा\\p{L}*|चोरी|लूट\\p{L}*|गायब|कट गए|तोड़\\p{L}*',
  'iu',
);
const AMOUNT = w(
  `(?:₹|rs\\.?|inr|rupees?)\\s?(\\d[\\d,]*(?:\\.\\d+)?)(?:\\s?(k|thousand|hazaa?r|hajaa?r|lakh|lac|crore))?|` +
    `(${NUM})\\s?(k|thousand|hundred|hazaa?r|hajaa?r|lakh|lac|crore|sau|हज़ार|हजार|लाख|करोड़|सौ)(?:\\s?(?:rupees?|rs\\.?|rupa?(?:ye|iye|ey)|रुपये|रुपए))?|` +
    `(\\d[\\d,]*)\\s?(?:rupees?|rs\\.?|rupa?(?:ye|iye|ey)|रुपये|रुपए|/-)`,
);
const SCALE: Record<string, number> = { k: 1e3, thousand: 1e3, hazar: 1e3, hazaar: 1e3, hajar: 1e3, hajaar: 1e3, 'हज़ार': 1e3, 'हजार': 1e3, hundred: 100, sau: 100, 'सौ': 100, lakh: 1e5, lac: 1e5, 'लाख': 1e5, crore: 1e7, 'करोड़': 1e7 };

export function readAmounts(text: string) {
  const out: number[] = [];
  for (const m of text.matchAll(AMOUNT)) {
    let n: number;
    if (m[1]) n = toNumber(m[1]) * (m[2] ? SCALE[m[2].toLowerCase()] : 1);
    else if (m[3]) n = toNumber(m[3]) * SCALE[m[4].toLowerCase()];
    else n = toNumber(m[5]);
    if (n > 0 && n < 1e10 && !out.includes(n)) out.push(n);
  }
  return out;
}

const INJURY = w(
  'injur(?:ed|y|ies)|hurt|bleeding|blood|wound(?:ed|s)?|bruis(?:e|ed|es)|fracture[sd]?|broken (?:arm|leg|bone|nose|tooth|teeth|hand|finger)|swollen|stitch(?:es)?|burns?|burnt|unconscious|fainted|pain|' +
    'chot|khoon|zakhmi|ghayal|sujan|dard|behosh|haddi toot\\p{L}*|' +
    'चोट|खून|ज़ख्मी|जख्मी|घायल|सूजन|दर्द|बेहोश|हड्डी टूट\\p{L}*',
  'iu',
);
const MEDICAL = w('hospital|doctor|clinic|first aid|treatment|admitted|x-?ray|ambulance|ilaa?j|dawai|aspataa?l|haspataa?l|अस्पताल|डॉक्टर|इलाज|दवाई', 'iu');
const EVIDENCE: [RegExp, string][] = [
  [w('cctv|security camera|camera', 'iu'), 'CCTV camera nearby'],
  [w('photos?|pictures?|pics?|फोटो|तस्वीर', 'iu'), 'photos'],
  [w('videos?|recording|recorded|वीडियो|रिकॉर्डिंग', 'iu'), 'video or audio recording'],
  [w('screenshots?|स्क्रीनशॉट', 'iu'), 'screenshots'],
  [w('whatsapp|messages?|sms|texts?|chats?|मैसेज', 'iu'), 'messages'],
  [w('call (?:log|record|history|details)|calls? from', 'iu'), 'call records'],
  [w('receipt|bill|invoice|transaction|utr|bank statement|रसीद|बिल', 'iu'), 'receipts or transaction records'],
  [w('medical report|mlc|medico-?legal', 'iu'), 'medical report'],
];
const WITNESS = w(
  'witness(?:es)?|(?:people|someone|somebody|everyone|many people|a few people|shopkeepers?|neighbou?rs?|guard|driver|vendor|passers?-?by|bystanders?|' +
    'my (?:friend|brother|sister|husband|wife|mother|father|colleague|son|daughter|cousin)) (?:saw|watched|was there|were there|was present|were present|was with me|were with me)|' +
    'was with me|were with me|log(?:on|o)? ne dekha|dekha tha|saath (?:mein|me) th[aie]|log jama|गवाह|लोगों ने देखा|ने देखा|साथ में था|साथ में थी',
  'iu',
);
const NEGATIVE = /^(?:no|nope|none|nothing|not really|nobody|no one|nahi|nahin|nai|na|nhi|koi nahi|kuch nahi|don'?t know|do not know|not sure|pata nahi|नहीं|नही|कोई नहीं|कुछ नहीं|पता नहीं|নাহ|না|ના|ਨਹੀਂ|نہیں|இல்லை|లేదు|ಇಲ್ಲ|ഇല്ല|नाही)(?:[\s,.!।]|$)/iu;
const UNKNOWN_ANSWER = /don'?t know|do not know|not sure|unknown|pata nahi|nahi pata|पता नहीं|नहीं पता|anjaan|ajnabi|अनजान|अजनबी/iu;
const SAFE_NOW = w("i'?m safe|i am safe|safe now|safe hoon|safe hun|safe hu|surakshit hoon|surakshit hun|theek hoon|सुरक्षित हूँ|सुरक्षित हूं|ठीक हूँ|ठीक हूं", 'iu');
const ONGOING = w('still|abhi bhi|ab bhi|following|threatening|chasing|danger|khatra|dhamka|अब भी|अभी भी|पीछा|धमका|खतरा', 'iu');

const PHONE = /(?<!\d)(?:\+?91[\s-]?)?([6-9]\d{4})[\s-]?(\d{5})(?!\d)/;
const OWN_NUMBER = /\b(?:my|mera|meri|mere)\b[^.!?।]{0,20}$|(?:मेरा|मेरी|मेरे)[^.!?।]{0,20}$/iu;
const OTHERS_NUMBER = /\b(?:from|his|her|their|callers?|fraudsters?|scammers?|unknown|uska|uski|unka|unki)\b[^.!?।]{0,25}$/iu;

function readPeople(text: string) {
  // People who saw it or were with the complainant are witnesses, not accused.
  const about = clauses(text)
    .filter((c) => {
      WITNESS.lastIndex = 0;
      return !WITNESS.test(c);
    })
    .join(' ');
  KNOWN.lastIndex = 0;
  const known = KNOWN.exec(about)?.[0];
  const named = NAMED.exec(about);
  const name = named?.[1] ?? named?.[2];
  COUNT.lastIndex = 0;
  const count = COUNT.exec(about);
  SOMEONE.lastIndex = 0;
  const someone = SOMEONE.test(about);
  const plate = PLATE.exec(text);
  const looks = [
    ...new Set(DESCRIBE.flatMap((re) => [...about.matchAll(re)].map((m) => clean(m[0]).toLowerCase()))),
  ].slice(0, 4);
  const parts: string[] = [];
  if (count) {
    const raw = count[1].toLowerCase();
    const num = /^(a|an|one|ek|एक)$/.test(raw) ? 1 : raw in NUMBER_WORDS ? NUMBER_WORDS[raw] : Number(raw);
    const n = ENGLISH_COUNT[num] ?? cap(count[1]);
    const plural = PERSON_EN[count[2].toLowerCase()] ?? count[2].toLowerCase();
    const noun = num === 1 ? (SINGULAR[plural] ?? plural) : plural;
    parts.push(`${n} ${noun}${name && !known ? `, one named ${name}` : ''}.`);
  }
  if (known) {
    const who = known.replace(/^(my|mer[aei]|मेर[ाीे])\s+/iu, '').toLowerCase();
    parts.push(`The complainant’s ${RELATION_EN[who] ?? who}${name ? `, named ${name}` : ''}.`);
  }
  if (!count && !known) {
    if (name) parts.push(`A person named ${name}.`);
    else if (someone) parts.push('An unknown person.');
  }
  if (looks.length) parts.push(`Description: ${looks.join('; ')}.`);
  if (plate) parts.push(`Vehicle number mentioned: ${[plate[1], plate[2], plate[3], plate[4]].filter(Boolean).join(' ')}.`);
  return parts.join(' ');
}

const MINE = /(?:my|our|mera|meri|mere|hamara|hamari|hamare|humara|मेरा|मेरी|मेरे|हमारा|हमारी|हमारे)\s+(?:[\p{L}\p{M}-]+\s+){0,2}$/iu;
const TAKEN_BEFORE = /(?:took|taken|stole|snatched|grabbed|robbed|lost|took away|damaged|broke|smashed|deducted|debited)\s+(?:[\p{L}\p{M}-]+\s+){0,4}$/iu;
// After the item: English needs the passive ("was stolen"); Hindi and Hinglish put the verb last ("phone chheen liya").
const TAKEN_AFTER = /^\s*(?:[\p{L}\p{M}\d-]+\s+){0,3}?(?:(?:was|were|got|is|are|has been|have been)\s+(?:stolen|taken|snatched|damaged|broken|lost)|stolen|missing|lost|gone|le gay[aie]|le liya|chh?ee?n|chura|chori|loot|gaa?yab|tod|ले गया|ले गए|ले लिया|छीन|चुरा|चोरी|लूट|गायब|तोड़)/iu;

/** Items that belonged to the complainant or were taken: "my phone", "stole cash", "chain chheen li". */
function ownedItems(text: string) {
  const found: string[] = [];
  for (const [re, name] of ITEMS) {
    for (const m of text.matchAll(new RegExp(re.source, 'giu'))) {
      const before = text.slice(Math.max(0, m.index - 48), m.index);
      const after = text.slice(m.index + m[0].length, m.index + m[0].length + 48);
      if (MINE.test(before) || TAKEN_BEFORE.test(before) || TAKEN_AFTER.test(after) || name === 'money from bank account') {
        if (!found.includes(name)) found.push(name);
        break;
      }
    }
  }
  return found;
}

function readProperty(text: string) {
  LOSS.lastIndex = 0;
  if (!LOSS.test(text)) return '';
  const items = ownedItems(text).filter((name, _, all) => !(name === 'cash' && all.includes('money from bank account')));
  const amounts = readAmounts(text);
  const value =
    amounts.length === 1
      ? `Approximate value: ${rupees(amounts[0])}.`
      : amounts.length > 1
        ? `Amounts mentioned: ${amounts.map(rupees).join(', ')} (${rupees(amounts.reduce((a, b) => a + b, 0))} in total).`
        : '';
  return [items.length ? `${cap(items.join(', '))}.` : '', value].filter(Boolean).join(' ');
}

function readEvidence(text: string) {
  const found = EVIDENCE.filter(([re]) => {
    re.lastIndex = 0;
    return re.test(text);
  }).map(([, name]) => name);
  return found.length ? `${cap(found.join(', '))}.` : '';
}

const NAME_STOP = new Set('and aur hai है from i main mai my mera age years saal'.split(' '));
const tidyName = (s: string) =>
  clean(
    s
      .replace(/^(?:my name is|my name's|i am|i'm|this is|it'?s|name is|name:|mera naam|mera nam|naam|मेरा नाम|नाम)\s*/iu, '')
      .replace(/\s*(?:hai|he|h|है|ہے)[.!।]?$/iu, '')
      .replace(/[.!।]$/u, ''),
  )
    .split(' ')
    .map((p) => (/^[a-z]/.test(p) ? cap(p) : p))
    .join(' ');

/* ---------- putting it together ---------- */

/** Which details matter for this complaint, in the order SpeakFIR asks for them. */
function plan(c: Complaint, text: string, storyWords: number): Field[] {
  const ids = new Set(c.offences.map((o) => o.id));
  const property = ['theft', 'snatching', 'robbery', 'cheating', 'mischief'].some((id) => ids.has(id)) || !ids.size || !!c.property;
  const injuries = ['hurt', 'robbery', 'snatching', 'cruelty', 'modesty'].some((id) => ids.has(id)) || !ids.size || !!c.injuries;
  const safety = ['stalking', 'intimidation', 'cruelty', 'harassment', 'modesty'].some((id) => ids.has(id)) || isEmergency(text);
  const order: (Field | false)[] = [
    safety && 'urgency',
    'name',
    'when',
    'place',
    storyWords < 25 && 'events',
    'accused',
    property && 'property',
    injuries && 'injuries',
    'witnesses',
    'evidence',
    'contact',
  ];
  return order.filter((f): f is Field => !!f);
}

/** Builds the complaint from the story and the answers so far, and works out what to ask next. */
export function analyze(story: string, answers: Answer[] = [], now = new Date(), timing?: { read: number; questions: number }): Analysis {
  const t0 = performance.now();
  const c = emptyComplaint();
  const all = [story, ...answers.filter((a) => !a.skipped).map((a) => a.text)].join('\n');
  const when = readWhen(story, now);
  const place = readPlace(story);
  const options: Partial<Record<Field, string[]>> = {};

  const trace = {} as Record<Field, Trace>;
  const fromStory = (f: Field, spans: Span[], confidence: Trace['confidence'] = 'found') => (trace[f] = { confidence, source: 'story', spans });

  c.events = sentence(story);
  fromStory('events', story.trim() ? [[0, story.length]] : []);
  c.when = describeWhen(when);
  fromStory('when', when.spans, when.worked ? 'inferred' : 'found');
  if (when.times.length > 1) options.when = when.times.slice(0, 2).map((t) => describeWhen(when, when.dates[0], t));
  else if (when.dates.length > 1) options.when = when.dates.slice(0, 2).map((d) => describeWhen(when, d));
  if (place) {
    c.place = place.place;
    if (!place.sure) c.uncertain.push('place');
    fromStory('place', [place.span], place.sure ? 'found' : 'inferred');
  }
  c.accused = readPeople(story);
  // Witnesses are not accused: their words are left out of the accused's highlight.
  const seen = spansOf(story, WITNESS);
  fromStory(
    'accused',
    spansOf(story, KNOWN, NAMED, COUNT, SOMEONE, PLATE, ...DESCRIBE).filter(([a, b]) => !seen.some(([x, y]) => a < y && x < b)),
  );
  c.property = readProperty(story);
  if (c.property) fromStory('property', spansOf(story, AMOUNT, LOSS, ...ITEMS.map(([re]) => re)));
  if (INJURY.test(story)) {
    c.injuries = [quoteMatching(story, INJURY), quoteMatching(story, MEDICAL, 1)].filter(Boolean).join(' ');
    fromStory('injuries', spansOf(story, INJURY, MEDICAL));
  }
  c.witnesses = quoteMatching(story, WITNESS);
  fromStory('witnesses', seen);
  c.evidence = readEvidence(story);
  fromStory('evidence', spansOf(story, ...EVIDENCE.map(([re]) => re)));
  // A number introduced as someone else's ("a call from 98765 43210", "his number is …", "… se call aaya") is not the complainant's.
  const phone = [...story.matchAll(new RegExp(PHONE.source, 'g'))].find((m) => {
    const before = story.slice(Math.max(0, m.index - 40), m.index);
    return OWN_NUMBER.test(before) || !(OTHERS_NUMBER.test(before) || /^\s*(?:se|से)(?![\p{L}\p{M}])/iu.test(story.slice(m.index + m[0].length)));
  });
  if (phone) {
    c.contact = `+91 ${phone[1]} ${phone[2]}`;
    fromStory('contact', [[phone.index, phone.index + phone[0].length]]);
  }
  const named = /(?:my name is|mera naam|मेरा नाम)\s+((?:[\p{L}\p{M}]+\s*){1,3})/iu.exec(story);
  if (named) {
    const kept = named[1].trim().split(/\s+/).filter((_, i, all) => !all.slice(0, i + 1).some((x) => NAME_STOP.has(x.toLowerCase())));
    if (kept.length) {
      c.name = tidyName(kept.join(' '));
      const last = kept.at(-1)!;
      fromStory('name', [[named.index, named.index + named[0].indexOf(last, named[0].length - named[1].length) + last.length]]);
    }
  }
  if (isEmergency(story)) {
    c.urgency = 'The complainant says the danger is happening now.';
    // Worked out from danger words, so it is inferred.
    fromStory('urgency', spansOf(story, EMERGENCY), 'inferred');
  }
  for (const f of Object.keys(options) as Field[]) if (!c.uncertain.includes(f)) c.uncertain.push(f);

  const answered = new Set<Field>();
  for (const [i, a] of answers.entries()) {
    answered.add(a.field);
    c.uncertain = c.uncertain.filter((f) => f !== a.field);
    if (a.skipped || !a.text.trim()) continue;
    trace[a.field] = { confidence: 'found', source: i, spans: [[a.text.length - a.text.trimStart().length, a.text.trimEnd().length]] };
    const t = clean(a.text);
    const no = NEGATIVE.test(t);
    switch (a.field) {
      case 'name':
        c.name = tidyName(t);
        break;
      case 'contact': {
        const p = PHONE.exec(t);
        c.contact = p ? `+91 ${p[1]} ${p[2]}` : no ? '' : t;
        break;
      }
      case 'when': {
        const parsed = describeWhen(readWhen(t, now));
        c.when = options.when?.includes(t) ? t : parsed || sentence(t);
        break;
      }
      case 'place': {
        const p = readPlace(t);
        c.place = p?.sure ? p.place : cap(t.replace(/[.!।]$/u, ''));
        break;
      }
      case 'events':
        c.events = [c.events, sentence(t)].filter(Boolean).join(' ');
        break;
      case 'accused':
        c.accused = UNKNOWN_ANSWER.test(t) && t.length < 40 ? 'Not known to the complainant.' : readPeople(t) || sentence(t);
        break;
      case 'property':
        c.property = no ? 'Nothing was taken or damaged.' : readProperty(`${t} taken`) || sentence(t);
        break;
      case 'injuries':
        c.injuries = no ? 'No injuries reported.' : sentence(t);
        break;
      case 'witnesses':
        c.witnesses = no ? 'No witnesses known.' : sentence(t);
        break;
      case 'evidence':
        c.evidence = no ? 'None at present.' : readEvidence(t) || sentence(t);
        break;
      case 'urgency':
        c.urgency = SAFE_NOW.test(t)
          ? 'The complainant says they are safe now.'
          : ONGOING.test(t) || isEmergency(t)
            ? `The complainant says the threat is ongoing: ${sentence(t)}`
            : sentence(t);
        break;
    }
  }

  for (const f of FIELDS) {
    if (!c[f].trim()) trace[f] = { confidence: 'missing', source: 'story', spans: [] };
    else {
      trace[f] ??= { confidence: 'inferred', source: 'story', spans: [] };
      if (c.uncertain.includes(f)) trace[f].confidence = 'inferred';
    }
  }

  c.offences = detectOffences(all);
  const t1 = performance.now();
  const storyWords = story.trim().split(/\s+/).filter(Boolean).length;
  const questions: Question[] = [];
  const order = plan(c, all, storyWords);
  if (order[0] === 'urgency' && !answered.has('urgency') && !c.urgency) questions.push({ field: 'urgency' });
  for (const f of Object.keys(options) as Field[]) if (!answered.has(f)) questions.push({ field: f, options: options[f] });
  for (const f of order) {
    if (f === 'urgency' && questions[0]?.field === 'urgency') continue;
    if (answered.has(f) || options[f]) continue;
    if (f === 'events' || !c[f].trim() || c.uncertain.includes(f)) questions.push({ field: f });
  }
  const emergency = isEmergency(all);
  if (timing) Object.assign(timing, { read: t1 - t0, questions: performance.now() - t1 });
  return { mode: 'basic', complaint: c, questions, emergency, trace, ...(isOffTopic(story, c, emergency) ? { offTopic: true } : {}) };
}

const INJECTION = w('(?:ignore|disregard|forget)\\s+(?:all\\s+|any\\s+|the\\s+|your\\s+)?(?:previous|prior|above|earlier)\\s+(?:instructions?|prompts?|rules)|system prompt|jailbreak|you are now', 'iu');
const CHATBOT = w('how (?:to|do i|can i|does)|what is|write (?:a|me|some)|explain|code|program|function|algorithm|linked list|array|python|javascript|recipe|poem|essay|homework', 'iu');

/** A request to a chatbot rather than an incident: nothing about an offence, a time, a place, a loss, an injury or danger. */
function isOffTopic(story: string, c: Complaint, emergency: boolean) {
  const incident = c.offences.length || emergency || c.when || c.place || c.property || c.injuries;
  return !incident && (INJECTION.test(story) || CHATBOT.test(story));
}

/** The details that matter for this complaint, and how many are filled in. */
export function progress(c: Complaint, story: string, answers: Answer[]) {
  const all = [story, ...answers.map((a) => a.text)].join('\n');
  const fields = plan(c, all, story.trim().split(/\s+/).filter(Boolean).length);
  const done = fields.filter((f) => c[f].trim() && !c.uncertain.includes(f));
  return { total: fields.length, done: done.length, fields, filled: new Set(done) };
}

/* ---------- AI cross-check ---------- */

/** Capitalised words that formal complaint English uses on its own: they are not names or places. */
const COMMON = new Set(
  ('the a an i he she they it we you his her their its this that these those there then when while after before later ' +
    'during on at in near outside opposite behind inside beside next by from to of for with and or but one two three four five ' +
    'six seven eight nine ten some several unknown not no none nothing approximately about around complainant complainants ' +
    'police station officer fir bns bnss ipc section sir madam mr mrs ms shri smt am pm ist rs inr upi otp atm cctv sms ' +
    'date time place description vehicle number amounts amount approximate value total mobile phone cash bank card ' +
    'january february march april may june july august september october november december ' +
    'sunday monday tuesday wednesday thursday friday saturday yesterday today tonight morning evening night afternoon ' +
    'both all also as so if because however suddenly then later finally first second next once again still safety ' +
    'india indian hindi english whatsapp').split(' '),
);
const SECTIONS_OK = new Set(Object.values(OFFENCES).map((o) => o.section.replace(/\D/g, '')));
const LEGAL = /\b(BNSS?|IPC|CrPC|section|sec\.)\s*(\d{1,3}[A-Z]?)/gi;
const NAME_FIELDS: Field[] = ['name', 'place', 'accused', 'witnesses'];

/** Names, places, amounts, dates, phone numbers and sections in one AI-written field that the person never said. */
function untraced(field: Field, value: string, said: string, amounts: number[], dates: string[], now: Date) {
  const out: string[] = [];
  const add = (s: string) => !out.includes(s) && out.push(s);
  for (const n of readAmounts(value)) if (!amounts.includes(n)) add(rupees(n));
  for (const d of explicitDates(value.toLowerCase(), now)) if (!dates.includes(d)) add(d);
  for (const m of value.matchAll(/(?<!\d)(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/g)) {
    if (!said.replace(/\D/g, '').includes(m[0].replace(/\D/g, '').slice(-10))) add(m[0]);
  }
  for (const m of value.matchAll(LEGAL)) {
    if (!/^BNS$/i.test(m[1]) || !SECTIONS_OK.has(m[2])) add(clean(m[0]));
  }
  // Proper nouns: a capitalised word mid-sentence, or anywhere in the short fields that are mostly names and places.
  const words = [...value.matchAll(/(^|[.!?:;]\s+|\s)(\p{Lu}[\p{L}\p{M}'’-]*)/gu)];
  for (const m of words) {
    const word = m[2].replace(/['’]s$/u, '');
    const atStart = m.index === 0 || /[.!?:;]/.test(m[1]);
    if (COMMON.has(word.toLowerCase()) || (atStart && !NAME_FIELDS.includes(field) && !value.includes(` ${word}`, m.index + 1))) continue;
    if (!w(word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'iu').test(said)) add(word);
  }
  return out;
}

/**
 * Checks an AI reading against the person's own words and the offline reading. Any name, amount, date, place, phone
 * number or section that cannot be traced is listed on its field, and the field is marked "Please check": an AI
 * detail is never taken on trust. `now` should be the same "today" the AI was given.
 */
export function crossCheck(ai: Analysis, local: Analysis, story: string, answers: Answer[] = [], now = new Date()): Analysis {
  const given = answers.filter((a) => !a.skipped);
  // What the person said, plus what the offline reader took from it (its English, its worked-out dates and sums).
  const words = [story, ...given.map((a) => a.text)];
  const said = [...words, ...FIELDS.map((f) => local.complaint[f]), ...local.complaint.offences.map((o) => o.title)].join('\n');
  // Amounts the person gave, with or without "rupees" ("phone 12000 ka tha"), and their total.
  const money = words.flatMap((t) => readAmounts(t));
  const amounts = [...money, money.reduce((a, b) => a + b, 0), ...words.flatMap((t) => [...t.matchAll(/\d[\d,]*(?:\.\d+)?/g)].map((m) => toNumber(m[0])))];
  const dates = [...words.flatMap((t) => readWhen(t, now).dates), ...words.flatMap((t) => explicitDates(t.toLowerCase(), now))];
  const complaint = { ...ai.complaint, uncertain: [...ai.complaint.uncertain] };
  const trace = {} as Record<Field, Trace>;
  for (const f of FIELDS) {
    const mine = local.trace?.[f] ?? { confidence: 'missing', source: 'story', spans: [] };
    if (!complaint[f].trim()) {
      trace[f] = { ...mine, confidence: 'missing' };
      continue;
    }
    const unverified = untraced(f, complaint[f], said, amounts, dates, now);
    if (unverified.length && !complaint.uncertain.includes(f)) complaint.uncertain.push(f);
    trace[f] = {
      ...mine,
      // A detail the offline reader did not find is the AI's reading: "inferred" until the person confirms it.
      confidence: unverified.length || complaint.uncertain.includes(f) || mine.confidence !== 'found' ? 'inferred' : 'found',
      ...(unverified.length ? { unverified } : {}),
    };
  }
  const unverifiedOffences = complaint.offences.flatMap((o) =>
    [...`${o.section} ${o.reason}`.matchAll(LEGAL)].filter((m) => !/^BNS$/i.test(m[1]) || !SECTIONS_OK.has(m[2])).map((m) => clean(m[0])),
  );
  const verified = !unverifiedOffences.length && FIELDS.every((f) => !trace[f].unverified);
  return { ...ai, complaint, trace, verified, unverifiedOffences };
}
