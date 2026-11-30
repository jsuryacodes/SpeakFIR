import assert from 'node:assert/strict';
import { afterEach, describe, test } from 'node:test';
import { parseDraft, readLang } from '../src/flow.ts';
import { parseSaved } from '../src/letter.ts';
import { store } from '../src/store.ts';

// Regression tests for the QA sweep of 30 November 2026. Each block names the bug it guards.

describe('storage can be damaged, blocked or full without breaking the app', () => {
  const g = globalThis as { window?: unknown };
  afterEach(() => delete g.window);

  test('an unknown saved language is ignored (it used to blank the app)', () => {
    assert.equal(readLang('xx'), null);
    assert.equal(readLang(null), null);
    assert.equal(readLang('ur'), 'ur');
  });

  test('damaged saved complaints are dropped, good ones kept (a null entry used to blank the app)', () => {
    const good = { ref: 'SFIR-2026-111111', createdAt: '2026-11-30T10:00:00.000Z', lang: 'hi', story: 's', complaint: { place: 'Near the market' } };
    const list = parseSaved(
      JSON.stringify([null, 5, 'x', good, { ...good }, { ref: 'SFIR-2026-222222', createdAt: 'not a date', complaint: {} }, { ref: 'SFIR-2026-333333', createdAt: good.createdAt }]),
    );
    assert.deepEqual(list.map((s) => s.ref), ['SFIR-2026-111111']);
    assert.equal(list[0].complaint.place, 'Near the market');
    assert.equal(list[0].complaint.name, '');
    assert.deepEqual(list[0].complaint.offences, []);
    assert.deepEqual(parseSaved('{not json'), []);
    assert.deepEqual(parseSaved('{"a":1}'), []);
    assert.equal(parseSaved(JSON.stringify([{ ...good, lang: 'xx' }]))[0].lang, 'en');
  });

  test('a damaged draft is dropped or cleaned (it used to crash "Continue it")', () => {
    assert.equal(parseDraft(JSON.stringify({ story: 12345, answers: 'nope' })), null);
    assert.equal(parseDraft(JSON.stringify({ story: '   ' })), null);
    assert.equal(parseDraft('{broken'), null);
    const d = parseDraft(JSON.stringify({ story: 'My phone was taken', answers: [{ field: 'name', text: 'Sunita' }, { field: 'bogus', text: 'x' }, null], edits: { place: 'Near the gate', nope: 'x', when: 5 } }));
    assert.deepEqual(d, { story: 'My phone was taken', answers: [{ field: 'name', text: 'Sunita', skipped: false }], edits: { place: 'Near the gate' } });
  });

  test('blocked storage reads as empty and full storage reports failure, never throws', () => {
    g.window = {
      get localStorage() {
        throw new Error('SecurityError: access is denied');
      },
    };
    assert.equal(store.get('speakfir:lang'), null);
    assert.equal(store.set('speakfir:lang', 'en'), false);
    assert.doesNotThrow(() => store.remove('speakfir:draft'));
    g.window = {
      localStorage: {
        getItem: () => null,
        setItem: () => {
          throw new Error('QuotaExceededError');
        },
        removeItem: () => {},
      },
    };
    assert.equal(store.set('speakfir:draft', 'x'), false);
  });
});
