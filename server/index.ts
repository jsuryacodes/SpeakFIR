import { aiProvider, createApp } from './app.ts';

const port = Number(process.env.PORT) || 3000;
const provider = aiProvider();

createApp().listen(port, () => {
  console.log(`SpeakFIR is running on http://localhost:${port}`);
  console.log(provider ? `AI mode is on (${provider}).` : 'Basic mode: add an API key to .env for AI mode.');
});
