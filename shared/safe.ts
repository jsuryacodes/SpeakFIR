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
