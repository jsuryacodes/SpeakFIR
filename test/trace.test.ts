import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { analyze, crossCheck, type Answer } from '../shared/extract.ts';
import { emptyComplaint, type Analysis, type Field } from '../shared/schema.ts';

// Monday 30 November 2026, 10:00 in India.
const NOW = new Date('2026-11-30T10:00:00+05:30');
const STORY = 'My name is Priya Sharma. On 12 November near Sector 18 market two men on a bike snatched my phone and 5000 rupees.';
const local = analyze(STORY, [], NOW);
const words = (f: Field, a = local, text = STORY) => a.trace![f].spans.map(([s, e]) => text.slice(s, e));

describe('spans and confidence', () => {
  test('each found detail points at the exact words it was read from', () => {
    assert.deepEqual(words('name'), ['My name is Priya Sharma']);
    assert.deepEqual(words('when'), ['12 November']);
    assert.deepEqual(words('place'), ['near Sector 18 market']);
    assert.ok(words('property').includes('5000 rupees'), String(words('property')));
    assert.ok(words('property').some((x) => /phone/.test(x)));
    assert.ok(words('accused').some((x) => /two men/.test(x)));
    // "My name is …" names the complainant, never the accused.
    assert.doesNotMatch(local.complaint.accused, /Priya/);
    for (const f of ['name', 'when', 'place', 'property', 'accused'] as Field[]) assert.equal(local.trace![f].confidence, 'found', f);
  });

  test('a date worked out from "yesterday" is inferred, and so is a guessed place', () => {
    const a = analyze('Yesterday at 9 pm at the corner someone took my bag', [], NOW);
    assert.equal(a.trace!.when.confidence, 'inferred');
    assert.deepEqual(words('when', a, 'Yesterday at 9 pm at the corner someone took my bag'), ['Yesterday', '9 pm']);
  });

  test('details not given are missing, with nothing to highlight', () => {
    assert.equal(local.trace!.contact.confidence, 'missing');
    assert.deepEqual(local.trace!.contact.spans, []);
    assert.equal(local.trace!.witnesses.confidence, 'missing');
  });

  test('a detail from an answer points at that answer', () => {
    const answers: Answer[] = [{ field: 'contact', text: ' 98765 43210 ' }, { field: 'witnesses', text: '', skipped: true }];
    const a = analyze(STORY, answers, NOW);
    assert.deepEqual(a.trace!.contact, { confidence: 'found', source: 0, spans: [[1, 12]] });
    assert.equal(a.trace!.witnesses.confidence, 'missing');
  });

  test('spans stay right in Devanagari and in Hinglish', () => {
    const hi = 'कल रात 10 बजे बाज़ार के पास मेरी चेन छीन ली';
    const a = analyze(hi, [], NOW);
    assert.deepEqual(words('when', a, hi), ['कल रात', '10 बजे']);
    assert.deepEqual(words('place', a, hi), ['बाज़ार के पास']);
  });
});

/** An AI reading of STORY, as the server would return it. */
const aiReading = (patch: Partial<Record<Field, string>> = {}, reason = 'Something was grabbed from you suddenly.'): Analysis => {
  const c = emptyComplaint();
  Object.assign(c, {
    name: 'Priya Sharma',
    when: 'Thursday, 12 November 2026',
    place: 'Near Sector 18 market',
    events: 'The complainant states that two men on a bike snatched her phone and cash.',
    accused: 'Two men on a bike.',
    property: 'Mobile phone and cash. Approximate value: ₹5,000.',
    ...patch,
  });
  c.offences = [{ id: 'snatching', section: 'BNS 304', title: 'Snatching', reason }];
  return { mode: 'ai', complaint: c, questions: [], emergency: false };
};

describe('AI cross-check', () => {
  test('a reading that keeps to the person’s words is verified', () => {
    const r = crossCheck(aiReading(), local, STORY, [], NOW);
    assert.equal(r.verified, true);
    assert.deepEqual(r.complaint.uncertain, []);
    assert.equal(r.trace!.property.confidence, 'found');
    assert.deepEqual(r.trace!.place.spans, local.trace!.place.spans);
  });

  test('an invented amount is flagged and the field is not accepted silently', () => {
    const r = crossCheck(aiReading({ property: 'Mobile phone and cash. Approximate value: ₹50,000.' }), local, STORY, [], NOW);
    assert.equal(r.verified, false);
    assert.deepEqual(r.trace!.property.unverified, ['₹50,000']);
    assert.equal(r.trace!.property.confidence, 'inferred');
    assert.ok(r.complaint.uncertain.includes('property'));
  });

  test('invented names, dates, places and phone numbers are flagged', () => {
    const r = crossCheck(
      aiReading({
        accused: 'Two men on a bike, one named Rakesh.',
        when: 'Friday, 13 November 2026',
        place: 'Near Sector 18 market, Noida',
        contact: '+91 99999 11111',
      }),
      local,
      STORY,
      [],
      NOW,
    );
    assert.deepEqual(r.trace!.accused.unverified, ['Rakesh']);
    assert.deepEqual(r.trace!.when.unverified, ['Friday, 13 November 2026']);
    assert.deepEqual(r.trace!.place.unverified, ['Noida']);
    assert.deepEqual(r.trace!.contact.unverified, ['+91 99999 11111']);
  });

  test('a section outside the curated list is flagged, wherever it appears', () => {
    const r = crossCheck(aiReading({}, 'This is like IPC 379 theft.'), local, STORY, [], NOW);
    assert.deepEqual(r.unverifiedOffences, ['IPC 379']);
    assert.equal(r.verified, false);
    const s = crossCheck(aiReading({ events: 'Two men snatched her phone, an offence under BNS 420.' }), local, STORY, [], NOW);
    assert.deepEqual(s.trace!.events.unverified, ['BNS 420']);
  });

  test('details from answers and dates worked out from "kal" trace', () => {
    const story = 'kal raat mera phone chori ho gaya';
    const answers: Answer[] = [{ field: 'name', text: 'Ramesh' }, { field: 'property', text: 'phone 12000 ka tha' }];
    const r = crossCheck(
      aiReading({ name: 'Ramesh', when: 'Sunday, 29 November 2026, at night', place: '', property: 'Mobile phone worth about ₹12,000.', events: 'The complainant’s phone was stolen last night.', accused: '' }),
      analyze(story, answers, NOW),
      story,
      answers,
      NOW,
    );
    assert.equal(r.verified, true, JSON.stringify(Object.fromEntries(Object.entries(r.trace!).map(([k, v]) => [k, v.unverified]))));
  });
});
