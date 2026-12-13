import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, test } from 'node:test';
import { analyze } from '../shared/extract.ts';
import { encodeSeal, fingerprint, sealOf, verifyCode } from '../shared/seal.ts';
import { isKept, laterRecord, loadSaved, parseSaved, saveComplaint, storeSaved, type Saved } from '../src/letter.ts';

const g = globalThis as { window?: unknown };
let data = new Map<string, string>();
beforeEach(() => {
  data = new Map();
  const area = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k) };
  g.window = { localStorage: area, sessionStorage: area };
});
afterEach(() => delete g.window);

const story = 'Yesterday around 9 pm my husband slapped me at home and threatened to kill me';
const saved: Saved = { ref: 'SFIR-2026-123456', createdAt: '2026-12-13T08:30:00.000Z', lang: 'en', story, complaint: analyze(story, []).complaint };
const when = new Date('2026-12-13T09:00:00.000Z');

describe('save for later', () => {
  test('records the time and the complaint’s existing SHA-256 fingerprint', async () => {
    const later = await laterRecord(saved, when);
    assert.equal(later.at, '2026-12-13T09:00:00.000Z');
    assert.match(later.hash, /^[0-9a-f]{64}$/);
    assert.equal(later.hash, await fingerprint(saved)); // the same hash the letter and the QR code carry
  });

  test('the saved hash passes the /verify check, and fails once the text is changed', async () => {
    const { hash } = await laterRecord(saved, when);
    const check = await verifyCode(await encodeSeal(sealOf(saved), hash), hash);
    assert.equal(check.status, 'unchanged');
    const changed = { ...saved, complaint: { ...saved.complaint, events: `${saved.complaint.events} He was not at home.` } };
    assert.notEqual((await laterRecord(changed, when)).hash, hash);
    assert.equal((await verifyCode(await encodeSeal(sealOf(changed), hash))).status, 'modified');
  });

  test('saving at another time gives the same hash: it depends only on the complaint', async () => {
    assert.equal((await laterRecord(saved, new Date('2027-01-01T00:00:00.000Z'))).hash, (await laterRecord(saved, when)).hash);
  });

  test('it is kept on the device with its timestamp and hash, and read back intact', async () => {
    const later = await laterRecord(saved, when);
    assert.equal(storeSaved([{ ...saved, later }]), true);
    assert.deepEqual(loadSaved()[0].later, later);
    assert.equal(loadSaved()[0].complaint.events, saved.complaint.events);
  });

  test('a discreet-mode complaint is kept only once the person chooses Save for later', async () => {
    const discreet: Saved = { ...saved, discreet: true };
    assert.equal(isKept(discreet), false);
    storeSaved([discreet]);
    assert.deepEqual(loadSaved(), []);
    const kept = { ...discreet, later: await laterRecord(discreet, when) };
    assert.equal(isKept(kept), true);
    storeSaved([kept]);
    assert.deepEqual(loadSaved().map((s) => [s.ref, s.discreet, s.later?.hash]), [[saved.ref, true, kept.later.hash]]);
  });

  test('a damaged record is dropped, not trusted', () => {
    const read = (later: unknown) => parseSaved(JSON.stringify([{ ...saved, later }]))[0].later;
    assert.equal(read({ at: 'yesterday', hash: 'a'.repeat(64) }), undefined);
    assert.equal(read({ at: when.toISOString(), hash: 'not a hash' }), undefined);
    assert.equal(read('x'), undefined);
  });

  test('changing the complaint afterwards drops the old record, so a stale hash is never shown', async () => {
    const list = [{ ...saved, later: await laterRecord(saved, when) }];
    const same = saveComplaint(list, { lang: 'en', complaint: saved.complaint, story }, saved.ref);
    assert.ok(same.list[0].later);
    const edited = saveComplaint(list, { lang: 'en', complaint: { ...saved.complaint, place: 'Near the temple' }, story }, saved.ref);
    assert.equal(edited.list[0].later, undefined);
  });
});
