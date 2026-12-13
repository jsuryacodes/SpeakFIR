import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SOURCES, STATS, TIMELINE, FUNNEL, WOMEN, CYBER, LANGUAGE } from '../src/about/data.ts';

test('every figure on /about cites a source, and each source is listed once', () => {
  for (const x of [...STATS, FUNNEL, WOMEN, CYBER, LANGUAGE, ...TIMELINE.filter((m) => !m.final)]) assert.ok(x.sources.length > 0);
  assert.equal(new Set(SOURCES.map((s) => s.url)).size, SOURCES.length);
  assert.ok(SOURCES.every((s) => s.url.startsWith('https://')));
});
