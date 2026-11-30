import express from 'express';
import type { ErrorRequestHandler } from 'express';
import { fileURLToPath } from 'node:url';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));

/** Which AI provider the server can use, if any. Keys never leave the server. */
export function aiProvider(env: NodeJS.ProcessEnv = process.env) {
  if (env.ANTHROPIC_API_KEY?.trim()) return 'anthropic' as const;
  if (env.OPENAI_API_KEY?.trim()) return 'openai' as const;
  return null;
}

export function createApp(env: NodeJS.ProcessEnv = process.env) {
  const app = express();
  const provider = aiProvider(env);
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
