import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { after, before, describe, test } from 'node:test';
import type { AI } from '../server/ai.ts';
import { toAnalysis } from '../server/ai.ts';
import { aiProvider, createApp } from '../server/app.ts';
import { emptyComplaint } from '../shared/schema.ts';

/** Starts the app on a free port; returns a fetch helper and a stop function. */
async function serve(env: NodeJS.ProcessEnv = {}, ai: AI | null = null) {
  const server = createApp(env, ai).listen(0);
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const call = (path: string, body?: unknown, raw?: string) =>
    fetch(base + path, body === undefined && raw === undefined ? {} : {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: raw ?? JSON.stringify(body),
    });
  return { call, stop: () => new Promise((r) => server.close(r)) };
}

const STORY = 'Kal raat 9 baje MG Road bus stop ke paas do ladkon ne mera phone chheen liya';

describe('basic mode (no keys, no .env)', () => {
  let api: Awaited<ReturnType<typeof serve>>;
  before(async () => (api = await serve({})));
  after(() => api.stop());

  test('health reports basic mode', async () => {
    const res = await api.call('/api/health');
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true, ai: false, provider: null });
  });

  test('security headers are set', async () => {
    const res = await api.call('/api/health');
    assert.match(res.headers.get('content-security-policy') ?? '', /default-src 'self'/);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('x-powered-by'), null);
  });

  test('analyze reads a Hinglish story with the rule-based extractor', async () => {
    const res = await api.call('/api/analyze', { story: STORY, lang: 'hinglish', answers: [] });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.mode, 'basic');
    assert.equal(data.complaint.place, 'Near MG Road bus stop');
    assert.equal(data.complaint.offences[0].section, 'BNS 304');
    assert.ok(data.questions.some((q: { field: string }) => q.field === 'name'));
  });

  test('answers are applied and answered fields are not asked again', async () => {
    const res = await api.call('/api/analyze', { story: STORY, lang: 'hinglish', answers: [{ field: 'name', text: 'Sunita' }] });
    const data = await res.json();
    assert.equal(data.complaint.name, 'Sunita');
    assert.ok(!data.questions.some((q: { field: string }) => q.field === 'name'));
  });

  test('bad input is refused', async () => {
    assert.equal((await api.call('/api/analyze', { story: '' })).status, 400);
    assert.equal((await api.call('/api/analyze', { story: 42 })).status, 400);
    assert.equal((await api.call('/api/analyze', { story: 'x', answers: 'nope' })).status, 400);
    assert.equal((await api.call('/api/analyze', undefined, '{not json')).status, 400);
    assert.equal((await api.call('/api/analyze', { story: 'x'.repeat(20_001) })).status, 400);
  });

  test('oversized bodies get a clear error', async () => {
    const res = await api.call('/api/analyze', { story: 'x'.repeat(150_000) });
    assert.equal(res.status, 413);
    assert.match((await res.json()).error, /too long/);
  });

  test('translate without a key returns no translation, not an error', async () => {
    const res = await api.call('/api/translate', { lang: 'hi', blocks: [{ id: 'a', label: 'Place', text: 'Near the market' }] });
    assert.deepEqual(await res.json(), { mode: 'basic', translation: null });
  });

  test('unknown API routes are JSON 404s', async () => {
    const res = await api.call('/api/nope');
    assert.equal(res.status, 404);
    assert.deepEqual(await res.json(), { error: 'Not found' });
  });
});

describe('AI mode', () => {
  test('a key in the environment turns AI mode on; Anthropic wins when both are set', () => {
    assert.equal(aiProvider({}), null);
    assert.equal(aiProvider({ OPENAI_API_KEY: 'x' }), 'openai');
    assert.equal(aiProvider({ ANTHROPIC_API_KEY: 'x', OPENAI_API_KEY: 'y' }), 'anthropic');
    assert.equal(aiProvider({ ANTHROPIC_API_KEY: '  ' }), null);
  });

  test('the AI reading is returned as is', async () => {
    const c = emptyComplaint();
    c.events = 'The complainant states that two men snatched her phone.';
    const ai = {
      provider: 'anthropic',
      analyze: async () => ({ mode: 'ai' as const, complaint: c, questions: [{ field: 'name' as const, text: 'Aapka naam?' }], emergency: false }),
      translate: async () => null,
    } as unknown as AI;
    const api = await serve({}, ai);
    const data = await (await api.call('/api/analyze', { story: STORY, lang: 'hinglish' })).json();
    assert.equal(data.mode, 'ai');
    assert.equal(data.questions[0].text, 'Aapka naam?');
    await api.stop();
  });

  test('an AI failure or timeout falls back to basic mode with a message, never a crash', async () => {
    const ai = {
      provider: 'anthropic',
      analyze: async () => {
        throw new Error('timeout');
      },
      translate: async () => {
        throw new Error('timeout');
      },
      polish: async () => {
        throw new Error('timeout');
      },
    } as unknown as AI;
    const api = await serve({}, ai);
    const data = await (await api.call('/api/analyze', { story: STORY })).json();
    assert.equal(data.mode, 'basic');
    assert.match(data.notice, /basic mode/);
    assert.equal(data.complaint.place, 'Near MG Road bus stop');
    const tr = await (await api.call('/api/translate', { lang: 'hi', blocks: [{ id: 'a', label: '', text: 'Hi' }] })).json();
    assert.equal(tr.translation, null);
    assert.match(tr.notice, /not available/);
    const po = await (await api.call('/api/polish', { text: 'Thana bola yahan nahi hoga' })).json();
    assert.equal(po.text, null);
    await api.stop();
  });
});

describe('validating what the AI returns', () => {
  test('keeps only curated offences, at most three, with sections from the list', () => {
    const c = Object.fromEntries(Object.keys(emptyComplaint()).filter((k) => k !== 'offences' && k !== 'uncertain').map((k) => [k, '']));
    const out = toAnalysis(
      {
        complaint: { ...c, place: 'Near the market' },
        uncertain: ['place', 'when', 'nonsense'],
        offences: [
          { id: 'murder', reason: 'not on the list' },
          { id: 'theft', reason: 'Phone taken' },
          { id: 'theft', reason: 'duplicate' },
          { id: 'hurt', reason: 'Slapped' },
          { id: 'mischief', reason: 'Window broken' },
          { id: 'stalking', reason: 'fourth one' },
        ],
        questions: [
          { field: 'name', text: 'Your name?' },
          { field: 'place', text: 'Already answered' },
          { field: 'bogus', text: 'x' },
        ],
        emergency: 'yes',
      },
      new Set(['place']),
    );
    assert.ok(out);
    assert.deepEqual(out.complaint.offences.map((o) => o.id), ['theft', 'hurt', 'mischief']);
    assert.equal(out.complaint.offences[0].section, 'BNS 303');
    assert.deepEqual(out.complaint.uncertain, ['place']);
    assert.deepEqual(out.questions, [{ field: 'name', text: 'Your name?' }]);
    assert.equal(out.emergency, false);
  });

  test('rejects replies that are not a complaint', () => {
    assert.equal(toAnalysis(null, new Set()), null);
    assert.equal(toAnalysis({ complaint: 'text' }, new Set()), null);
  });
});
