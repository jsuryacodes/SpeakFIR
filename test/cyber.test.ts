import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { cyberDetails, cyberPack, declined, detectCyber, packText, tidyExtra } from '../shared/cyber.ts';
import { analyze, crossCheck } from '../shared/extract.ts';
import { parseCommand } from '../shared/handsfree.ts';
import { emptyComplaint, type Analysis } from '../shared/schema.ts';

// Monday 30 November 2026, 10:00 in India.
const NOW = new Date('2026-11-30T10:00:00+05:30');
const FRAUD =
  'Yesterday at 4 pm I got a call from 98765 43210. The caller said he was from SBI and my KYC had expired. He sent a link http://sbi-kyc-update.in/verify on WhatsApp and I shared the OTP. ' +
  'Then Rs 45,000 was debited from my account to the UPI ID fraud.pay@okaxis. The transaction ID is 412345678901.';
const detect = (story: string) => detectCyber(story, analyze(story, [], NOW).complaint.offences);

describe('cyber crime detection', () => {
  test('UPI, OTP, link and fake-call fraud', () => {
    assert.deepEqual(detect(FRAUD), { category: 'Online financial fraud – UPI fraud', money: true });
    assert.equal(detect('Someone called me pretending to be a bank officer, I told him the OTP and 20,000 rupees were deducted')?.category, 'Online financial fraud – fraud call (vishing)');
    assert.equal(detect('I clicked on a link in an SMS and money was debited from my bank account')?.category, 'Online financial fraud – fake link or website (phishing)');
    assert.equal(detect('I was cheated on Telegram with a fake job offer and paid 15000 rupees')?.money, true);
  });

  test('Hinglish and Hindi', () => {
    assert.equal(detect('Kal ek fake call aaya, usne OTP maanga aur mere khate se paise kat gaye 30 hazaar')?.money, true);
    assert.equal(detect('कल एक कॉल आया, मैंने ओटीपी बता दिया और खाते से पैसे कट गए')?.money, true);
    assert.equal(detect('Kisi ne UPI se dhokha diya, 5000 rupaye le liye')?.category, 'Online financial fraud – UPI fraud');
  });

  test('hacked account, sextortion and online harassment', () => {
    assert.deepEqual(detect('My Instagram account was hacked and I cannot log in'), { category: 'Hacked account or identity theft', money: false });
    assert.match(detect('A man recorded our video call and is threatening to make my private photos viral unless I pay')!.category, /^Sextortion/);
    assert.equal(detect('A boy keeps messaging me on Instagram and sends vulgar comments even after I blocked him')?.category, 'Online harassment, stalking or bullying');
    assert.equal(detect('Someone made a fake Facebook profile with my photos')?.category, 'Online harassment, stalking or bullying');
  });

  test('crimes that are not cyber crimes stay out of the fast lane', () => {
    for (const story of [
      'Yesterday around 9 pm, near the bus stop on MG Road, two men on a bike snatched my phone.',
      'A contractor cheated me. He took 50,000 rupees in cash for the work and now he does not pick up my calls.',
      'My neighbour threatened to kill me. I have WhatsApp messages and photos as proof.',
      'He made obscene gestures and threatened me at the bus stop.',
      'Kal raat 9 baje MG Road bus stop ke paas do ladkon ne mera phone chheen liya',
    ])
      assert.equal(detect(story), null, story);
  });

  test('money that only was demanded is not money lost', () => {
    assert.equal(detect('He is blackmailing me on WhatsApp with my private photos and wants 50,000 rupees')?.money, false);
  });
});

describe('reading IDs and numbers', () => {
  const d = cyberDetails(FRAUD);

  test('UPI IDs, and email addresses are not UPI IDs', () => {
    assert.deepEqual(d.upiIds, ['fraud.pay@okaxis']);
    assert.deepEqual(d.emails, []);
    const mixed = cyberDetails('Pay to 9876543210@ybl or ramesh@paytm. He wrote from support@sbi-help.com.');
    assert.deepEqual(mixed.upiIds, ['9876543210@ybl', 'ramesh@paytm']);
    assert.deepEqual(mixed.emails, ['support@sbi-help.com']);
    // The number inside a UPI ID is not also a phone number, and the email's domain is not also a link.
    assert.deepEqual(mixed.phones, []);
    assert.deepEqual(mixed.urls, []);
  });

  test('phone numbers, however they are written', () => {
    assert.deepEqual(d.phones, ['+91 98765 43210']);
    assert.deepEqual(cyberDetails('Calls came from +91-9123456780, 09876543210 and 7000012345.').phones, ['+91 91234 56780', '+91 98765 43210', '+91 70000 12345']);
  });

  test('links, with and without http', () => {
    assert.deepEqual(d.urls, ['http://sbi-kyc-update.in/verify']);
    assert.deepEqual(cyberDetails('The site was www.quick-loan.co/apply. Another was earn-daily.xyz, he said.').urls, ['www.quick-loan.co/apply', 'earn-daily.xyz']);
    // A missing space after a full stop is not a web address.
    assert.deepEqual(cyberDetails('Wo chala gaya.In logon ne paise liye.Me and my brother saw it.').urls, []);
  });

  test('transaction IDs: after a keyword, or a bare 12-digit reference', () => {
    assert.deepEqual(d.txnIds, ['412345678901']);
    assert.deepEqual(cyberDetails('UTR no. HDFCN52026113098765 and UPI ref 4321 8765 0912').txnIds, ['HDFCN52026113098765', '432187650912']);
    assert.deepEqual(cyberDetails('I paid and got the number 512233445566 in the SMS').txnIds, ['512233445566']);
    // Not transaction IDs: a phone number with 91 in front, an Aadhaar number, an account number.
    assert.deepEqual(cyberDetails('Call 919876543210. My Aadhaar is 123412341234. Account number 501002345678.').txnIds, []);
  });

  test('amounts', () => {
    assert.deepEqual(d.amounts, [45000]);
    assert.deepEqual(cyberDetails('Pehle 5 hazaar, phir ₹20,000 aur 1.5 lakh rupaye kat gaye').amounts, [5000, 20000, 150000]);
  });

  test('account numbers, handles, banks and platforms', () => {
    assert.deepEqual(cyberDetails('He asked me to send it to account number 501002345678 in HDFC.').accounts, ['501002345678']);
    assert.deepEqual(cyberDetails('His Telegram id is crypto_guru99 and he also uses @fast.loans_help. My Instagram account is hacked.').handles, ['@fast.loans_help', 'Telegram: crypto_guru99']);
    assert.deepEqual(d.banks, ['State Bank of India']);
    assert.deepEqual(cyberDetails('From my Union Bank of India account through PhonePe').banks, ['Union Bank of India', 'PhonePe']);
    assert.deepEqual(d.platforms, ['WhatsApp', 'Phone call', 'UPI app', 'Website or link']);
  });
});

describe('the cyber complaint pack', () => {
  const local = analyze(FRAUD, [{ field: 'name', text: 'Asha Rao' }, { field: 'contact', text: '90000 11111' }], NOW);
  const cyber = detectCyber(FRAUD, local.complaint.offences)!;
  const pack = cyberPack({ cyber, complaint: local.complaint, story: FRAUD, said: ['Asha Rao', '90000 11111'] });
  const value = (id: string, p = pack) => p.find((f) => f.id === id)?.value;

  test('follows the portal’s order', () => {
    assert.deepEqual(
      pack.map((f) => f.id),
      ['category', 'when', 'platform', 'description', 'phones', 'upi', 'urls', 'amount', 'txnWhen', 'txn', 'bank', 'evidence'],
    );
    assert.equal(value('when'), 'Sunday, 29 November 2026, around 4:00 PM');
    assert.equal(value('amount'), '₹45,000');
    assert.equal(value('txn'), '412345678901');
    assert.equal(value('upi'), 'fraud.pay@okaxis');
    assert.match(packText(pack), /^Incident category: Online financial fraud – UPI fraud\n\nDate and time of incident: /);
  });

  test('the complainant’s own number is not a suspect’s number', () => {
    assert.equal(value('phones'), '+91 98765 43210');
  });

  test('a number the fraudster called from is the suspect’s, not the complainant’s phone', () => {
    const a = analyze(FRAUD, [], NOW);
    assert.equal(a.complaint.contact, '');
    assert.equal(value('phones', cyberPack({ cyber, complaint: a.complaint, story: FRAUD })), '+91 98765 43210');
    assert.equal(analyze('Mujhe 98765 43210 se call aaya aur OTP maanga', [], NOW).complaint.contact, '');
    assert.equal(analyze('I got a call from 98765 43210 about my KYC. My number is 90000 11111.', [], NOW).complaint.contact, '+91 90000 11111');
    assert.equal(analyze('Someone stole my bag. Call me on 98450 12345.', [], NOW).complaint.contact, '+91 98450 12345');
  });

  test('what is missing is marked, and the three askable details can be added', () => {
    const story = 'Someone cheated me online and 12,000 rupees were deducted from my account';
    const a = analyze(story, [], NOW);
    const c = detectCyber(story, a.complaint.offences)!;
    const bare = cyberPack({ cyber: c, complaint: a.complaint, story });
    assert.deepEqual(bare.filter((f) => f.missing).map((f) => f.id), ['when', 'platform', 'upi', 'txnWhen', 'txn', 'bank', 'evidence']);
    assert.deepEqual(bare.filter((f) => f.ask && f.missing).map((f) => f.ask), ['upi', 'txn', 'bank']);
    const filled = cyberPack({ cyber: c, complaint: a.complaint, story, extra: { txn: '4123 4567 8901.', bank: 'hdfc', upi: 'ramesh at okaxis' } });
    assert.equal(value('txn', filled), '412345678901');
    assert.equal(value('bank', filled), 'HDFC Bank');
    assert.equal(value('upi', filled), 'ramesh@okaxis');
  });

  test('a crime with no money lost has no transaction rows', () => {
    const story = 'My Instagram account was hacked';
    const p = cyberPack({ cyber: detect(story)!, complaint: analyze(story, [], NOW).complaint, story });
    assert.deepEqual(p.map((f) => f.id), ['category', 'when', 'platform', 'description', 'ids', 'evidence']);
  });

  test('AI wording is used for the description only when the cross-check passes', () => {
    const ai = (events: string): Analysis => ({
      mode: 'ai',
      complaint: { ...emptyComplaint(), events, offences: local.complaint.offences },
      questions: [],
      emergency: false,
    });
    const polished = 'The complainant states that a caller claiming to be from SBI obtained an OTP, after which ₹45,000 was debited.';
    const ok = crossCheck(ai(polished), local, FRAUD, [], NOW);
    assert.equal(value('description', cyberPack({ cyber, complaint: ok.complaint, story: FRAUD })), polished);
    // An amount and a name the person never said: the description falls back to their own words.
    const bad = crossCheck(ai('The complainant states that Rakesh Verma took ₹95,000 after obtaining an OTP.'), local, FRAUD, [], NOW);
    assert.ok(bad.complaint.uncertain.includes('events'));
    const p = cyberPack({ cyber, complaint: bad.complaint, story: FRAUD });
    assert.equal(value('description', p), FRAUD);
    assert.equal(value('amount', p), '₹45,000');
  });
});

describe('voice answers in the fast lane', () => {
  test('one “yes” or “haan” accepts the offer', () => {
    for (const said of ['Yes', 'yes please', 'haan', 'Haan ji', 'हाँ']) assert.equal(parseCommand(said), 'yes', said);
    for (const said of ['no', 'not now', '']) assert.notEqual(parseCommand(said), 'yes', said);
  });

  test('“I don’t know” leaves a detail missing', () => {
    for (const said of ['skip', 'no', 'I don’t know', "don't have it", 'pata nahi', 'नहीं पता', '']) assert.equal(declined(said), true, said);
    for (const said of ['412345678901', 'HDFC', 'ramesh at okaxis']) assert.equal(declined(said), false, said);
  });

  test('a UPI answer that is a phone number is kept as one', () => {
    assert.equal(tidyExtra('upi', '98765 43210'), '+91 98765 43210');
    assert.equal(tidyExtra('bank', 'my bank is Kotak'), 'Kotak Mahindra Bank');
    assert.equal(tidyExtra('txn', 'it starts with AX'), 'it starts with AX');
  });
});
