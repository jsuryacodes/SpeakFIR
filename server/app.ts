import express from 'express';
import type { ErrorRequestHandler, RequestHandler } from 'express';
import { fileURLToPath } from 'node:url';
import { analyze } from '../shared/extract.ts';
import { LANGS } from '../shared/langs.ts';
import { FIELDS, type Field } from '../shared/schema.ts';
import { createAI, describeError, fallbackReason, type AI, type AnalyzeInput, type Block, type Provider } from './ai.ts';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const FALLBACK = 'AI mode is not available right now, so SpeakFIR is using basic mode. Your complaint is still being prepared.';

/** Which AI provider the server can use, if any. Keys never leave the server. */
export function aiProvider(env: NodeJS.ProcessEnv = process.env): Provider | null {
  if (env.ANTHROPIC_API_KEY?.trim()) return 'anthropic';
  if (env.OPENAI_API_KEY?.trim()) return 'openai';
  return null;
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const isField = (v: unknown): v is Field => typeof v === 'string' && (FIELDS as readonly string[]).includes(v);
const langOf = (v: unknown) => (typeof v === 'string' && LANGS.some((l) => l.id === v) ? v : 'en');

/** Checks what the browser sent. Anything malformed is refused before it reaches the extractor or the AI. */
function readAnalyze(body: unknown): AnalyzeInput | null {
  if (!isObj(body) || typeof body.story !== 'string' || !body.story.trim() || body.story.length > 20_000) return null;
  if (body.answers !== undefined && !Array.isArray(body.answers)) return null;
  const answers = ((body.answers as unknown[]) ?? []).slice(0, 40).flatMap((a) =>
    isObj(a) && isField(a.field) && typeof a.text === 'string' && a.text.length <= 4000
      ? [{ field: a.field, text: a.text, skipped: a.skipped === true, question: typeof a.question === 'string' ? a.question.slice(0, 400) : undefined }]
      : [],
  );
  return { story: body.story, lang: langOf(body.lang), answers, final: body.final === true };
}

function readBlocks(body: unknown): Block[] | null {
  if (!isObj(body) || !Array.isArray(body.blocks) || body.blocks.length > 40) return null;
  const blocks = body.blocks.flatMap((b) =>
    isObj(b) && typeof b.id === 'string' && typeof b.label === 'string' && typeof b.text === 'string' && b.text.length <= 8000
      ? [{ id: b.id.slice(0, 40), label: b.label.slice(0, 200), text: b.text }]
      : [],
  );
  return blocks.length === body.blocks.length ? blocks : null;
}

/** AI calls cost the key's owner money: allow 40 per address every 10 minutes. */
function rateLimit(): RequestHandler {
  const hits = new Map<string, number[]>();
  return (req, res, next) => {
    const now = Date.now();
    const key = req.ip ?? 'unknown';
    const recent = (hits.get(key) ?? []).filter((t) => now - t < 600_000);
    if (recent.length >= 40) return res.status(429).json({ error: 'Too many requests. Please wait a few minutes.' });
    recent.push(now);
    hits.set(key, recent);
    if (hits.size > 5000) hits.clear(); // ponytail: in-memory and per process; use a shared store if this ever runs on several servers.
    next();
  };
}

export function createApp(env: NodeJS.ProcessEnv = process.env, ai: AI | null = null) {
  const app = express();
  const provider = ai?.provider ?? aiProvider(env);
  const model = ai ?? (provider ? createAI(env, provider) : null);
  app.disable('x-powered-by');

  app.use((_req, res, next) => {
    res.set({
      'Content-Security-Policy':
        "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
      'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff',
      'Permissions-Policy': 'microphone=(self), camera=(), geolocation=()',
    });
    next();
  });
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, ai: provider !== null, provider });
  });

  const limited = provider ? rateLimit() : ((_req, _res, next) => next()) as RequestHandler;

  // Reads the story and answers into a structured complaint plus the next questions.
  // Without a key, or when the AI fails or times out, the rule-based reader answers instead.
  app.post('/api/analyze', limited, async (req, res) => {
    const input = readAnalyze(req.body);
    if (!input) return res.status(400).json({ error: 'Send a story of up to 20,000 characters.' });
    const local = analyze(input.story, input.answers);
    if (!model) return res.json({ ...local, fallback: 'no-key' });
    // Nothing to read: the AI is not asked to answer a chatbot request, so it costs nothing and cannot be steered.
    if (local.offTopic) return res.json({ ...local, fallback: 'off-topic' });
    try {
      const result = await model.analyze(input);
      if (!result) throw new Error('reply did not match the schema');
      res.json(input.final ? { ...result, questions: [] } : result);
    } catch (e) {
      console.warn(`AI analyze failed: ${describeError(e)}`);
      res.json({ ...local, notice: FALLBACK, fallback: fallbackReason(e) });
    }
  });

  // Translates the finished complaint into the complainant's language (AI mode only).
  app.post('/api/translate', limited, async (req, res) => {
    const blocks = readBlocks(req.body);
    if (!blocks) return res.status(400).json({ error: 'Send up to 40 blocks of text.' });
    const lang = langOf((req.body as Record<string, unknown>).lang);
    if (!model || lang === 'en') return res.json({ mode: model ? 'ai' : 'basic', translation: null });
    try {
      const translation = await model.translate(lang, blocks);
      if (!translation) throw new Error('reply did not match the schema');
      res.json({ mode: 'ai', translation });
    } catch (e) {
      console.warn(`AI translate failed: ${describeError(e)}`);
      res.json({ mode: 'basic', translation: null, notice: 'The translation is not available right now. Your complaint in English is ready.' });
    }
  });

  // Polishes what the police said into formal English for the email to the SP (AI mode only). The client keeps
  // the person's own text whenever this returns nothing.
  app.post('/api/polish', limited, async (req, res) => {
    const text = (req.body as Record<string, unknown>)?.text;
    if (typeof text !== 'string' || !text.trim() || text.length > 1000) return res.status(400).json({ error: 'Send up to 1,000 characters.' });
    if (!model) return res.json({ text: null });
    try {
      res.json({ text: await model.polish(text) });
    } catch (e) {
      console.warn(`AI polish failed: ${describeError(e)}`);
      res.json({ text: null });
    }
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  app.use(
    express.static(dist, {
      index: false,
      setHeaders(res, path) {
        if (path.includes('/assets/')) res.set('Cache-Control', 'public, max-age=31536000, immutable');
      },
    }),
  );
  // The app has one page; every other GET gets it.
  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    res.set('Cache-Control', 'no-cache');
    res.sendFile('index.html', { root: dist }, (err) => err && next());
  });

  const onError: ErrorRequestHandler = (err, _req, res, _next) => {
    const status = Number(err?.status) || 500;
    res.status(status).json({
      error: err?.type === 'entity.too.large' ? 'That is too long to send.' : status < 500 ? 'Bad request' : 'Server error',
    });
  };
  app.use(onError);
  return app;
}
