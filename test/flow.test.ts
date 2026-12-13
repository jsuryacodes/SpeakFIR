import assert from 'node:assert/strict';
import { afterEach, describe, test } from 'node:test';
import { alertStep, parseDraft, readEntry, readLang, resolveEntry, type Entry } from '../src/flow.ts';
import { parseSaved, saveComplaint } from '../src/letter.ts';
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
    assert.deepEqual(d, { story: 'My phone was taken', answers: [{ field: 'name', text: 'Sunita', skipped: false }], edits: { place: 'Near the gate' }, flow: '' });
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

describe('Back, Forward and reload always land on a screen that works', () => {
  const now = (o: Partial<{ flow: string; hasStory: boolean; refs: string[] }> = {}) => ({
    flow: o.flow ?? 'f2',
    hasStory: o.hasStory ?? true,
    hasRef: (ref: string) => (o.refs ?? ['SFIR-2026-111111']).includes(ref),
  });

  test('the #main skip link entry is not ours and is ignored (it used to send people to Start)', () => {
    assert.equal(readEntry(null), null);
    assert.equal(readEntry({ screen: 'nope' }), null);
    assert.deepEqual(readEntry({ screen: 'confirm', ref: 'SFIR-2026-111111', extra: 1 }), { screen: 'confirm', ref: 'SFIR-2026-111111' });
  });

  test('steps of an earlier complaint go to Start, not to an empty review that could be saved', () => {
    for (const screen of ['story', 'questions', 'review'] as const) {
      assert.deepEqual(resolveEntry({ screen, flow: 'f1' }, now()), { screen: 'start' });
    }
  });

  test('questions or review with no story go back to the story, never to questions for an empty story', () => {
    assert.deepEqual(resolveEntry({ screen: 'questions', flow: 'f2' }, now({ hasStory: false })), { screen: 'story', flow: 'f2' });
    assert.deepEqual(resolveEntry({ screen: 'review', flow: 'f2' }, now({ hasStory: false })), { screen: 'story', flow: 'f2' });
    const ok: Entry = { screen: 'review', flow: 'f2' };
    assert.equal(resolveEntry(ok, now()), ok);
  });

  test('a deleted complaint opens My complaints instead of a blank page', () => {
    assert.deepEqual(resolveEntry({ screen: 'confirm', ref: 'SFIR-2026-999999' }, now()), { screen: 'complaints' });
    assert.deepEqual(resolveEntry({ screen: 'confirm' }, now()), { screen: 'complaints' });
    const open: Entry = { screen: 'confirm', ref: 'SFIR-2026-111111' };
    assert.equal(resolveEntry(open, now()), open);
  });

  test('a reload keeps the draft of the same complaint, with its AI reading and saved reference', () => {
    const remote = { analysis: { mode: 'ai', complaint: { place: 'Near the gate', uncertain: ['place', 'bogus'] }, questions: [{ field: 'name', text: 'Your name?' }, { field: 'x' }], emergency: true }, final: false };
    const d = parseDraft(JSON.stringify({ story: 'My phone was taken', answers: [], edits: {}, flow: 'f2', remote, savedAs: 'SFIR-2026-111111' }));
    assert.equal(d?.flow, 'f2');
    assert.equal(d?.savedAs, 'SFIR-2026-111111');
    assert.deepEqual(d?.remote?.analysis.questions, [{ field: 'name', text: 'Your name?' }]);
    assert.deepEqual(d?.remote?.analysis.complaint.uncertain, ['place']);
    assert.equal(d?.remote?.analysis.emergency, true);
    assert.equal(parseDraft(JSON.stringify({ story: 's', remote: { analysis: 'x', final: true } }))?.remote, undefined);
    // The reloaded entry belongs to the draft's complaint, so it stays where it was.
    const entry: Entry = { screen: 'questions', flow: 'f2' };
    assert.equal(resolveEntry(entry, now({ flow: d!.flow })), entry);
  });
});

describe('confirming the same complaint again', () => {
  const data = { lang: 'hi' as const, story: 'My phone was taken', complaint: { ...parseSaved(JSON.stringify([{ ref: 'r', createdAt: '2026-11-30T10:00:00Z', complaint: { place: 'Near the gate' } }]))[0].complaint } };

  test('updates the saved complaint instead of adding a copy with a new reference (it used to duplicate)', () => {
    const first = saveComplaint([], data, null, new Date('2026-11-30T10:00:00Z'));
    assert.equal(first.list.length, 1);
    const withExtras = first.list.map((s) => ({ ...s, translation: [{ id: 'to', label: 'To', text: 'x' }], done: ['0'] }));
    const again = saveComplaint(withExtras, data, first.ref);
    assert.equal(again.ref, first.ref);
    assert.equal(again.list.length, 1);
    assert.deepEqual(again.list[0].translation, [{ id: 'to', label: 'To', text: 'x' }], 'unchanged: the translation is kept');
    const changed = saveComplaint(withExtras, { ...data, complaint: { ...data.complaint, place: 'Near the bus stop' } }, first.ref);
    assert.equal(changed.list.length, 1);
    assert.equal(changed.list[0].complaint.place, 'Near the bus stop');
    assert.equal(changed.list[0].translation, undefined, 'changed: translate again');
    assert.equal(changed.list[0].done, undefined);
    assert.equal(changed.list[0].createdAt, first.list[0].createdAt);
  });

  test('a new complaint, or one whose saved copy was deleted, gets a new reference', () => {
    const a = saveComplaint([], data, null);
    const b = saveComplaint(a.list, data, null);
    assert.equal(b.list.length, 2);
    const c = saveComplaint([], data, a.ref);
    assert.deepEqual(c.list.map((s) => s.ref), [c.ref]);
  });
});

describe('the 112 card after "I\u2019m safe"', () => {
  test('new danger words bring it back even after the earlier ones were deleted (they used to be ignored)', () => {
    let safeAt = 1; // "he is following me" was on screen when the person said they were safe
    let step = alertStep(1, safeAt);
    assert.equal(step.raise, false, 'the same words do not bring it back');
    step = alertStep(0, safeAt); // the sentence is deleted
    safeAt = step.safeAt;
    assert.equal(safeAt, 0);
    assert.equal(alertStep(1, safeAt).raise, true, '"help me" typed afterwards brings it back');
  });
});
