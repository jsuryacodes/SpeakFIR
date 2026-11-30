// Builds SpeakFIR for Vercel in the Build Output API v3 format:
// the web app goes to the CDN, and the Express API is bundled with its dependencies into one Node.js function.
// Bundling here (with Vite, which already builds the app) avoids compiling TypeScript at deploy time.
import { cp, mkdir, rm, writeFile } from 'node:fs/promises';
import { build } from 'vite';

const out = '.vercel/output';
const fn = `${out}/functions/api.func`;

// Same headers the Express server sends in Docker (server/app.ts), applied to every response on Vercel.
const security = {
  'Content-Security-Policy':
    "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'Permissions-Policy': 'microphone=(self), camera=(), geolocation=()',
};

await rm(out, { recursive: true, force: true });

await build(); // the web app, into dist/
await cp('dist', `${out}/static`, { recursive: true });

await build({
  configFile: false,
  logLevel: 'warn',
  publicDir: false,
  ssr: { noExternal: true, target: 'node' },
  build: {
    ssr: 'server/vercel.ts',
    outDir: fn,
    emptyOutDir: true,
    target: 'node24',
    minify: false,
    rolldownOptions: {
      output: {
        format: 'es',
        entryFileNames: 'index.mjs',
        // CommonJS dependencies (Express) call require() for Node built-ins.
        banner: "import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);",
      },
    },
  },
});
await writeFile(
  `${fn}/.vc-config.json`,
  JSON.stringify({ runtime: 'nodejs24.x', handler: 'index.mjs', launcherType: 'Nodejs', shouldAddHelpers: false, maxDuration: 60 }),
);

await mkdir(out, { recursive: true });
await writeFile(
  `${out}/config.json`,
  JSON.stringify(
    {
      version: 3,
      routes: [
        { src: '^/assets/(.*)$', headers: { 'Cache-Control': 'public, max-age=31536000, immutable' }, continue: true },
        { src: '^/(.*)$', headers: security, continue: true },
        { src: '^/api(?:/.*)?$', dest: '/api' },
        { handle: 'filesystem' },
        // The app has one page: every other path gets it.
        { src: '^/(.*)$', dest: '/index.html' },
      ],
    },
    null,
    2,
  ),
);
console.log(`Vercel build output written to ${out}`);
