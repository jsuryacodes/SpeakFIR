import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { applyVoiceEdit } from '../shared/edit.ts';
import { analyze, emergencyCount, isEmergency, progress } from '../shared/extract.ts';
import { detectOffences } from '../shared/offences.ts';

// A fixed "now": Monday 30 November 2026, 10:00 in India. "Yesterday" is Sunday 29 November.
const NOW = new Date('2026-11-30T10:00:00+05:30');
const read = (story: string) => analyze(story, [], NOW);
const ids = (story: string) => read(story).complaint.offences.map((o) => o.id);

describe('dates and times', () => {
  test('English: yesterday around 9 pm', () => {
    assert.equal(read('Yesterday around 9 pm someone stole my bag').complaint.when, 'Sunday, 29 November 2026, around 9:00 PM');
  });

  test('Hinglish: kal raat 9 baje', () => {
    assert.equal(read('Kal raat 9 baje mera phone chori ho gaya').complaint.when, 'Sunday, 29 November 2026, around 9:00 PM');
  });

  test('Hinglish quarter hours: saade 8 baje shaam', () => {
    assert.equal(read('saade 8 baje shaam ko padosi ne dhamki di').complaint.when, 'Around 8:30 PM (date not given)');
  });

  test('late night hours stay after midnight: raat 2 baje', () => {
    assert.match(read('kal raat 2 baje ghar mein ghus aaye').complaint.when, /around 2:00 AM$/);
  });

  test('Hindi in Devanagari: कल रात 10 बजे', () => {
    assert.equal(read('कल रात 10 बजे बाज़ार के पास मेरी चेन छीन ली').complaint.when, 'Sunday, 29 November 2026, around 10:00 PM');
  });

  test('days ago and explicit dates', () => {
    assert.match(read('2 din pehle mera purse chori hua').complaint.when, /^Saturday, 28 November 2026/);
    assert.match(read('On 12 November 45,000 rupees were deducted after an OTP call').complaint.when, /^Thursday, 12 November 2026/);
  });

  test('two different times are flagged and asked about once', () => {
    const a = read('It happened at 9 pm or maybe 10 pm near Sector 18 market, a guy touched me');
    assert.ok(a.complaint.uncertain.includes('when'));
    const clarify = a.questions.find((q) => q.field === 'when');
    assert.deepEqual(clarify?.options, ['Around 9:00 PM (date not given)', 'Around 10:00 PM (date not given)']);
  });
});

describe('places, people, money and items', () => {
  test('English place with a landmark', () => {
    assert.equal(read('Yesterday near the bus stop on MG Road, my phone was snatched').complaint.place, 'Near the bus stop on MG Road');
  });

  test('Hinglish postposition: ke paas becomes Near', () => {
    assert.equal(read('Kal MG Road bus stop ke paas mera phone chheen liya').complaint.place, 'Near MG Road bus stop');
  });

  test('speech without punctuation still finds the place', () => {
    assert.equal(
      read('Yesterday around 9 pm near the bus stop on MG Road two men on a black bike snatched my phone').complaint.place,
      'Near the bus stop on MG Road',
    );
  });

  test('time words are not places', () => {
    const a = read('It was at 9 pm in the morning rush, near Sector 18 market');
    assert.equal(a.complaint.place, 'Near Sector 18 market');
  });

  test('counts of people in English and Hinglish', () => {
    assert.match(read('Two men on a black bike snatched my phone').complaint.accused, /^Two men\./);
    assert.match(read('do ladkon ne mera phone chheen liya').complaint.accused, /^Two young men\./);
  });

  test('a witness is not taken as the accused', () => {
    const c = read('Two men snatched my phone. My friend Priya was with me.').complaint;
    assert.match(c.accused, /^Two men\./);
    assert.doesNotMatch(c.accused, /friend/);
    assert.match(c.witnesses, /Priya/);
  });

  test('amounts: rupees, hazaar and lakh, formatted the Indian way', () => {
    assert.match(read('my phone was stolen, it was worth 15000 rupees').complaint.property, /₹15,000/);
    assert.match(read('mera phone chheen liya, 12 hazaar ka tha').complaint.property, /₹12,000/);
    assert.match(read('someone stole gold jewellery worth 1.5 lakh').complaint.property, /₹1,50,000/);
  });

  test("only the complainant's things count as lost property", () => {
    const c = read('Two men on a black bike snatched my phone').complaint;
    assert.match(c.property, /Mobile phone/);
    assert.doesNotMatch(c.property, /two-wheeler/);
  });

  test('injuries are quoted in the speaker’s own words', () => {
    assert.equal(read('Kal mera phone chheen liya. Mujhe haath pe chot lagi.').complaint.injuries, 'Mujhe haath pe chot lagi.');
  });

  test('vehicle number plates are kept', () => {
    assert.match(read('Two men on a bike MH12AB1234 snatched my chain').complaint.accused, /MH 12 AB 1234/);
  });
});

describe('offences come only from the curated list', () => {
  test('snatching, not theft', () => assert.deepEqual(ids('Kal raat do ladkon ne mera phone chheen liya'), ['snatching']));
  test('theft and trespass together', () => assert.deepEqual(ids('Someone broke into our house and stole cash'), ['theft', 'trespass']));
  test('online fraud is cheating', () => assert.deepEqual(ids('They asked for the OTP and money was deducted from my account'), ['cheating']));
  test('knife plus taking is robbery', () => assert.deepEqual(ids('He showed a knife and took my purse'), ['robbery']));
  test('cruelty needs the family and harm together', () => {
    assert.deepEqual(ids('My husband beats me and his mother harasses me for dowry'), ['cruelty', 'hurt']);
    assert.deepEqual(ids('My husband came home late'), []);
  });
  test('stalking and threats', () => assert.deepEqual(ids('He keeps following me and threatened to kill me'), ['stalking', 'intimidation']));
  test('never more than three, each with a section and a reason', () => {
    const list = detectOffences('He stalked me, threatened me, slapped me, snatched my phone and broke my window');
    assert.ok(list.length <= 3);
    for (const o of list) {
      assert.match(o.section, /^BNS \d+$/);
      assert.ok(o.reason.length > 10);
    }
  });
});

describe('emergencies', () => {
  test('English and Hinglish danger words', () => {
    for (const s of ['He is following me right now', 'bachao, koi bachao', 'woh abhi ghar ke bahar hai', 'बचाओ']) assert.ok(isEmergency(s), s);
  });
  test('"abhi tak" (so far) is not an emergency', () => assert.equal(isEmergency('abhi tak kuch nahi hua'), false));
  test('counts rise with new danger words', () => assert.equal(emergencyCount('right now. bachao!'), 2));
});

describe('follow-up questions and answers', () => {
  const story = 'Yesterday around 9 pm, near the bus stop on MG Road, two men on a black bike snatched my phone. It was worth 15000 rupees. My friend Priya was with me.';

  test('asks only for what is missing', () => {
    assert.deepEqual(
      read(story).questions.map((q) => q.field),
      ['name', 'injuries', 'evidence', 'contact'],
    );
  });

  test('answers fill the complaint and the questions run out', () => {
    const a = analyze(
      story,
      [
        { field: 'name', text: 'my name is sunita sharma' },
        { field: 'injuries', text: 'No' },
        { field: 'evidence', text: 'There is a CCTV camera at the bus stop' },
        { field: 'contact', text: 'my number is 98765 43210' },
      ],
      NOW,
    );
    assert.equal(a.complaint.name, 'Sunita Sharma');
    assert.equal(a.complaint.injuries, 'No injuries reported.');
    assert.equal(a.complaint.evidence, 'CCTV camera nearby.');
    assert.equal(a.complaint.contact, '+91 98765 43210');
    assert.equal(a.questions.length, 0);
    const p = progress(a.complaint, story, []);
    assert.equal(p.done, p.total);
  });

  test('a skipped question is not asked again', () => {
    const a = analyze(story, [{ field: 'name', text: '', skipped: true }], NOW);
    assert.ok(!a.questions.some((q) => q.field === 'name'));
    assert.equal(a.complaint.name, '');
  });

  test('safety comes first for threats', () => {
    assert.equal(read('My neighbour threatened to kill me').questions[0].field, 'urgency');
  });
});

describe('spoken corrections on the review screen', () => {
  test('"it was two men, not three"', () => {
    assert.equal(applyVoiceEdit('Three men on a black bike.', 'change that, it was two men, not three'), 'Two men on a black bike.');
  });
  test('numbers written as digits', () => {
    assert.equal(applyVoiceEdit('3 men on a black bike.', 'two men, not three'), 'Two men on a black bike.');
  });
  test('Hinglish: "teen nahi, do the"', () => {
    assert.equal(applyVoiceEdit('Three young men.', 'teen nahi, do the'), 'Two young men.');
  });
  test('"not 9 but 10"', () => assert.equal(applyVoiceEdit('Around 9:00 PM.', 'not 9 but 10'), 'Around 10:00 PM.'));
  test('"change that to …" replaces the section', () => {
    assert.equal(applyVoiceEdit('Near the bus stop.', 'change that to near the metro station'), 'Near the metro station.');
  });
  test('a correction that cannot be placed is kept as a note, nothing is lost', () => {
    assert.equal(applyVoiceEdit('Mobile phone.', 'it was a laptop, not a tablet'), 'Mobile phone. (Correction: It was a laptop, not a tablet.)');
  });
});
