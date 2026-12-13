import { FAMILY, detectOffences, word } from './offences.ts';

/** Offences where the person may not want others nearby to see or hear what they are writing. */
const PRIVATE: readonly string[] = ['harassment', 'stalking', 'modesty', 'cruelty'];
const AT_HOME = word('at home|at my (?:house|home)|ghar (?:par|pe|mein|me)|घर (?:पर|पे|में)');

/**
 * Whether to offer discreet mode: the story points to harassment, stalking, cruelty or an assault on modesty, or
 * mentions the husband, the in-laws or home. `offences` are the suggested sections (in AI mode, the model's).
 */
export function suggestsDiscreet(text: string, offences: { id: string }[] = []) {
  return [...offences, ...detectOffences(text)].some((o) => PRIVATE.includes(o.id)) || FAMILY.test(text) || AT_HOME.test(text);
}

const WOMAN = word(
  'woman|women|girl|lady|female|wife|daughter|sister|mother|mahila|aurat|ladki|beti|behen|bahen|patni|biwi|' +
    'महिला|औरत|लड़की|बेटी|बहन|पत्नी',
);

/**
 * Whether to show the women's rights card: the complaint involves a woman, or a sexual offence, harassment,
 * stalking or cruelty by the husband or his family.
 */
export function concernsWoman(text: string, offences: { id: string }[] = []) {
  return [...offences, ...detectOffences(text)].some((o) => PRIVATE.includes(o.id)) || WOMAN.test(text) || FAMILY.test(text);
}

/** The helplines worth one tap for this complaint: 112 always, 181 for a woman, 1930 for cyber crime. */
export const helpNumbers = (woman: boolean, cyber: boolean) => [...(woman ? ['181'] : []), '112', ...(cyber ? ['1930'] : [])];
