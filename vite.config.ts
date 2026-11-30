import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // `npm run api` serves /api on :3000 while `npm run dev` serves the app.
  server: { proxy: { '/api': 'http://localhost:3000' } },
});
