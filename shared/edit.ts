/**
 * Applies a spoken correction to one section of the complaint, for example
 * "change that, it was two men, not three" or "teen nahi, do the". Never loses the old text silently:
 * when the correction cannot be placed, it is added as a note.
 */

const NUMBERS: [string, string][] = [
  ['one', '1'], ['two', '2'], ['three', '3'], ['four', '4'], ['five', '5'], ['six', '6'], ['seven', '7'], ['eight', '8'], ['nine', '9'], ['ten', '10'],
  ['ek', '1'], ['do', '2'], ['teen', '3'], ['chaar', '4'], ['char', '4'], ['paanch', '5'], ['chhe', '6'], ['saat', '7'], ['aath', '8'], ['nau', '9'], ['das', '10'],
];
const HINGLISH_TO_EN: Record<string, string> = { ek: 'one', do: 'two', teen: 'three', chaar: 'four', char: 'four', paanch: 'five', chhe: 'six', saat: 'seven', aath: 'eight', nau: 'nine', das: 'ten' };

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const sentence = (s: string) => {
  const t = cap(s.replace(/\s+/g, ' ').trim());
  return t && !/[.!?।]$/.test(t) ? `${t}.` : t;
};
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const find = (text: string, phrase: string) =>
  new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])${escape(phrase)}(?![\\p{L}\\p{M}\\p{N}])`, 'iu').exec(text);

/** Other spellings of a number: "three" also matches "3", and the reverse. */
function variants(phrase: string) {
  const out = [phrase];
  for (const [word, digit] of NUMBERS) {
    if (phrase.toLowerCase() === word) out.push(digit, HINGLISH_TO_EN[word] ?? word);
    if (phrase === digit) out.push(word);
  }
  return [...new Set(out)];
}

/** Replaces `wrong` with `right`, merging trailing words: "Three men" + ("three" → "two men") gives "Two men". */
function swap(current: string, wrong: string, right: string) {
  const fixed = HINGLISH_TO_EN[right.toLowerCase()] ?? right;
  for (const v of variants(wrong.trim())) {
    const m = find(current, v);
    if (!m) continue;
    let end = m.index + m[0].length;
    const rightWords = fixed.trim().split(/\s+/);
    const after = current.slice(end).trimStart().split(/\s+/);
    // Swallow the words that the correction repeats ("two men" replacing "three" in "three men").
    let k = 0;
    while (k < rightWords.length - 1 && after[k] && after[k].replace(/[.,;]$/, '').toLowerCase() === rightWords[k + 1].toLowerCase()) k++;
    if (k) end = current.indexOf(after[k - 1], end) + after[k - 1].replace(/[.,;]$/, '').length;
    let replacement = fixed.trim();
    if (/^\p{Lu}/u.test(m[0]) || /^\s*$|[.!?।]\s*$/u.test(current.slice(0, m.index))) replacement = cap(replacement);
    return current.slice(0, m.index) + replacement + current.slice(end);
  }
  return null;
}

export function applyVoiceEdit(current: string, said: string): string {
  const s = said.replace(/\s+/g, ' ').trim().replace(/[.!।]+$/u, '');
  if (!s) return current;
  const body = s.replace(/^(?:please\s+)?(?:change|correct|fix)\s+(?:that|this|it)\s*[,:-]?\s*(?=\S)/i, '');

  // "change that to X", "make it X", "it should be X": the whole section becomes X.
  let m = /^(?:(?:please\s+)?(?:change|make|replace|update|set)\s+(?:that|this|it)\s+(?:to|with|as|into)?\s*|it should be\s+|should be\s+|write\s+)(.+)$/i.exec(s);
  if (m && !/\bnot\b/i.test(m[1])) return sentence(m[1]);

  // "it was two men, not three" / "two men, not three"
  m = /^(?:it was|it's|it is|they were|there were|he was|she was|actually)?\s*(.+?),?\s+not\s+(.+)$/i.exec(body);
  if (m) return swap(current, m[2], m[1]) ?? `${current} (Correction: ${sentence(s)})`;

  // "not three but two"
  m = /^not\s+(.+?),?\s+(?:but|it was|it's)\s+(.+)$/i.exec(body);
  if (m) return swap(current, m[1], m[2]) ?? `${current} (Correction: ${sentence(s)})`;

  // Hinglish and Hindi: "teen nahi, do the" / "तीन नहीं, दो थे"
  m = /^(.+?)\s+(?:nahi|nahin|nhi|नहीं|नही)[,]?\s+(.+?)(?:\s+(?:the|thi|tha|थे|थी|था|hai|है))?$/iu.exec(body);
  if (m) return swap(current, m[1], m[2]) ?? `${current} (Correction: ${sentence(s)})`;

  // "add X" / "also X"
  m = /^(?:add|also|and also|plus|aur)\s+(.+)$/iu.exec(body);
  if (m) return current.trim() ? `${current.trim().replace(/[.\s]*$/, '.')} ${sentence(m[1])}` : sentence(m[1]);

  // Anything else is taken as the new text for this section.
  return sentence(body);
}
