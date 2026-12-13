import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { rankVoices, sentences, speakable } from '../src/speech.ts';

const v = (name: string, lang: string, localService = true, isDefault = false) => ({
  name, lang, localService, default: isDefault, voiceURI: name,
});

describe('voice ranking', () => {
  const mac = [v('Albert', 'en-US'), v('Samantha', 'en-US', true, true), v('Rishi', 'en-IN'), v('Lekha', 'hi-IN')];
  const chrome = [...mac, v('Google US English', 'en-US', false), v('Google UK English Female', 'en-GB', false), v('Google हिन्दी', 'hi-IN', false)];
  const edge = [...mac, v('Microsoft Aria Online (Natural) - English (United States)', 'en-US', false),
    v('Microsoft Neerja Online (Natural) - English (India)', 'en-IN', false), v('Microsoft Swara Online (Natural) - Hindi (India)', 'hi-IN', false)];

  test('Edge: Indian neural voices first', () => {
    assert.equal(rankVoices(edge, 'en')[0].name, 'Microsoft Neerja Online (Natural) - English (India)');
    assert.equal(rankVoices(edge, 'hi')[0].name, 'Microsoft Swara Online (Natural) - Hindi (India)');
  });
  test('Chrome: Google voices beat local ones', () => {
    assert.equal(rankVoices(chrome, 'en')[0].name, 'Google US English');
    assert.equal(rankVoices(chrome, 'hi')[0].name, 'Google हिन्दी');
  });
  test('Safari: Indian local voice, never a novelty voice', () => {
    const en = rankVoices(mac, 'en');
    assert.equal(en[0].name, 'Rishi');
    assert.ok(!en.some((x) => x.name === 'Albert'));
    assert.equal(rankVoices(mac, 'ta').length, 0);
    assert.equal(rankVoices([v('Karen', 'en_AU')], 'en')[0].name, 'Karen');
  });
});

describe('speakable text', () => {
  test('drops URLs, labels and symbols; dashes pause', () => {
    assert.equal(speakable('See https://speakfir.app/x or www.a.in [witnesses] now'), 'See or now');
    assert.equal(speakable('Offences – likely: theft & hurt *'), 'Offences, likely: theft and hurt');
    assert.equal(speakable('Say “email the SP” or “download”.'), 'Say email the SP or download.');
    assert.equal(speakable('on 12/03/2026 near gate/bridge'), 'on 12/03/2026 near gate bridge');
  });
  test('splits into sentences, long ones at commas, none over 180', () => {
    assert.deepEqual(sentences('Okay. Where did it happen? A landmark helps!'), ['Okay.', 'Where did it happen?', 'A landmark helps!']);
    assert.deepEqual(sentences('यह कब हुआ? तारीख बताइए।'), ['यह कब हुआ?', 'तारीख बताइए।']);
    const long = Array.from({ length: 30 }, (_, i) => `part ${i}`).join(', ') + '.';
    const parts = sentences(long);
    assert.ok(parts.length > 1 && parts.every((p) => p.length <= 180));
    assert.equal(parts.join(' '), long);
  });
});
