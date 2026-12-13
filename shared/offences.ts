import type { Offence } from './schema.ts';

/**
 * The curated list SpeakFIR may suggest from, checked against the Bharatiya Nyaya Sanhita, 2023 as published
 * in the Gazette of India (Act 45 of 2023). See docs/LEGAL_NOTES.md. Suggestions are for the police to confirm.
 */
export const OFFENCES = {
  theft: { section: 'BNS 303', title: 'Theft', reason: 'Something was taken from you without your consent.' },
  snatching: { section: 'BNS 304', title: 'Snatching', reason: 'Something was grabbed from you suddenly or by force.' },
  robbery: { section: 'BNS 309', title: 'Robbery', reason: 'Something was taken while you were hurt or threatened.' },
  hurt: { section: 'BNS 115', title: 'Voluntarily causing hurt', reason: 'Someone hurt you on purpose.' },
  intimidation: {
    section: 'BNS 351',
    title: 'Criminal intimidation',
    reason: 'Someone threatened to harm you, your family or your property.',
  },
  cheating: {
    section: 'BNS 318',
    title: 'Cheating, including online fraud',
    reason: 'You were tricked into handing over money or property.',
  },
  harassment: { section: 'BNS 75', title: 'Sexual harassment', reason: 'Unwelcome sexual contact, remarks, images or demands.' },
  stalking: {
    section: 'BNS 78',
    title: 'Stalking',
    reason: 'A man keeps following or contacting a woman although she has shown she does not want it.',
  },
  modesty: {
    section: 'BNS 74',
    title: 'Assault or criminal force on a woman with intent to outrage her modesty',
    reason: 'A woman was touched or attacked in a sexual way against her will.',
  },
  cruelty: {
    section: 'BNS 85',
    title: 'Cruelty by husband or relatives of husband',
    reason: 'A woman’s husband or his family is harming or harassing her, including for dowry.',
  },
  trespass: {
    section: 'BNS 329',
    title: 'Criminal trespass',
    reason: 'Someone entered your home or property to commit an offence or to frighten you.',
  },
  mischief: {
    section: 'BNS 324',
    title: 'Mischief (damage to property)',
    reason: 'Someone damaged or destroyed your property on purpose.',
  },
} as const;

export type OffenceId = keyof typeof OFFENCES;
export const OFFENCE_IDS = Object.keys(OFFENCES) as OffenceId[];

/** Letters, vowel signs and digits of any script count as part of a word (JavaScript's \b only knows ASCII). */
export const word = (src: string) => new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])(?:${src})(?![\\p{L}\\p{M}\\p{N}])`, 'iu');

/** Keywords in English, Hinglish (romanised Hindi) and Hindi. */
const CUES: Record<OffenceId, RegExp> = {
  theft: word(
    'stole|stolen|steal(?:s|ing)?|theft|thie(?:f|ves)|pick-?pocket(?:ed|ing)?|burglar(?:y|ized|ised)?|went missing|' +
      'chori|chor(?:i)? ho gay[aie]|chura(?:ya|yi|ye| liya| li| le gaya)?|gaayab|gayab|nikal liya|uda liya|' +
      'चोरी|चोर|चुरा(?:या|यी|ए| लिया)?|गायब|उड़ा लिया|निकाल लिया',
  ),
  snatching: word(
    'snatch(?:ed|es|ing|er|ers)?|grabbed (?:it|my \\p{L}+) and ran|ran away with my|pulled (?:off )?my chain|' +
      'chh?ee?n(?:a|i|e|kar| liya| li| le gaya| le gaye)?|chhin(?:a|i| liya)?|jhapat(?:a|kar| liya)?|kheench liya|' +
      'छीन(?:ा|ी|े| लिया| ली| ले गया| ले गए)?|झपट(?:ा|कर| लिया)?|खींच लिया',
  ),
  robbery: word(
    'robb(?:ed|ery|er|ers)|rob|mugg(?:ed|ing)|at (?:knife|gun) ?point|knife ?point|gun ?point|loot(?:ed|ing)?|' +
      'loot(?:a|i|e| liya| liye)?|lut gay[aie]|' +
      'लूट(?:ा|ी|े| लिया| लिए)?|लुट गय[ाीे]',
  ),
  hurt: word(
    'hit(?:s|ting)?|beat(?:en|ing|s)?|slapp?(?:ed|ing)?|punch(?:ed|es|ing)?|kick(?:ed|ing)?|assault(?:ed)?|attack(?:ed)?|' +
      'injur(?:ed|y|ies)|hurt|bleeding|pushed me|stabb?(?:ed)?|threw (?:a )?stones?|' +
      'maa?r(?:a|i|e|pee?t|-pee?t| diya| di| dala)|pee?t(?:a|i|e| diya)|thappad|ghoo?sa|laat maari|chot (?:lagi|aayi|aai)|dhakka diya|' +
      'मारा|मारी|मारपीट|पीटा|पीटी|थप्पड़|घूंसा|लात मारी|चोट|धक्का दिया',
  ),
  intimidation: word(
    'threat(?:en|ened|ening|s)?|will kill|kill (?:me|you|us|my)|finish (?:me|you)|teach (?:me|you|us) a lesson|throw acid|acid attack|' +
      'dhamki|dhamka(?:ya|yi|ye|ta|ti|te|na)?|jaan se maar|maar (?:dunga|denge|daalunga|daalenge)|dekh lunga|chhodunga nahi|' +
      'धमकी|धमका(?:या|यी|ए|ता|ती|ते)?|जान से मार|मार (?:दूंगा|देंगे|डालूंगा)|देख लूंगा|छोड़ूंगा नहीं',
  ),
  cheating: word(
    'cheat(?:ed|ing|er|s)?|fraud(?:ster|sters|ulent)?|scam(?:med|mer|mers)?|otp|kyc|upi (?:fraud|scam)|fake (?:call|job|website|app|link|profile|officer)|' +
      'loan app|money (?:was )?(?:deducted|debited|cut)|(?:deducted|debited) from my|never delivered|digital arrest|' +
      'dhokh?a|thagi|thag(?:a|i|e|ne)?|paise kat (?:gaye|gaya)|khate se paise|' +
      'धोखा|धोखाधड़ी|ठगी|ठग(?:ा|ी|े|ने)?|पैसे कट गए|खाते से पैसे',
  ),
  harassment: word(
    'sexual(?:ly)?|lewd|obscene|vulgar|indecent|dirty (?:comments?|messages?|photos?|pictures?|videos?|jokes?)|sexual favou?rs?|porn(?:ography)?|' +
      'eve[- ]teas(?:ing|ed)|catcall(?:ed|ing|s)?|comments? on my body|' +
      'chhed(?:a|i|e|khani|-chhad| chhad)|chhedchhad|gand[aie] (?:comment|message|ishar[ae]|baat)|ashleel|' +
      'छेड़(?:ा|ी|े|खानी|छाड़)|अश्लील|गंदे इशारे|गंदी बात',
  ),
  stalking: word(
    'following me|follows me|followed me|keeps? following|stalk(?:s|ed|ing|er)?|keeps? calling|keeps? messaging|' +
      'waits? outside my|watching my (?:house|home)|tracking (?:me|my)|' +
      'pee?chh?a (?:karta|karte|kar raha|kar rahe|karta hai)|pee?chh?e (?:pada|pade|padta|aata|aate)|baar[- ]baar (?:call|phone|message)|' +
      'पीछा|पीछे पड़|बार-बार (?:फोन|कॉल)|बार बार (?:फोन|कॉल)',
  ),
  modesty: word(
    'molest(?:ed|ation|ing)?|grop(?:e|ed|ing)|touched (?:me|my)|touching (?:me|my)|grabbed (?:me|my (?:hand|breast|body|chest|waist))|' +
      'pulled my (?:dupatta|saree|sari|clothes|top|kurta)|tried to (?:kiss|undress|strip)|inappropriately|' +
      'galat (?:tareeke|tarike|jagah) (?:se )?chh?u|dupatta (?:kheencha|khicha|kheecha)|kapde (?:kheenche|phaade)|badtameezi|' +
      'गलत तरीके से छु|दुपट्टा खींचा|कपड़े (?:खींचे|फाड़े)|बदतमीज़ी|बदतमीजी',
  ),
  cruelty: word('dowry|dahej|दहेज|domestic violence'),
  trespass: word(
    'entered (?:my|our) (?:house|home|room|flat|shop|land|property|compound|plot)|broke into|break-?in|barged (?:in|into)|' +
      'forced (?:his|her|their) way in|trespass(?:ed|ing|er|ers)?|' +
      'ghar (?:mein|me) ghus|ghus (?:aaya|aaye|aya|aye|gaya|gaye|kar)|ghuskar|zabardasti ghus|' +
      'घर में घुस|घुस (?:आया|आए|गया|गए|कर)|घुसकर|ज़बरदस्ती घुस|जबरदस्ती घुस',
  ),
  mischief: word(
    'damag(?:ed|ing|e)|smash(?:ed|ing)?|vandali[sz](?:ed|m)|set (?:fire|on fire)|burnt|burned|scratched my|punctur(?:ed|e)|destroyed|' +
      'broke (?:my|our|the) (?:window|door|car|bike|scooter|phone|glass|windshield|mirror|gate|lock|shop)|' +
      'tod (?:diya|di|diye|phod|fod)|todphod|tod-phod|phod (?:diya|di)|nuksaa?n|aag laga|jala diya|' +
      'तोड़ (?:दिया|दी|दिए)|तोड़फोड़|फोड़ (?:दिया|दी)|नुकसान|आग लगा|जला दिया',
  ),
};

export const FAMILY = word(
  'husband|in-?laws?|mother-in-law|father-in-law|sister-in-law|brother-in-law|sasural|pati|saas|sasur|nanad|devar|jeth|' +
    'पति|सास|ससुर|ननद|देवर|जेठ|ससुराल',
);
const HARM = word(
  'beat(?:s|en|ing)?|hit(?:s)?|torture[sd]?|harass(?:es|ed|ing|ment)?|abuse[sd]?|threw me out|maar(?:ta|te|ti|pee?t)|pareshan|tang (?:karte|karta|karti)|' +
    'ghar se nikal|jala(?:ne|ya)|मारते|मारता|मारपीट|परेशान|तंग|घर से निकाल',
);
const TAKING = word(
  'took|taken|take away|stole|snatch(?:ed)?|grabbed|le gay[aie]|le liya|chh?ee?n|ले गया|ले गए|ले लिया|छीन',
);
const WEAPON = word('knife|gun|pistol|blade|sword|rod|chaa?ku|bandook|katta|talwar|चाकू|बंदूक|कट्टा|तलवार');

/** Up to three offences from the curated list, most likely first, each with the words that suggested it. */
export function detectOffences(text: string): Offence[] {
  const hits = new Map<OffenceId, string>();
  for (const id of OFFENCE_IDS) {
    const m = CUES[id].exec(text);
    if (m) hits.set(id, m[0]);
  }
  const fam = FAMILY.exec(text);
  const harm = HARM.exec(text);
  if (fam && (harm || hits.has('hurt') || hits.has('intimidation'))) hits.set('cruelty', `${fam[0]} … ${harm?.[0] ?? hits.get('hurt') ?? hits.get('intimidation')}`);
  const weapon = WEAPON.exec(text);
  const taking = TAKING.exec(text);
  if (weapon && taking && !hits.has('robbery')) hits.set('robbery', `${weapon[0]} … ${taking[0]}`);

  // A robbery or a snatching already includes the theft.
  if (hits.has('robbery')) {
    hits.delete('theft');
    hits.delete('snatching');
  }
  if (hits.has('snatching')) hits.delete('theft');

  const order: OffenceId[] = ['robbery', 'snatching', 'modesty', 'harassment', 'stalking', 'cruelty', 'cheating', 'theft', 'trespass', 'hurt', 'intimidation', 'mischief'];
  return order
    .filter((id) => hits.has(id))
    .slice(0, 3)
    .map((id) => ({
      id,
      section: OFFENCES[id].section,
      title: OFFENCES[id].title,
      reason: `${OFFENCES[id].reason} You said “${hits.get(id)}”.`,
    }));
}
