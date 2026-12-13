import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, test } from 'node:test';
import { emptyComplaint } from '../shared/schema.ts';
import { suggestsDiscreet } from '../shared/safe.ts';
import { DRAFT_KEY, EXIT_URL, bounceBack, draftArea, quickExit, readDraft, tripleCounter, voiceLevel } from '../src/discreet.ts';
import { loadSaved, saveComplaint, storeSaved } from '../src/letter.ts';

/** A stand-in for localStorage and sessionStorage. */
const fakeStorage = () => {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  };
};

const g = globalThis as { window?: unknown };
let local = fakeStorage();
let tab = fakeStorage();
beforeEach(() => {
  local = fakeStorage();
  tab = fakeStorage();
  g.window = { localStorage: local, sessionStorage: tab };
});
afterEach(() => delete g.window);

describe('discreet mode leaves no history on the device', () => {
  const data = { lang: 'en' as const, complaint: { ...emptyComplaint(), events: 'My husband beats me.' }, story: 'My husband beats me.' };

  test('a complaint made in discreet mode is never written to "My complaints"', () => {
    const { list, ref } = saveComplaint([], { ...data, discreet: true }, null);
    assert.equal(list[0].ref, ref); // it is open on screen…
    assert.equal(storeSaved(list), true);
    assert.deepEqual(loadSaved(), []); // …but not on the device
    assert.doesNotMatch(local.data.get('speakfir:complaints') ?? '', /husband/);
  });

  test('complaints saved earlier stay, and an ordinary one is still saved', () => {
    const first = saveComplaint([], data, null);
    const second = saveComplaint(first.list, { ...data, discreet: true }, null);
    storeSaved(second.list);
    assert.deepEqual(loadSaved().map((s) => s.ref), [first.ref]);
  });

  test('confirming a discreet complaint again keeps it off the device', () => {
    const first = saveComplaint([], { ...data, discreet: true }, null);
    const again = saveComplaint(first.list, { ...data, complaint: { ...data.complaint, place: 'At home' }, discreet: true }, first.ref);
    storeSaved(again.list);
    assert.equal(again.list.length, 1);
    assert.deepEqual(loadSaved(), []);
  });

  test('the unfinished complaint lives in the tab only, and is still found after a reload', () => {
    draftArea(true).set(DRAFT_KEY, '{"story":"x"}');
    assert.equal(local.data.size, 0);
    assert.equal(tab.data.get(DRAFT_KEY), '{"story":"x"}');
    assert.equal(readDraft(), '{"story":"x"}');
    draftArea(false).set(DRAFT_KEY, '{"story":"y"}');
    assert.equal(local.data.get(DRAFT_KEY), '{"story":"y"}');
  });

  test('the voice is quiet or off in discreet mode, and normal otherwise', () => {
    assert.equal(voiceLevel(false, 'off'), 1);
    assert.equal(voiceLevel(true, 'off'), 0);
    assert.ok(voiceLevel(true, 'quiet') > 0 && voiceLevel(true, 'quiet') <= 0.3);
  });
});

describe('quick exit', () => {
  test('clears every draft and replaces the page, so Back does not return to it', () => {
    local.setItem(DRAFT_KEY, 'a');
    tab.setItem(DRAFT_KEY, 'b');
    const went: string[] = [];
    quickExit({ replace: (url) => void went.push(String(url)) });
    assert.deepEqual(went, [EXIT_URL]);
    assert.equal(readDraft(), null);
    assert.doesNotMatch(EXIT_URL, /fir|police|speakfir/i);
  });

  test('Back or Forward into an older step of the app leaves again', () => {
    const went: string[] = [];
    const loc = { replace: (url: string | URL) => void went.push(String(url)) };
    assert.equal(bounceBack('back_forward', loc), false); // no quick exit happened
    quickExit(loc);
    assert.equal(bounceBack('back_forward', loc), true);
    assert.equal(bounceBack('back_forward', loc), true); // however many times
    assert.deepEqual(went, [EXIT_URL, EXIT_URL, EXIT_URL]);
  });

  test('opening the app afresh after a quick exit works as usual', () => {
    const loc = { replace: () => assert.fail('must not leave') };
    quickExit({ replace: () => {} });
    assert.equal(bounceBack('navigate', loc), false);
    assert.equal(bounceBack('back_forward', loc), false); // the mark is gone
  });

  test('three presses in a row count; slow or scattered ones do not', () => {
    const press = tripleCounter(1500);
    assert.deepEqual([0, 400, 800].map(press), [false, false, true]);
    assert.deepEqual([5000, 5400].map(press), [false, false]); // starts again after an exit
    const slow = tripleCounter(1500);
    assert.deepEqual([0, 1000, 2000, 3000].map(slow), [false, false, false, false]);
    assert.equal(slow(3200), true);
  });
});

describe('when discreet mode is offered', () => {
  test('harassment, stalking, cruelty and assault on modesty', () => {
    for (const t of [
      'My boss keeps sending me dirty messages',
      'A man keeps following me from the bus stop',
      'They are demanding dowry and threw me out',
      'He groped me in the lift',
      'Woh mera peecha karta hai',
    ])
      assert.equal(suggestsDiscreet(t), true, t);
  });

  test('words like husband, in-laws and at home', () => {
    for (const t of ['It is about my husband', 'My in-laws took my jewellery', 'It happened at home last night', 'mere pati ne', 'ससुराल में', 'ghar par hua'])
      assert.equal(suggestsDiscreet(t), true, t);
  });

  test('AI mode: the suggested sections count even when the words are not known', () => {
    assert.equal(suggestsDiscreet('அவர் என்னை பின்தொடர்கிறார்', [{ id: 'stalking' }]), true);
    assert.equal(suggestsDiscreet('அவர் என் பணத்தை எடுத்தார்', [{ id: 'theft' }]), false);
  });

  test('an ordinary theft or fraud does not bring it up', () => {
    for (const t of ['Two men on a bike snatched my phone near the bus stop', 'Someone took money from my account with an OTP', 'My homework was stolen'])
      assert.equal(suggestsDiscreet(t), false, t);
  });
});
