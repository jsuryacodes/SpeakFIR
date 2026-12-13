# SpeakFIR design system

SpeakFIR is used by someone who may be frightened. It might be night, or they might be on a bench outside a police station, holding a budget Android phone with the brightness turned down. The design has three jobs:

1. Lower their stress before it asks for anything.
2. Make speaking feel like enough.
3. Hand back a document that looks proper.

## The idea: the threshold line

In many Indian homes, someone draws a line around a grid of dots at the doorway every morning, using rice flour. In Tamil Nadu it is a kolam, in Andhra muggulu, in Karnataka rangavalli, in Bengal alpana, and rangoli in much of the rest of India. It is a quiet welcome at the threshold, made fresh each day by hand.

SpeakFIR borrows its geometry, never its religious motifs: dots, and one continuous line that loops around them. There are no deities, lamps or lotus forms. The line is the app's one signature element. Everything else stays quiet.

The line does four jobs:

| Moment | What the line does |
|---|---|
| Start | It loops around the microphone, which sits where the kolam's central dot would be. The dots are placed faintly, the line draws itself in one stroke (1.4 s) and each dot lights in turmeric as the line passes it. Then it breathes (6 s, 1.5 %) while one turmeric dot at a time brightens, like a lamp-lit doorway at dusk. |
| Listening | The loops swell and settle with the level of your voice (Web Audio `AnalyserNode`), and a turmeric pen travels the line at a speed set by your voice's energy, redrawing the kolam in turmeric over chalk, lap after lap. When you stop, it finishes its lap and settles. Your voice draws the line. A press sends one haldi ripple out along the loops. |
| Follow-up questions | Progress is a row of dots, one for each detail. When you give a detail, the line loops around its dot in turmeric. A skipped detail keeps a bare dot. |
| Confirmation | The line closes into a complete figure around your reference number. The reference number seeds the figure (6, 8, 10 or 12 loops, their size and turn), so every complaint gets its own drawing. |

With reduced motion, the line is drawn complete and still. Listening is then shown in words ("Listening") and by a steady turmeric ring.

## Colour

The strategy is one committed colour. Indigo carries the screens where you speak. The complaint itself sits on bright paper, so the move from indigo to paper marks the moment your words become a document. Indigo and turmeric are India's two oldest natural dyes.

| Token | Hex | Role | Contrast |
|---|---|---|---|
| `neel` | `#1D2366` | Indigo ground for start, story and questions; app bar | chalk on neel 12.9:1 |
| `neel-raised` | `#272E7D` | Inputs, chips and panels on indigo | chalk 10.8:1, muted 6.6:1 |
| `neel-deep` | `#151A52` | Pressed states, the deepest layer | |
| `chalk` | `#F3F4FB` | Rice-flour white: text, the line, primary buttons on indigo | |
| `muted` | `#B9BFEA` | Secondary text on indigo | 7.9:1 |
| `haldi` | `#F2B84B` | Turmeric: collected details, listening state, focus ring on indigo | 7.9:1 against neel |
| `paper` | `#FBFBFE` | The complaint sheet | |
| `desk` | `#E9EBF5` | The surface under the sheet | |
| `ink` | `#171B45` | Text on paper | 15.9:1 |
| `ink-2` | `#4A4F72` | Secondary text on paper | 7.7:1 |
| `pencil` | `#686D8C` | Text we are not sure of yet (see "Pencil and ink") | 4.9:1 |
| `link` | `#2B3390` | Links and actions on paper | 10.3:1 |
| `sindoor` | `#B4232A` | The 112 emergency band, and nothing else | white on sindoor 6.5:1 |
| `check-bg` / `check-ink` | `#FFF0C7` / `#7A4D00` | "Please check" tag | 6.4:1 |
| `highlight` | `#FFE8A8` | The section being read aloud | ink on it 13.6:1 |

Red means emergency only. Turmeric means "your detail is here" or "I'm listening". These meanings never swap.

## Type

- **Display: Anek** by Ek Type (Mumbai), variable weight (100–800) and width (75–125%), with a separate family for each script: Latin, Devanagari, Bangla, Gujarati, Gurmukhi, Kannada, Malayalam, Tamil and Telugu. It was designed for Indian scripts from the start, so a question in Tamil looks as deliberate as one in English. Latin headlines are set wide (`font-stretch: 115%`) at weight 600. Indian-script headlines use Anek's natural width: the wide cuts download about 2.7 times heavier (Devanagari is 826 KB wide against 299 KB), which is too much on patchy data.
- **Text: Noto Sans**, with the matching Noto Sans family for each script. It stays clear at small sizes and on cheap screens.
- **Urdu: Noto Nastaliq Urdu**. It sets right to left with a taller line-height.
- All fonts are self-hosted through Fontsource and split by `unicode-range`. A phone downloads only the scripts it shows, and no font request goes to Google.

**Scale** (mobile first; the base is 18 px because many users are older):

| Role | Size | Line-height | Face |
|---|---|---|---|
| Hero promise | `clamp(2.4rem, 10vw, 4.25rem)` | 1.02 | Anek 620, wdth 115 |
| Question | `clamp(1.65rem, 6.2vw, 2.6rem)` | 1.18 | Anek 600, wdth 112 |
| Sheet heading | 1.5rem | 1.25 | Anek 600, wdth 110 |
| Section label | 1.0625rem | 1.3 | Anek 600, wdth 105 |
| Body | 1.125rem | 1.6 (1.75 for Indic, 2.2 for Nastaliq) | Noto Sans 400 |
| Small | 1rem | 1.5 | Noto Sans 400 |
| Fine print | 0.9375rem | 1.5 | Noto Sans 400 |

**Rules**
- Use sentence case everywhere.
- No all-caps labels and no eyebrow labels above headings.
- Reference numbers and times use tabular figures, not monospace.
- Keep line length under 70 characters.

## Space, shape and depth

- **Spacing** uses a 4 px base: 4, 8, 12, 16, 24, 32, 48, 64. Groups are tight and the gaps between groups are generous. There is more space above a heading than below it.
- **Tap targets** are at least 48 px. Primary actions are 56 px and sit in the thumb zone on phones.
- **Shapes follow their job:**
  - Buttons are pills, the round end of the line.
  - Inputs and chips use a 14 px radius.
  - The complaint sheet uses 3 px, because paper has crisp corners.
  - Nothing uses one radius for everything.
- **Depth:**
  - Indigo screens use tone (`neel-raised`) and, for chrome that floats, glass (see "Glass"). Panels on indigo cast a soft shadow tinted toward `neel-deep`, never grey.
  - The paper sheet casts a real shadow onto the desk: `0 1px 2px rgb(23 27 69 / .08), 0 18px 40px -12px rgb(23 27 69 / .28)`.

## Layout

- **Phones** get a single column, max 34 rem. One task per screen. The primary action sits at the bottom.
- **Questions on desktop** (≥ 1024 px): the indigo question column is on the left, and the paper sheet builds up on the right as you answer.
- **Questions on phones:** the sheet is a drawer that peeks from the bottom and opens on tap.
- **Review** shows the sheet centred on the desk, max 46 rem, close to A4 proportions. On wide sheets the section labels hang in an 11 rem column on the left (a container query on the sheet, so the narrow preview and zoomed pages keep labels above).
- **Confirm on desktop:** a masthead (the closing kolam beside "Your complaint is ready" and its actions) above the sheet (letter, translation and rights as one piece of paper) on the left, max 46 rem, all on the indigo ground, and a glass rail on the right with next steps, helplines and the state police website. The rail sticks under the header when it fits; when it is taller than the screen it sticks by its bottom edge. **On phones:** next steps first, then the sheet, then helplines and the state website.
- **Start and Story on desktop** (≥ 1024 px) are a stage: the kolam microphone (420 px on Start, 380 px on Story) anchors one column and the words sit in the other. Start's privacy, mode and legal lines sit in a quiet footer row under a hairline.
- **Alignment:** text is left-aligned. Only the microphone composition is centred.

## Motion

Motion explains what changed. It never decorates. Everything runs through Motion's `MotionConfig reducedMotion="user"`.

- **Screen change:** 280 ms, `cubic-bezier(0.16, 1, 0.3, 1)` (exponential ease-out). Content moves 24 px in the direction of travel and fades in. With reduced motion it only fades.
- **A detail arriving on the sheet** writes itself in: pencil grey, then ink drawn across it from where reading starts (a `clip-path` sweep, 750 ms; never gradient text) as it settles 4 px. The section it lands in glows with `highlight` and fades over 1.2 s. New sections grow open, so you can see the complaint assembling.
- **A question arrives word by word,** 40 ms apart, as if spoken. With read-aloud on, the words follow the voice's word boundaries; if the voice reports none within 700 ms, they arrive 40 ms apart. With reduced motion they are all there at once.
- **Progress is one thread** strung through every dot, sagging slightly between them. When every detail is in, it closes with a flourish: a last loop around a turmeric dot.
- **Collected-detail loop:** the path draws in, 600 ms, ease-out.
- **The orchestrated moment** is the seal on confirmation (below): drawn once, never repeated for the same complaint.
- **Presses:** buttons, chips and pills scale to 0.97 on press (150 ms). There are no hover-only effects and nothing moves on hover, because touch comes first.
- **The chosen language** gets a turmeric loop drawn under its script (400 ms), the same mark as a collected detail.
- **While AI mode writes the complaint,** the kolam draws itself loop by loop, rests complete, fades, and starts again.
- **Confirmation sequence (the seal), about 2.5 s, skippable by any tap or key:**
  1. "Get my complaint": the review sheet lifts 3 px off the desk, its shadow deepening, while everything around it fades (220 ms).
  2. On desktop the same paper turns into the formal letter: a same-document view transition between the review sheet and the letter, which share `view-transition-name: complaint-paper`. On phones, where the letter sits below the next steps, the screens swap.
  3. The indigo ground rises around the paper from the bottom edge (the desk recedes upward by `clip-path`, 750 ms).
  4. The closing kolam draws around the reference number in one continuous stroke at a pen's steady pace (1.6 s), each dot lighting in turmeric as the line passes it.
  5. The seal is pressed onto the letter: it lands from 1.15 to 1 as its ink spreads and settles, and the paper takes the stamp with a single 2 px settle. On phones it is pressed when the letter scrolls into view.
  6. "Your complaint is ready", the date and the Download PDF button fade up, then the rail. Focus moves to the heading and "Your complaint is ready" is announced politely.
  With reduced motion, or for a complaint opened from "My complaints", everything is simply there.
- **Reduced motion** keeps every colour and state change but removes all movement: screens only fade.
- **Springs** are damped with no overshoot, except the microphone ring, which follows the voice directly.

## Glass

Rice-flour glass over the threshold. Chrome that floats over the indigo ground is frosted glass, so the dot grid and the kolam stay softly visible through it. Paper is never glass. That contrast is the story: glass is the app, paper is your document.

**Where glass is used**
- The header bar, once the page has scrolled (strong glass).
- The microphone: a glass lens around the chalk-white core and its icon.
- Language chips, the mode label and the "My complaints" pill (glass pills: the glass edge and sheen only, no blur of their own).
- The unfinished-complaint panel on Start.
- The answer panel on Questions (answer box, Next and Skip).
- Bottom bars: the phone drawer ("See your complaint so far") and its open panel, the sticky Continue bar, and the sticky "Get my complaint" bar (strong glass).
- The Confirm rail (next steps, helplines, state website), on the indigo ground around the letter.

**Where glass is never used:** the complaint sheet, the letter, the review sheet, the printed A4 output and the 112 sindoor band. They stay crisp, opaque paper and sindoor.

**Recipe** (`.glass`, `.glass-strong`, `.glass-pill` in `src/index.css`)
- `.glass`: `backdrop-filter: blur(20px) saturate(160%)` over `neel-raised` at 55 %; a 1 px inner highlight on the top edge (chalk 16 %); a 1 px chalk border at 10 %; a soft radial sheen in an `::after` layer that never sits over text; a shadow tinted toward `neel-deep`.
- `.glass-strong`: `neel` at 85 % with `blur(24px)`, for bars and the header, which can pass over white paper. At 85 % even pure white behind it keeps `muted` text above 4.5:1.
- `.glass-pill`: the glass edge (two inset rings) and a sheen, on a translucent tint, with no backdrop blur. Pills and the microphone lens move their highlight a few pixels with the pointer on desktop, and with device tilt on phones where the browser allows it. This is decoration only and is off with reduced motion.
- Below 768 px the blur is 12 px with no saturation. The blur radius is never animated: the header fades its glass layer in with opacity.
- No more than four glass layers are visible at once, and nothing inside a scrolling list is glass.
- `prefers-reduced-transparency: reduce` swaps glass for solid `neel-raised`. Browsers without `backdrop-filter` get `neel-raised` at 92 % with the same borders.

## Pencil and ink

A detail SpeakFIR inferred but is not sure of, such as a guessed place or two times that disagree, is shown in pencil:

- `pencil` colour
- a dotted underline
- a "Please check" tag

Once you confirm or edit it, it turns to ink. A field you skipped says "Not given" in `ink-2`. It is never left blank and never filled with something invented.

## Components

- **Emergency band:**
  - It is always visible, pinned to the top, in sindoor, with "In danger right now? Call 112" as a `tel:112` link.
  - If you speak or type an emergency phrase, it grows into a full card with a large call button, announced politely to screen readers.
  - You can tuck it back into the band, but it never disappears.
- **Microphone:**
  - A chalk disc about a third of the figure's width (about 105 px on a phone), set where the kolam's central dot would be. The whole figure is the button, so it is easy to hit.
  - The icon and its label change with state: "Tap to speak" becomes "Listening, tap to stop".
  - It is a real `<button>` with `aria-pressed`.
- **Language picker:**
  - A real radio group of 12 chips.
  - Each language is named in its own script and set in that script's Anek, so the grid reads as a type specimen.
  - A non-English reader can find their script without reading English.
- **Story box:**
  - A native `<textarea>` that grows with its content (`field-sizing: content`, with a script fallback).
  - It has no length limit and no character counter.
  - Wispr Flow and other dictation tools type straight into it.
- **Complaint sheet:**
  - One sheet of paper with headed sections. It is not a stack of cards.
  - Each section can be edited by tap or by voice. A change shows "Changed. Undo".
  - A section in pencil offers "This is right", so a correct guess can be confirmed without retyping. Confirming says "Marked as right. Undo", and Undo returns the detail to pencil.
  - On review it opens with a letterhead strip: the kolam mark, "Your complaint" and "Prepared on" the date, over a hairline. Sections are separated by hairlines only.
  - Edit and speak sit together in one quiet pill per section (`ink-2` at rest, `link` on hover or focus). The pill is small; each button's hit area is 48 px.
  - Editing writes on the paper: a solid ruled line under the words (faint rules inside longer fields), labelled by the section heading. Focus shows as a thicker indigo rule and a highlighter wash. Save is a small pill, Cancel a text link, Escape cancels, and focus returns to the section's edit button.
- **Printed letter:**
  - The complaint is set as the application a police station expects: "To, The Officer in Charge", a subject line, the details, the request for a free copy of the FIR, and a line for a signature **or left thumb impression**, because many users cannot sign.
  - On A4 it is Noto Sans at 11 pt with no shadows. The translation and the rights card each start on a new page.
  - A 56 px seal of the complaint's own closing figure (the same seeded kolam) is inked in `link` at the top right, like a stamp. It prints as a plain line drawing.
- **Spoken questions:**
  - Questions are read aloud by default.
  - One tap turns this off ("Read questions aloud: Off"), and the choice is remembered, for anyone who needs the phone to stay silent.
- **Badges:**
  - The mode badge ("Basic mode" or "AI mode") is quiet: muted text in a hairline outline, so the wordmark leads. It is hidden below 420 px, where the Start screen's notes still name the mode.
  - "My complaints (1)" is a text pill in the header, translated; the count appears once something is saved.
- **Logo mark:** a 20 px kolam loop tied around a turmeric dot, 1.75 px stroke, before the wordmark. It is the progress loop, not a new symbol.
- **Rice-flour ground:** behind every indigo screen, a fixed dot grid in chalk at 6 % (30 px pitch), a little brighter in a soft zone behind each kolam microphone. Paper screens cover it. CSS only: no images, no blur.

## Later surfaces

These came after the first design pass. They follow the rules above: paper stays paper, the 112 band is never hidden.

- **Hands-free bar:** a large status bar that names the state (Listening, Speaking, Thinking). Any tap or key press pauses hands-free.
- **Cyber crime card:** appears on review and on the complaint screen when the story is a cyber crime. "Call 1930 now" leads; each portal field has its own copy button.
- **Discreet mode:** a plain tab title, a quiet or silent voice, and a quick exit (Esc three times, or a triple tap).
- **Help and rights:** one-tap calls (112, 181, 1930 as they apply), a One Stop Centre link, and a women's rights card when the complaint involves a woman.
- **Seal and QR:** the letter carries a short SHA-256 fingerprint, set in groups of four so it can be read aloud, and a QR code for the officer that opens /verify.
- **Under the hood (`</>`):** a technical view of how each field was read. It is opt-in and never shown by default.
- **/about and /benchmark:** separate pages loaded on their own, so the app at / carries none of their code. Every figure on /about has a numbered source; missing years are drawn as gaps, never guessed.

## Icons

The icon set is drawn for this app: 24 px grid, 1.75 px stroke, round caps and joins, the same weight as the line. There are no emoji and no icon font.

## Voice and copy

- **Talk the way a calm, kind person beside you would.** Use short sentences and plain verbs.
- **Never blame, never rush.** Say "What happened?", not "Describe the incident".
- **Explain terms once in plain words.** For example: "FIR, the first record the police make of a crime". After that, use the plain words.
- **Buttons say exactly what happens:** "Start speaking", "Skip this", "Read it to me", "Get my complaint".
- **Errors name the problem and the next step:** "I couldn't hear that clearly. Please try again, or type it."
- **SpeakFIR prepares. It never files and never advises.** Section suggestions are always labelled "Suggested sections, for the police to confirm".

## Accessibility floor

- WCAG AA contrast for all text. The pairs above are measured.
- Visible focus everywhere: a 3 px turmeric ring on indigo, an indigo ring on paper.
- Full keyboard use. Screens move focus to their heading on arrival.
- Live regions announce listening state, recognition errors, progress ("4 of 7 details collected") and emergency prompts.
- `lang` and `dir` are set on every block of user-language text, so screen readers pronounce it correctly and Urdu runs right to left.
- Reduced motion is respected, the page works when zoomed to 200 %, and nothing depends on colour alone.

## What we refuse

These are refused for this app:

- Cream-and-serif "trust" styling
- Neon-on-black "AI" styling
- Gradient text
- Glass on paper: the complaint, the letter and the 112 band are never glass (see "Glass")
- Identical icon cards
- Eyebrow labels
- Numbered section markers
- Monospace used for effect
- Arrows tacked onto buttons
- Middle-dot meta strings
- Hover-only affordances
- Stock illustrations of police or victims
