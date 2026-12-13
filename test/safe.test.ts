import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, test } from 'node:test';
import { analyze } from '../shared/extract.ts';
import { concernsWoman, helpNumbers } from '../shared/safe.ts';
import { OSC_SEARCH } from '../src/portals.ts';
import { safe } from '../src/i18n.ts';
import { shareText } from '../src/letter.ts';

describe('when the women’s rights card is shown', () => {
  test('sexual offences, harassment, stalking and cruelty, read from the story in basic mode', () => {
    for (const story of [
      'A man on the bus groped me yesterday evening',
      'My manager sends me obscene messages every night',
      'He keeps following me to college',
      'My in-laws beat me and demand dowry',
    ]) {
      const { complaint } = analyze(story, []);
      assert.equal(concernsWoman(story, complaint.offences), true, story);
    }
  });

  test('a complaint that involves a woman, in English, Hinglish and Hindi', () => {
    for (const t of ['Someone snatched my wife’s chain', 'I am a woman living alone and my shop was robbed', 'meri beti ka phone chori ho gaya', 'मेरी पत्नी का पर्स चोरी हो गया'])
      assert.equal(concernsWoman(t), true, t);
  });

  test('AI mode: the offences the model picked decide, whatever the language of the story', () => {
    assert.equal(concernsWoman('…', [{ id: 'modesty' }]), true);
    assert.equal(concernsWoman('…', [{ id: 'cruelty' }]), true);
    assert.equal(concernsWoman('…', [{ id: 'cheating' }]), false);
  });

  test('not for an ordinary theft, fraud or fight', () => {
    for (const t of ['Two men on a bike snatched my phone near the bus stop', 'I lost Rs 20,000 to a fake KYC call', 'My neighbour hit me with a rod over parking'])
      assert.equal(concernsWoman(t), false, t);
  });
});

describe('the women’s rights card never invents a section', () => {
  const notes = readFileSync(new URL('../docs/LEGAL_NOTES.md', import.meta.url), 'utf8');

  test('it covers Zero FIR, the free copy, a woman officer, a place of her choice and the duty to register', () => {
    const all = safe.womenRights.map((r) => `${r.title} ${r.text}`).join(' ');
    for (const point of [/Zero FIR/, /free of cost/, /woman police officer/, /place of your choice/, /must register/]) assert.match(all, point);
  });

  test('every section it cites is recorded in docs/LEGAL_NOTES.md', () => {
    for (const r of safe.womenRights) {
      const cited = r.law.match(/\d+(?:\(\d+\))?/g) ?? [];
      if (r.law) assert.ok(cited.length, r.law);
      for (const section of cited) assert.ok(notes.includes(section), `${section} (${r.title}) is not in LEGAL_NOTES.md`);
      if (/proviso/.test(r.law)) assert.ok(notes.includes('173(1), first proviso'));
    }
  });

  test('the point that LEGAL_NOTES.md does not cover is shown without a section number', () => {
    const home = safe.womenRights.find((r) => /your home/.test(r.text));
    assert.equal(home?.law, '');
    assert.doesNotMatch(home?.text ?? '', /\d/);
  });
});

describe('direct help buttons', () => {
  test('181 for a woman, 112 always, 1930 only for cyber crime', () => {
    assert.deepEqual(helpNumbers(true, false), ['181', '112']);
    assert.deepEqual(helpNumbers(true, true), ['181', '112', '1930']);
    assert.deepEqual(helpNumbers(false, false), ['112']);
    for (const n of helpNumbers(true, true)) assert.ok(safe.helpLines[n], n);
  });

  test('the One Stop Centre link is a web search, not a guessed address', () => {
    const url = new URL(OSC_SEARCH);
    assert.equal(url.origin + url.pathname, 'https://www.google.com/search');
    assert.match(url.searchParams.get('q') ?? '', /One Stop Centre Sakhi/);
  });
});

describe('share with someone I trust', () => {
  const saved = { ref: 'SFIR-2026-123456', createdAt: '2026-12-13T08:30:00.000Z', complaint: analyze('Yesterday around 9 pm near the bus stop on MG Road two men on a bike snatched my phone', []).complaint };

  test('the shared text is a short summary, then the whole complaint, then its fingerprint', () => {
    const text = shareText(saved, '3fa2 9c1b 07de');
    const at = (part: string) => text.indexOf(part);
    assert.ok(at('Please keep it private.') === text.indexOf(safe.shareIntro) + safe.shareIntro.length - 'Please keep it private.'.length);
    assert.match(text, /Summary: Complaint about snatching.*Reference SFIR-2026-123456, prepared on 13 December 2026/);
    assert.match(text, /What happened: .*snatched my phone/);
    assert.ok(at('Summary:') < at('What happened:') && at('What happened:') < at('Fingerprint: 3fa2 9c1b 07de'));
    assert.match(text, /not been filed yet/);
  });

  test('without a fingerprint (no secure page) nothing is made up', () => {
    assert.doesNotMatch(shareText(saved), /Fingerprint/);
  });

  test('the consent prompt says who to share with', () => {
    assert.equal(safe.shareConsentTitle, 'Only share with someone you trust');
  });
});
