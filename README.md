# SpeakFIR

**Speak your complaint. We’ll write it properly.**

**Live: [speakfir.vercel.app](https://speakfir.vercel.app)** (basic mode; it runs over HTTPS, so voice typing works on phones too).

SpeakFIR is a voice-first web app that helps people in India prepare a clear, complete police complaint (the information for an FIR) just by speaking, in their own language. It works in English, Hindi, Hinglish, Marathi, Tamil, Telugu, Bengali, Gujarati, Kannada, Malayalam, Punjabi and Urdu.

> **SpeakFIR prepares the complaint. It does not file it, and it is not legal advice. The police register the FIR.**

<p>
  <img src="docs/screenshots/start-desktop.jpg" alt="SpeakFIR start screen: the promise, a 12-language picker written in each script, and a microphone inside a kolam-style line" width="520">
  <img src="docs/screenshots/questions-mobile.jpg" alt="A follow-up question in Hinglish with progress shown as loops tied around dots" width="160">
  <img src="docs/screenshots/confirm-mobile.jpg" alt="Confirmation screen with the reference number inside a closed kolam figure" width="160">
</p>

## The problem

Many people who need to report a crime struggle to get it written down correctly at a police station. This is especially true for women, migrant workers, older people and people with low literacy. They are frightened, the process uses formal language, and they often cannot write the complaint themselves.

SpeakFIR lets them tell the story the way they would tell a friend. It asks short questions only for what is missing, then hands back a properly written complaint and a plain explanation of their rights.

## Run it

```bash
docker compose up
```

Then open **http://localhost:3000**.

No keys and no `.env` file are needed: it starts in **basic mode**. The first build downloads the Node image and packages, which takes a few minutes. To stop it, press Ctrl+C, or run `docker compose down`.

Browsers allow the microphone only on `localhost` or HTTPS. To try voice typing on a phone, use the live site.

## Turn on AI mode (optional)

1. Copy the example file:

   ```bash
   cp .env.example .env
   ```

2. Put **one** key in `.env`:
   - `ANTHROPIC_API_KEY`: uses Claude (`claude-opus-5-5` by default; set `ANTHROPIC_MODEL` to change it).
   - `OPENAI_API_KEY`: uses OpenAI (`gpt-5-mini` by default; set `OPENAI_MODEL` to change it).

   If both keys are set, Anthropic is used.

3. Start it again:

   ```bash
   docker compose up --build
   ```

The badge in the header changes to "AI mode". A few more things to know:
- Keys stay on the server. The browser only ever talks to SpeakFIR's own `/api`.
- Docker Compose also passes these variables from your shell. If you already export `ANTHROPIC_API_KEY`, AI mode turns on without a `.env` file.
- The person using the app can switch AI mode off on the start screen to keep their story on the device.
- `PORT` in `.env.example` applies only when you run the server with Node directly. In Docker the app always listens on 3000.

### AI mode on the Vercel deployment

Add the key to the Vercel project, then deploy again:

```bash
vercel env add ANTHROPIC_API_KEY production
```

```bash
vercel deploy --prod
```

A push to `main` also redeploys. The optional `ANTHROPIC_MODEL` and `OPENAI_MODEL` settings work the same way.

### Basic mode and AI mode

| | Basic mode (no key) | AI mode (key set) |
|---|---|---|
| Reading the story | A rule-based extractor in the browser. It understands English, Hinglish and some Hindi: dates and times ("yesterday", "kal", "9 baje", "saade 8 baje shaam", "9 pm"), places ("near", "ke paas", "के पास"), amounts (₹, "rupees", "hazaar", "lakh"), counts of people, items, injuries, evidence and offence words | The server sends the story to the model and gets back strict JSON. The JSON is checked against a schema and validated again on the server |
| Follow-up questions | A fixed set, asked only for missing details, in all 12 languages | Written by the model for this story, in the person's language |
| The complaint | Structured details in English; "What happened" keeps the person's own words | Formal English throughout |
| Suggested sections | From the curated BNS list, triggered by keywords | From the same curated list only, picked by the model |
| Translation | Not available | The final complaint is also prepared in the person's language and printed after the English page |
| If something fails | Nothing to fail | Timeouts and errors fall back to basic mode with a message, never a crash |

When the model declines a request for safety reasons, the Anthropic path asks the API to retry on Anthropic's recommended fallback model (`fallbacks: "default"`). If that also fails, SpeakFIR uses basic mode.

## How it works

1. **Start.** Pick a language from 12 chips, each written in its own script, and tap the microphone. The emergency line "In danger right now? Call 112." is always on screen.
2. **Tell your story.** The words appear as you speak, and a line drawn around the microphone moves with your voice. There is also a large text box: "Or dictate with Wispr Flow, or type". If the browser has no speech recognition, the microphone is hidden and the box stays.
3. **Follow-up questions.** Short questions, one at a time, shown and read aloud, only for missing details. Progress is shown as loops tied around dots ("5 of 9 details collected"). The complaint builds up next to you, or in a drawer on a phone.
4. **Review.** A structured complaint with these sections:
   - Complainant
   - Incident date and time
   - Place
   - What happened
   - Accused
   - Witnesses
   - Property lost
   - Injuries
   - Evidence
   - Suggested sections – for the police to confirm

   "Read it to me" reads each section aloud and highlights it. Fix anything by tapping the pencil, or by voice: "change that, it was two men, not three" or "teen nahi, do the". Guesses are marked "Please check".
5. **Get your complaint.**
   - A reference number (`SFIR-2026-482915`) and a timestamp.
   - A formal complaint letter with a line for a signature or left thumb impression.
   - **Download PDF**, which uses the browser's print-to-PDF so Indian scripts render correctly.
   - "Your rights", with BNSS sections, and a next-steps checklist.
   - Links to state police websites (marked "verify before use") and the helplines 112, 181 and 1930.
   - Everything is saved in "My complaints" on this device.
6. **Police refused my FIR?** On the complaint screen, or from a small link on the start screen without a complaint: say or type the police station, the date and time of the visit, the officer's name and what they said. SpeakFIR writes a formal email to the Superintendent of Police / DCP under BNSS 173(4), with the incident in the person's own words. **Open in email app** (the To field is left for the district SP's address), **Copy email** or **Download PDF**. It works offline; in AI mode only the reported words of the police are tidied into English.
7. **Cyber crime fast lane.** When the story is about a cyber crime (UPI, OTP, link or fake-call fraud, a hacked account, sextortion, online harassment), a "Cyber crime detected" card appears on the review screen and on the complaint screen. In hands-free mode SpeakFIR says so first and asks, "Shall I prepare your cyber complaint?"; one "yes" or "haan", or a tap, opens it.
   - **Call 1930 now** leads, because a report in the first hours gives the best chance to freeze the money.
   - The **cyber complaint** lists the details in the order the National Cyber Crime Reporting Portal asks for them: incident category, date and time, platform, description, suspect details (phone numbers, UPI IDs, links, account numbers, social handles), the transaction (amount, date and time, transaction ID, bank or wallet) and evidence.
   - Phone numbers, UPI IDs, links, transaction IDs and amounts are read from the person's own words by the offline reader, in basic and AI mode alike. Anything not found is marked "Missing"; SpeakFIR asks for the transaction ID, the bank and the UPI ID by voice, or they can be typed.
   - In AI mode the description uses the AI's formal wording only when the cross-check found nothing in it that the person did not say; otherwise it stays in their own words.
   - **Copy** for each field, **Copy all**, **Open cybercrime.gov.in** (in a new tab) and **Download PDF**.
   - The person signs in and submits on the official portal. SpeakFIR cannot file it for them, and says so.

### Hands-free ("Auto", on by default)

After one tap on the big microphone, nothing needs a touch until the final letter:
- **Story:** stops when you pause for about 2.5 seconds, reads back a one-line summary, then moves on.
- **Questions:** each one is spoken, then the microphone opens. After an answer and a pause it says "Got it" and goes on. Say "skip / next / agla", "repeat / dobara", "go back / peeche" or "stop / ruko". Eight seconds of silence asks once more, then skips. Silence never counts as an answer.
- **Review:** reads the complaint section by section, then asks "Is everything correct? Say yes, or tell me what to change." Corrections name their section ("place, near the temple"; "the accused were two men, not three"). Only an explicit "yes / haan / correct" goes on.
- **Confirm:** reads the reference number and offers "email the SP" or "download".

A large bar shows Listening, Speaking or Thinking. Any tap or key press pauses hands-free, and every button keeps working. SpeakFIR never listens while it speaks, so it cannot hear itself. With no speech recognition in the browser, or a microphone error, it falls back to the buttons with a message.

### Wispr Flow tip

The story box and every answer box are plain text areas with no length limit. Wispr Flow, or any other dictation tool, types straight into them:
1. Click the box.
2. Hold your Wispr Flow shortcut and speak.

The text appears live, and the box grows as you go. This is also the easiest way to speak your story in Firefox, which has no built-in speech recognition.

## When things go wrong

| Situation | What SpeakFIR does |
|---|---|
| Nothing recognised for a few seconds | Says "I couldn't hear that clearly. Please try again, or type it." in the chosen language |
| Mixed languages, such as Hinglish | Keeps the original words in the transcript ("Your own words") and writes the structured complaint in English |
| Two different details, such as 9 pm and 10 pm | Marks the field "Please check" and asks one question with both options |
| Danger words ("abhi", "right now", "following me", "bachao", "बचाओ") | Brings the 112 band forward at once, while you are still speaking or typing |
| Microphone permission denied | Explains how to allow it and moves you to the text box |
| AI errors, or no key | Uses basic mode and never crashes |
| Very short story | Gently asks for more, with an example |

## Privacy

- **Basic mode:** your story is read in your browser. It is not sent to the SpeakFIR server.
- **Voice typing** uses the browser's speech service. In Chrome, audio goes to Google's servers unless on-device recognition is available. SpeakFIR uses on-device recognition when the browser offers it for the chosen language, and says so on the start screen.
- **AI mode:** the story and answers go from the SpeakFIR server to the AI provider you configured. The server stores nothing and logs no story text, only the type of any error.
- **Drafts and saved complaints** live only in this browser's storage. They can be deleted from "My complaints".

## Languages

| Language | Speech recognition locale | Questions spoken in |
|---|---|---|
| English | en-IN | English |
| Hindi | hi-IN | Hindi |
| Hinglish | en-IN (Latin script out) | Hindi voice, from the Hindi text |
| Marathi | mr-IN | Marathi |
| Tamil | ta-IN | Tamil |
| Telugu | te-IN | Telugu |
| Bengali | bn-IN | Bengali |
| Gujarati | gu-IN | Gujarati |
| Kannada | kn-IN | Kannada |
| Malayalam | ml-IN | Malayalam |
| Punjabi | pa-Guru-IN, then pa-IN | Punjabi |
| Urdu | ur-IN (right to left) | Urdu |

A question is spoken only when the device has a voice for that language; otherwise the app says so and shows the question.

The app's own questions and prompts in the 11 non-English languages are draft translations. They should be reviewed by native speakers before real use.

## Tech stack

- **Web app:** Vite 8, React 19, TypeScript, Tailwind CSS 4 (design tokens in `@theme`), and Motion 14 for transitions, layout animation and reduced-motion support. There is no component library.
- **Speech:** the Web Speech API for recognition and spoken questions. A Web Audio `AnalyserNode` drives the voice visual, drawn on a canvas.
- **Server:** Express 5 on Node.js 24 LTS. It serves the built app and `/api` on port 3000.
- **AI:** the official Anthropic SDK (`@anthropic-ai/sdk`) with structured outputs. OpenAI is reached over plain `fetch` with a strict JSON schema.
- **Fonts:** Anek by Ek Type (display), Noto Sans for each script, and Noto Nastaliq Urdu. All are self-hosted through Fontsource and split by script, so a phone downloads only what it shows.
- **Docker:** a multi-stage build. The runtime image holds only the server, the shared code, the built files and the production dependencies.
- **Vercel:** static files on the CDN, plus one bundled Node.js 24 function for the API.

The brief asked for Node.js 20. Node 20 reached end of life on 30 April 2026 and no longer gets security fixes, so the image uses Node 24 LTS (supported until April 2028).

## Design

The visual identity is described in [docs/DESIGN.md](docs/DESIGN.md). Its single signature is the **threshold line**: the line drawn around dots at an Indian doorway each morning (kolam, muggulu, rangoli). It appears four times:
- It loops around the microphone and moves with your voice.
- It ties a loop around each detail you give.
- It closes into a complete figure, seeded by your reference number, when the complaint is ready.

It uses indigo and turmeric, India's oldest dyes, with a bright paper sheet for the complaint itself.

## Legal basis

All checked against the official texts. Details, quotes and nuances are in [docs/LEGAL_NOTES.md](docs/LEGAL_NOTES.md).

- Since **1 July 2024**, the **Bharatiya Nagarik Suraksha Sanhita, 2023 (BNSS)** has replaced the CrPC, and the **Bharatiya Nyaya Sanhita, 2023 (BNS)** has replaced the IPC.
- **BNSS section 173** (formerly CrPC 154) covers information in cognizable cases:
  - **Zero FIR:** any police station, "irrespective of the area where the offence is committed".
  - **Electronic information** is taken on record once the informant signs it **within three days** (173(1)(ii)).
  - **A free copy**, given at once to the informant or the victim (173(2)).
  - **A woman police officer or any woman officer** records information given by a woman about certain offences against her (173(1), first proviso).
  - **Preliminary enquiry:** for offences punishable with 3 to 7 years, the police may hold a preliminary enquiry of up to 14 days (173(3)).
- **If the police refuse:** write to the **Superintendent of Police** (173(4)), then apply to the **Magistrate** with an affidavit (175(3)).
- **Suggested sections** come only from a curated BNS list, at most three, labelled for the police to confirm:
  - theft 303
  - snatching 304
  - robbery 309
  - voluntarily causing hurt 115
  - criminal intimidation 351
  - cheating 318
  - sexual harassment 75
  - stalking 78
  - assault on a woman's modesty 74
  - cruelty by husband or relatives 85
  - criminal trespass 329
  - mischief 324

Sources:
- Gazette of India texts of [the BNSS](https://prsindia.org/files/bills_acts/bills_parliament/2023/The%20Bharatiya%20Nagarik%20Suraksha%20Sanhita,%202023.pdf) and [the BNS](https://prsindia.org/files/bills_acts/bills_parliament/2023/The%20Bharatiya%20Nyaya%20Sanhita,%202023.pdf), as published on 25 December 2023
- India Code entries for the [BNSS](https://indiacode.nic.in/handle/123456789/20099) and the [BNS](https://www.indiacode.nic.in/handle/123456789/20062)
- The [PIB release](https://pib.gov.in/PressReleasePage.aspx?PRID=2039055) on their commencement

## Deploy to Vercel

The live site at [speakfir.vercel.app](https://speakfir.vercel.app) is deployed from this repository. The Vercel project is connected to GitHub, so every push to `main` deploys to production. To deploy by hand from a linked checkout:

```bash
vercel deploy --prod
```

How it is built:
- `vercel.json` runs `npm run vercel-build`, which is `scripts/vercel-build.mjs`.
- That script writes Vercel's Build Output format directly.
- The web app goes to Vercel's CDN.
- The Express API (`server/vercel.ts`) is bundled with its dependencies into a single Node.js function that answers `/api/*`.
- Every response carries the same security headers as the Docker server.
- Every other path serves the app.

The API is bundled during the build because Vercel's default TypeScript step expects a TypeScript compiler API that TypeScript 7 no longer ships. The Docker setup does not depend on any of this.

## Develop and test

You need Node.js 22.18 or newer. The server runs TypeScript directly.

```bash
npm install
```

```bash
npm run api
```

```bash
npm run dev
```

`npm run api` starts the API on port 3000. `npm run dev` starts the app with hot reload on http://localhost:5173, sending `/api` calls to port 3000.

```bash
npm test
```

```bash
npm run check
```

`npm test` runs 50 tests for the extractor (English, Hinglish and Hindi), voice corrections and API routes. AI mode is tested with a stand-in provider, so no key is needed. `npm run check` runs the TypeScript type check.

```
server/   Express app, AI calls (server only), input validation; vercel.ts is the Vercel entry
scripts/  vercel-build.mjs: builds the Vercel deployment
shared/   extractor, curated offences, complaint schema, languages (used by browser and server)
src/      React app: screens, the threshold line, speech, the printable letter
test/     node:test suites
docs/     DESIGN.md, LEGAL_NOTES.md, screenshots
```

## Known limits

- **Voice typing** works in Chrome, Edge and Safari; Firefox has no speech recognition, so people type or use Wispr Flow there. Recognition quality depends on the browser's service for each language.
- **Basic mode** understands English, Hinglish and some Hindi. In the other languages it keeps the person's answers as they were said.
- **Translations** of the app's questions are drafts and need native-speaker review.
- **Hands-free commands** are understood in English, Hindi and Hinglish (plus "yes" in every app language). Spoken corrections on the review screen name a section in English, Hindi or Hinglish; in other languages the review asks for a yes or a tap on the pencil.
- **State police links** change often and must be verified before use.
- **SpeakFIR does not file** anything or contact the police, and it keeps no data on a server.

## Disclaimer

SpeakFIR prepares the information for a police complaint. It does not file the complaint, it does not register an FIR, and it is not legal advice. Suggested sections are for the police to confirm. Only the police can register an FIR. In an emergency, call **112**.
