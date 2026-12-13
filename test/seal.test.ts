import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { canonical, encodeSeal, fingerprint, fingerprintCode, sealOf, shortHash, verifyCode } from '../shared/seal.ts';
import { emptyComplaint } from '../shared/schema.ts';

const complaint = {
  ...emptyComplaint(),
  name: 'Priya Sharma',
  when: 'Sunday, 29 November 2026, around 9:00 PM',
  place: 'Near Sector 18 market',
  events: 'दो लोगों ने मेरा फ़ोन छीन लिया।',
  property: 'Mobile phone. Approximate value: ₹5,000.',
  offences: [{ id: 'snatching', section: 'BNS 304', title: 'Snatching', reason: 'Something was grabbed from you suddenly or by force.' }],
  uncertain: ['place' as const],
};
const saved = { ref: 'SFIR-2026-482915', createdAt: '2026-11-30T04:30:00.000Z', complaint };

describe('fingerprint', () => {
  test('canonical JSON sorts keys at every level', () => {
    assert.equal(canonical({ b: 1, a: { d: [2, { z: 1, y: 2 }], c: 'x' } }), '{"a":{"c":"x","d":[2,{"y":2,"z":1}]},"b":1}');
  });

  test('is a stable SHA-256: same complaint, same fingerprint, whatever the key order or review marks', async () => {
    const h = await fingerprint(saved);
    assert.match(h, /^[0-9a-f]{64}$/);
    const reordered = { complaint: { ...Object.fromEntries(Object.entries(complaint).reverse()), uncertain: [] }, createdAt: saved.createdAt, ref: saved.ref };
    assert.equal(await fingerprint(reordered as unknown as typeof saved), h);
    assert.equal(shortHash(h), `${h.slice(0, 4)} ${h.slice(4, 8)} ${h.slice(8, 12)}`);
  });

  test('changes with any change to the complaint, its time or its reference', async () => {
    const h = await fingerprint(saved);
    assert.notEqual(await fingerprint({ ...saved, complaint: { ...complaint, property: 'Mobile phone. Approximate value: ₹50,000.' } }), h);
    assert.notEqual(await fingerprint({ ...saved, createdAt: '2026-11-30T04:31:00.000Z' }), h);
    assert.notEqual(await fingerprint({ ...saved, ref: 'SFIR-2026-482916' }), h);
  });
});

describe('verify', () => {
  test('a code made from a complaint checks as unchanged, with or without the link around it', async () => {
    const h = await fingerprint(saved);
    const code = await encodeSeal(sealOf(saved), h);
    assert.match(code, /^1\.[\w-]+$/);
    const r = await verifyCode(`https://speakfir.vercel.app/verify#${code}`);
    assert.equal(r.status, 'unchanged');
    assert.equal(r.status === 'unchanged' && r.seal.complaint.events, complaint.events);
    assert.equal((await verifyCode(code, shortHash(h))).status, 'unchanged');
  });

  test('a code whose text was changed checks as modified', async () => {
    const h = await fingerprint(saved);
    const forged = await encodeSeal(sealOf({ ...saved, complaint: { ...complaint, name: 'Someone Else' } }), h);
    assert.equal((await verifyCode(forged)).status, 'modified');
  });

  test('a code re-made with a new fingerprint is caught by the one printed on the letter', async () => {
    const printed = shortHash(await fingerprint(saved));
    const changed = { ...saved, complaint: { ...complaint, name: 'Someone Else' } };
    const remade = await encodeSeal(sealOf(changed), await fingerprint(changed));
    assert.equal((await verifyCode(remade)).status, 'unchanged');
    assert.equal((await verifyCode(remade, printed)).status, 'modified');
  });

  test('fingerprint-only codes and nonsense', async () => {
    const h = await fingerprint(saved);
    assert.deepEqual(await verifyCode(fingerprintCode(saved.ref, h)), { status: 'fingerprint', ref: saved.ref, claimed: h });
    assert.equal((await verifyCode('hello')).status, 'invalid');
    assert.equal((await verifyCode('1.not-deflate')).status, 'invalid');
    assert.equal((await verifyCode('')).status, 'invalid');
  });
});
