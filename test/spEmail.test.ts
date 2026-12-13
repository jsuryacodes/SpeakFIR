import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { emptyComplaint } from '../shared/schema.ts';
import { mailto, spEmail, stationName } from '../shared/spEmail.ts';

const refusal = { station: 'Koramangala', date: '12 December 2026', time: '6:30 pm', officer: 'SI Ramesh', said: 'Go to the station where it happened.' };

describe('email to the SP', () => {
  test('with a complaint: subject, own words kept verbatim, refusal and only allowed sections', () => {
    const c = { ...emptyComplaint(), name: 'Asha Rao', contact: '98450 12345', when: 'Thursday, 10 December 2026, around 9:00 PM', place: 'Near Forum Mall' };
    const story = 'Kal raat do aadmi bike pe aaye aur mera phone chheen liya.';
    const { subject, body } = spEmail({ refusal, complaint: c, story, ref: 'SFIR-2026-123456' });
    assert.equal(subject, 'Request to register FIR – refused at Koramangala Police Station on 12 December 2026');
    assert.ok(body.includes(`"${story}"`), 'story kept as said');
    assert.ok(body.includes('I, Asha Rao,'));
    assert.ok(body.includes('Place: Near Forum Mall'));
    assert.ok(body.includes('On 12 December 2026 at 6:30 pm, I went to Koramangala Police Station'));
    assert.ok(body.includes('Officer: SI Ramesh'));
    assert.ok(body.includes('What I was told: Go to the station where it happened.'));
    assert.ok(body.includes('Phone: 98450 12345'));
    assert.ok(body.includes('SFIR-2026-123456'));
    const sections = [...body.matchAll(/section (\d+\(\d+\))/g)].map((m) => m[1]);
    assert.deepEqual([...new Set(sections)].sort(), ['173(2)', '173(4)', '175(3)']);
    assert.ok(body.includes('affidavit'));
  });

  test('without a complaint: blanks to fill, no invented details', () => {
    const { subject, body } = spEmail({ refusal: { station: 'Sector 18 thana', date: '' } });
    assert.equal(subject, 'Request to register FIR – refused at Sector 18 thana on ____________________');
    assert.ok(body.includes('I, ____________________,'));
    assert.ok(body.includes('[Please write here, briefly, what happened, when and where.]'));
    assert.ok(body.includes('Officer: Name not known.'));
    assert.ok(!body.includes('What I was told'));
    assert.ok(!body.includes('Phone:'));
  });

  test('station names', () => {
    assert.equal(stationName('  Indiranagar '), 'Indiranagar Police Station');
    assert.equal(stationName('MG Road police station'), 'MG Road police station');
    assert.equal(stationName(''), '');
  });
});

describe('mailto link', () => {
  test('no recipient, everything encoded, CRLF line breaks', () => {
    const url = mailto('FIR – refused & ignored?', 'Line one\nAmount: ₹5,000 = 50% of "pay" #1 + more\nरिपोर्ट');
    assert.ok(url.startsWith('mailto:?subject='));
    const [subj, body] = url.slice('mailto:?'.length).split('&');
    assert.ok(!/[ &?#"+=]/.test(subj.slice('subject='.length)), 'subject has no raw specials');
    assert.ok(!/[ &?#"+=\n]/.test(body.slice('body='.length)), 'body has no raw specials');
    assert.ok(body.includes('%0D%0A'));
    const params = new URLSearchParams(url.slice('mailto:?'.length));
    assert.equal(params.get('subject'), 'FIR – refused & ignored?');
    assert.equal(params.get('body'), 'Line one\r\nAmount: ₹5,000 = 50% of "pay" #1 + more\r\nरिपोर्ट');
  });
});
