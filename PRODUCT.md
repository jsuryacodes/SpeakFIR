# Product

<!-- impeccable:product-schema 1 -->

Source: the owner's written build brief. The owner asked for the build to go ahead without an interview, so every fact below comes from that brief. Lines marked *(inferred)* are my reading of it, not something the owner confirmed.

## Platform

web

## Stack

Delegated: Vite + React 19 + TypeScript + Tailwind CSS 4 + Motion. Express 5 serves the built app and a small `/api` on port 3000. Node 24 LTS runs it in one multi-stage Docker image. This was recommended in Phase 0 and the owner said to continue with it.

## Users

People in India who need to report a crime to the police and find the paperwork hard:

- women
- migrant workers
- elderly people
- people with low literacy

They are often frightened, maybe just after the incident. *(inferred)* Usually they are on a budget Android phone, at home, on the road, or outside a police station. Sometimes it is night.

Their job: describe what happened in their own language, by voice or text, and leave with a clear, complete complaint written the way police expect.

Second audience: hackathon judges. They run `docker compose up` from a fresh clone with no API keys and click through the flow.

## Product Purpose

SpeakFIR prepares the information for an FIR (First Information Report). It does not file the FIR. It does not give legal advice. The police register the FIR.

Success means the person reaches the police station, or the state's citizen portal, with a complaint that is:

- complete: the date and time, the place, the accused, any witnesses, property, injuries and evidence
- in proper English, plus their own language when AI mode is on
- paired with a plain explanation of their rights under BNSS Section 173

## Positioning

You speak freely in one of 12 Indian languages, including Hinglish. SpeakFIR then asks short follow-up questions, one at a time and aloud, only for what is missing. You watch the formal complaint build up as you answer.

It works with no AI key at all. A rule-based extractor understands English, Hinglish and some Hindi, so it works offline in a demo.

## Operating Context

The flow has five screens:

1. Start
2. Tell your story
3. Follow-up questions
4. Review the complaint
5. Confirm and get your complaint

What the user leaves with:

- A printable A4 complaint, saved as PDF from the browser's print dialog.
- A reference number in the format SFIR-YYYY-XXXXXX.
- A list of saved complaints, stored only on the device.

The emergency line (112) must always be visible. Speaking or typing an emergency phrase brings it forward.

People may also dictate with Wispr Flow into the text box.

## Capabilities and Constraints

**Speech**
- Speech recognition and spoken questions use the browser's Web Speech API.
- If the browser has no speech recognition, the app falls back to text.
- In Chrome, recognition runs on Google's servers unless the browser offers on-device recognition.

**AI mode**
- AI mode turns on only when the server has an Anthropic or OpenAI key.
- The server makes the calls. Keys never reach the browser.
- If the AI call times out or fails, the app falls back to basic mode and says so.

**Offence sections**
- Suggestions come only from a curated list of BNS offences, three at most.
- They are always labelled "Suggested sections - for the police to confirm".

**Running it**
- It must start with one command (`docker compose up`) on port 3000, with no `.env` file.

## Features beyond the core flow

Short list; details and limits are in README.md.

- **Hands-free mode:** story, questions, review and confirmation by voice after one tap.
- **Natural voice:** the most natural installed voice per language, which the person can change.
- **Police refused?** A formal email to the SP under BNSS 173(4).
- **Cyber crime fast lane:** "Call 1930 now" and a pack laid out for cybercrime.gov.in.
- **Safety:** discreet mode with a quick exit, a women's rights card, one-tap help (112, 181, 1930, One Stop Centre), share with someone I trust, save for later.
- **Trust:** AI readings are cross-checked against the person's own words; a SHA-256 fingerprint and officer QR code, checked on /verify.
- **Transparency:** an under-the-hood view (`</>`) and a public benchmark on /benchmark.
- **/about:** the problem in sourced data, with charts and a timeline.

## Brand Commitments

- **Name:** SpeakFIR.
- **Promise:** "Speak your complaint. We'll write it properly."
- **Voice:** calm, gentle, no blame, no jargon.
- **Emergency line:** "In danger right now? Call 112."
- **Disclaimer:** SpeakFIR prepares the complaint. It does not file it and it is not legal advice.

## Evidence on Hand

There are no users, testimonials or partners. Never invent them. The only statistics are the sourced figures on /about (src/about/data.ts); use them with their sources, and keep anything marked as an estimate marked.

Legal facts come from the official BNSS and BNS texts and are recorded in docs/LEGAL_NOTES.md.

The state police portal links are a small static list marked "verify before use".

## Product Principles

1. **Calm first.** The person may be frightened. Every screen lowers stress before it asks for anything.
2. **Their words stay theirs.** Keep the original transcript, including mixed languages. Write the formal English version next to it, never in place of it.
3. **Ask only what is missing, one thing at a time.** Skipping is always allowed.
4. **Prepare, never pretend.** No filing, no legal advice. Sections are suggestions for the police to confirm.
5. **Works with nothing.** No key, no account, poor network: it still works.

## Accessibility & Inclusion

- WCAG AA contrast.
- Tap targets of 48 px or more.
- Full keyboard navigation.
- Screen-reader labels and live regions for speech status.
- Clear focus states.
- Respects `prefers-reduced-motion`.
- Correct rendering for 12 languages and their scripts: Latin, Devanagari, Bengali, Gurmukhi, Gujarati, Tamil, Telugu, Kannada, Malayalam, and Urdu in Nastaliq, which is right-to-left.
- Large type for older users and people with low literacy. *(inferred)*
