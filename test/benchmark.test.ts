import assert from 'node:assert/strict';
import { test } from 'node:test';
import { STORIES, isRight, score } from '../shared/benchmark/score.ts';
import { analyze } from '../shared/extract.ts';

test('every labelled story is well formed', () => {
  assert.ok(STORIES.length >= 30);
  assert.equal(new Set(STORIES.map((s) => s.id)).size, STORIES.length);
  for (const s of STORIES) {
    assert.ok(s.story.trim() && Object.keys(s.expect).length, s.id);
    for (const v of Object.values(s.expect)) assert.ok(Array.isArray(v) && v.length, s.id);
  }
});

test('the scorer ignores case and punctuation, and an empty output is never right', () => {
  const a = analyze('Two men snatched my phone worth 15000 rupees near MG Road at 9 pm');
  assert.ok(isRight(a, 'property', ['15,000']));
  assert.ok(isRight(a, 'when', ['9:00 pm']));
  assert.ok(isRight(a, 'offence', ['BNS 304']));
  assert.ok(!isRight(a, 'name', ['']));
  // A story with no reading at all counts every label as a miss.
  assert.equal(score([null], STORIES.slice(0, 1)).overall.right, 0);
});

test('the offline reader keeps at least 80% on the benchmark', () => {
  const s = score(STORIES.map((x) => analyze(x.story)));
  assert.ok(s.overall.right / s.overall.total >= 0.8, `${s.overall.right}/${s.overall.total}`);
});
