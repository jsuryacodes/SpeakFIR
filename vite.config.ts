import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // An external register script: the Content-Security-Policy blocks inline scripts.
      injectRegister: 'script-defer',
      registerType: 'autoUpdate',
      workbox: {
        // The whole build, every font included, so the app opens and works in basic mode with no connection.
        globPatterns: ['**/*.{js,css,html,svg,png,woff,woff2,webmanifest}'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//],
        cleanupOutdatedCaches: true,
        // The AI is reached live; offline, the last answer to a GET stands in and the app falls back to basic mode.
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/api/'),
            method: 'GET',
            handler: 'NetworkFirst',
            options: { cacheName: 'api', networkTimeoutSeconds: 5 },
          },
        ],
      },
      manifest: {
        name: 'SpeakFIR: speak your complaint',
        short_name: 'SpeakFIR',
        description: "Speak your complaint. We'll write it properly.",
        start_url: '/',
        scope: '/',
        display: 'standalone',
        theme_color: '#1d2366',
        background_color: '#1d2366',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icons/maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
          { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  // Keep every font as a file: the Content-Security-Policy does not allow data: fonts, and files cache better.
  build: { assetsInlineLimit: (file) => (/\.woff2?$/.test(file) ? false : undefined) },
  // `npm run api` serves /api on :3000 while `npm run dev` serves the app.
  server: { proxy: { '/api': 'http://localhost:3000' } },
});
