# UI finale notes

Working notes for the `ui-finale` branch: the Phase 0 critique of `main` (eafa7d7), merged with the issues the owner found by clicking through the live site. DESIGN.md stays the source of truth; every fix below has to pass its "What we refuse" list.

Method: Impeccable critique, dual-agent. Assessment A (design review) read the source and the baseline screenshots in `docs/screenshots/finale/before-*`. Assessment B ran `impeccable detect` and the in-page detector, and measured contrast, tap targets and overflow at 390x844 and 1440x900.

## Score

| # | Heuristic | Score | What earns the next point |
|---|---|---|---|
| 1 | Visibility of system status | 3 | F2, F7, F22 |
| 2 | Match with the real world | 2 | F5, F6, F23 |
| 3 | User control and freedom | 3 | F8, F9 |
| 4 | Consistency and standards | 2 | F12, F17, F21 |
| 5 | Error prevention | 2 | F8, F9 |
| 6 | Recognition rather than recall | 3 | F11, F13 |
| 7 | Flexibility and efficiency | 3 | F27 |
| 8 | Aesthetic and minimalist design | 3 | F10, F11, F16 |
| 9 | Error recognition and recovery | 3 | F5 (voice errors are English only) |
| 10 | Help and documentation | 2 | F10, F23 |
| | **Total** | **26/40** | Acceptable |

## Verdict

The indigo half is specific to this product: the kolam around the mic, turmeric loops for collected details, the script-specimen picker, the seeded closing figure. The paper half drops to stock form UI: hairline rows with a pencil and a mic on every row, grey filled inputs, a native `<details>` triangle, and five identical white cards on Confirm. DESIGN.md says the sheet "is not a stack of cards", and the handover from indigo to paper, meant to be the signature moment, flashes dark. That is where a Best UX case is won or lost.

The deterministic scan agrees the mechanics are sound: no contrast failures, no overflow at 390 px, no detector anti-patterns except one long line (the letter footer at 1440, print-only, accepted).

## What works

1. The line is a system, not decoration: progress dots, the listening ring and the seeded closing figure are one motif with three jobs.
2. The language picker is a type specimen, so people find their script without reading English.
3. The printed letter is genuinely proper, down to "signature or left thumb impression".

## Owner's issues (live site)

| Owner issue | Critique ID | Phase |
|---|---|---|
| Review to Confirm flashes dark | F1 | 1.1 |
| New answer overlaps the next label on the desktop sheet | F3 | 1.2 |
| Wrapping questions make the answer box and buttons jump | F2 | 1.3 |
| Switching language (Urdu) shifts Start | F4 | 1.4 |
| Start and Story strings stay English | F5 | 2 |
| Start desktop feels empty | F14 | 4 |
| Confirm is a stack of identical cards, Next steps buried | F10 | 7 |
| Review reads as boxed rows; edit form repeats "Accused" in a grey box | F11, F12 | 6 |
| Header list icon and "1" are cryptic | F13 | 9 |

## Measurements (Assessment B)

- Start height, English to Urdu: +72 px at 390, +85 px at 1440 (the h1 alone grows 45 px at 1440).
- Tap targets under 48 px: 18 Review edit and mic buttons at 44x44; the "Your own words" summary at 29 px tall; the inline "Digital Police portal" link. Everything else passes.
- Contrast: no text below AA on any screen at either size.

## All findings

| ID | P | Where | What | Fix | Phase |
|---|---|---|---|---|---|
| F1 | P1 | App.tsx:255, 303 | Review to Confirm fades through empty indigo (`mode="wait"` plus a per-screen background) | Persistent background on `<main>` that tweens its colour; screens only fade | 1 |
| F2 | P1 | Questions.tsx:114 | Question block height changes per question, moving the mic, field and buttons | Reserve a min-height for the question block; keep the new question in view | 1 |
| F3 | P2 | Sheet.tsx:75-90 | New sections appear at full size while siblings animate, overlapping the next label | Animate new sections in with height, not position-only layout | 1 |
| F4 | P2 | index.css:101, Start.tsx:36 | Hero height changes with the language | Stable min-height per breakpoint; keep scroll position | 1 |
| F5 | P1 | Start, Story, Questions, LanguagePicker, VoiceStatus | Interface words stay English in 11 languages | Move into i18n.ts for all 12 languages | 2 |
| F6 | P1 | EmergencyBand.tsx:37-59 | The danger card is English only | Translate the card | 10 |
| F7 | P1 | Questions.tsx:80, 201 | New question is not focused; focus drops to body when Next disables | Focus the new question heading | 1 |
| F8 | P1 | App.tsx:194 | Back from Confirm and confirming again saves a second complaint | Already fixed on the unmerged `fix/qa-sweep` branch (8c04ca1); left alone here to avoid a conflict | skipped |
| F9 | P1 | Start.tsx:43 | "Start fresh" deletes the draft with no undo | Inline "Deleted. Undo" | 10 |
| F10 | P1 | Confirm.tsx:95-114 | Five identical cards; Next steps about 4,000 px down on a phone | Desktop rail; on phones Next steps under the actions | 7 |
| F11 | P2 | Sheet.tsx:81, Review.tsx:124 | Review reads as a settings list | One sheet, hairline rules, hanging labels, quiet grouped controls | 6 |
| F12 | P2 | Review.tsx:198 | Edit form repeats the section label in a grey box | Ruled paper field labelled by the section heading | 6 |
| F13 | P2 | App.tsx:242 | Header list icon with a bare count | "My complaints (1)" pill, translated | 9 |
| F14 | P2 | Start.tsx:26, 50 | Desktop Start feels empty | Larger kolam as the anchor, quiet footer row | 4 |
| F15 | P2 | Start.tsx | Language grid below the fold on phones | Kept: phones must stay as they are (owner's Phase 4 rule) | skipped |
| F16 | P2 | Start.tsx:97, App.tsx:239 | "Add an AI key" asks users to do something they can't; mode pill loud | Quieter mode pill | 9 |
| F17 | P2 | EmergencyBand.tsx:20, App.tsx:225 | Three left edges; the wordmark jumps when Back appears | One container width | 9 |
| F18 | P2 | Review.tsx:285 | Translucent sticky footer floats mid-desk | Solid full-bleed footer | 6 |
| F19 | P3 | Review.tsx:264 | "Check your complaint" then "Your complaint" | Letterhead strip instead of a second heading | 6 |
| F20 | P2 | Review.tsx:266 | Transcript hidden behind a native triangle | Kept collapsed, native marker replaced | 6 |
| F21 | P2 | Questions.tsx:154-206 | Disabled Next looks like an empty field | Outline style when disabled | 10 |
| F22 | P2 | Questions.tsx:240 | Desktop sheet taller than the viewport; new details land off-screen | Not changed: risk to the Phase 1 fix | open |
| F23 | P2 | Sheet.tsx:13-21 | FIR never defined; "Complainant", "Accused" on screen | Copy change; owner asked to keep the copy's voice | open |
| F24 | P3 | Story.tsx:73 | "Wispr Flow" brand in a user hint | Kept: the owner's brief asks for it | skipped |
| F25 | P3 | KolamProgress.tsx:44 | Current dot can sit left of finished loops | Open | open |
| F26 | P3 | Screen.tsx:20 | Screen slide not mirrored for Urdu | Open | open |
| F27 | P2 | Review.tsx:193, 225 | Focus lost after Save or Cancel in the editor | Return focus to the section's edit button | 6 |
| F28 | P3 | Confirm.tsx:76 | "Download PDF" opens the print dialog | Kept: owner's wording; the helper line explains | skipped |
| F29 | P3 | Confirm.tsx:56 | The reference number is small and muted | Large tabular Anek inside the figure | 5 |
| F30 | P3 | Complaints.tsx:49 | Native `confirm()` in English | Open | open |
| F31 | P3 | Review.tsx:267, Rights.tsx:176 | Native ▶ marker; external icon on a link | Remove the marker | 6 |

The Phase column is the plan; the final status of each row is in the summary at the end of the branch work.

## Persona red flags

- **First-timer:** icon-only "1" in the header, 18 unlabelled icons on Review, "Accused" and "BNS" unexplained, has to scroll to find what to do after "Your complaint is ready".
- **Screen reader:** new question not focused, focus lost after Save, mic errors announced in English.
- **Distracted phone user:** the answer box and buttons move under the thumb on every question; the checklist is about 4,000 px down on Confirm.
- **Stress tester:** back plus confirm duplicates the record; Urdu moves Start; the danger card is English in Hindi.
- **Lakshmi (62, Telugu, low literacy, budget Android, night):** finds తెలుగు, then reads "Type instead", "Choose your language", "Your story" and "Continue" in English.
- **Judge (three minutes, clicks through):** the dark blink at the climax, overlapping text in the live sheet, a card stack at the end, and mostly English after picking हिन्दी. These four alone would cost the award.

## Status at the end of the branch

| ID | Status |
|---|---|
| F1, F2, F3, F4, F5, F7 | Fixed in Phases 1 and 2 (F2 is exact on desktop; on phones the reserve is capped at 4 lines, so only questions longer than that still move) |
| F10, F14, F29 | Fixed in Phases 4, 5 and 7 |
| F11, F12, F18, F19, F20, F27, F31 | Fixed in Phase 6 |
| F13, F16, F17 | Fixed in Phase 9 (the mode label is quieter and hidden below 420 px) |
| F21 | Fixed in the final pass: disabled primaries are an outline, not a filled slab |
| F6, F9, F22, F23, F25, F26, F30 | Open: the danger card, "Start fresh" undo, the tall desktop preview, plain-language labels, progress order, RTL slide direction, and native `confirm()` |
| F8 | Already fixed on the unmerged `fix/qa-sweep` branch |
| F15, F24, F28 | Kept by choice (see the table above) |

Phase 6's own critique (Review and Sheet) added: Undo returns a confirmed guess to pencil, voice errors now show on Review, one live region announces changes, and focus moves into and back out of the editor.

Final audit (Impeccable, before its fixes): 15/20. Its high and medium findings are fixed: focus hidden under bottom bars, sideways movement with reduced motion, Bengali, Punjabi and Urdu body fonts, and the RTL 112 band. The remaining low ones: sizes read from `innerWidth` once per screen, and the canvas colours duplicate the token hex values.

## Bold pass (`ui-bold`)

A second pass on top of the finale: liquid glass on indigo chrome, a living kolam, a layered hero, questions that arrive as speech, the seal on confirmation, and micro-interactions. DESIGN.md records each pattern ("Glass", "The idea", "Motion"). Screenshots and frame sequences are in `docs/screenshots/bold/`: `before-*` is the finale, `p0-*` to `p6-*` the phases, `after-*` the final Hindi run (with an edit), `reduced-*` every screen with reduced motion, `after-seal-sequence-*` the confirmation.

Measured (headless Chrome, 4x CPU throttling):

| | Before | After |
|---|---|---|
| JS gzip | 178.06 kB | 182.93 kB |
| CSS gzip | 11.65 kB | 13.72 kB |
| Start idle, listening; Questions idle, listening (390x844) | 60 fps | 60 fps |
| Confirm sequence (390 and 1440) | n/a | 56.8 fps, 4 to 5 long frames at the screen swap |

Text on glass is measured against the real pixels behind it: lowest 4.59:1 ("Basic mode" over the review sheet).

Found and fixed during the pass: the ink layer blocked the Review edit pill; Hindi headline and question words took the 1.75 Indic line-height; the pinned band and header took half the screen at 200 % zoom (now pinned only when the viewport is 560 px or taller).

Left as is: on Questions, the space reserved for the longest question (so the answer box never moves) now sits above the question rather than below it; "Your complaint is ready" and its sentence are still English in other languages (as before this pass).
