import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newWords, withFallback } from '../src/speech.ts';
import { voiceText } from '../src/voiceText.ts';
import { langById } from '../shared/langs.ts';

test('a phrase Android hands back twice is kept once; extra words on the end are kept', () => {
  const prev = { text: 'I lost my bag', at: 1000 };
  assert.equal(newWords(prev, 'I lost my bag', 1500), '');
  assert.equal(newWords(prev, 'i lost my bag', 1500), '');
  assert.equal(newWords(prev, 'I lost my bag at the station', 1500), 'at the station');
  assert.equal(newWords(prev, 'It was black', 1500), 'It was black');
  // Saying the same thing again later is a new phrase.
  assert.equal(newWords(prev, 'I lost my bag', 9000), 'I lost my bag');
  assert.equal(newWords(null, 'hello', 0), 'hello');
});

test('an unsupported language falls back to Indian English, then US English, without repeats', () => {
  assert.deepEqual(withFallback(['hi-IN']), ['hi-IN', 'en-IN', 'en-US']);
  assert.deepEqual(withFallback(['en-IN']), ['en-IN', 'en-US']);
  assert.deepEqual(withFallback(['pa-Guru-IN', 'pa-IN']), ['pa-Guru-IN', 'pa-IN', 'en-IN', 'en-US']);
});

test('after two failures the message points to typing and the keyboard microphone', () => {
  const en = langById('en');
  assert.equal(voiceText('no-speech', false, en, 1).tip, '');
  assert.match(voiceText('no-speech', false, en, 2).tip, /keyboard/);
  assert.match(voiceText('other', false, en, 3).tip, /box below/);
  assert.equal(voiceText(null, true, en, 5).tip, '');
});
