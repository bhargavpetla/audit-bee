# Brag Plan: Audit Bee

## What is this app?
Audit Bee reads a compliance program guide, breaks it into control points and
evidence items, judges uploaded documents against each one, and writes the
auditor's Full Audit Final Report as a .docx. The impressive part is not the
chat box. It is that the parser handles four genuinely different document
shapes, including an EU regulation and a PDF checklist whose table structure
was destroyed by text extraction.

## The angle
Most AI document tools demo on a clean PDF. This one was built against the
documents that break parsers: a 175 page regulation with no headings, a 50 page
FDA checklist flattened out of a table, and a questionnaire with no numbering at
all. The video opens on the failure number, not the feature list. A real
regression, then the fix, then the product doing the work.

Show the receipts. Every figure on screen is a measured number from the repo,
never a rounded marketing claim.

## Hook (first 2-3 seconds)
A page counter racing up to 175 over a stack of regulation pages, then a verdict
line landing hard and holding: **"2 requirements found."** The joke and the
hook are the same thing, the number is embarrassingly wrong and the viewer knows
it immediately. No logo yet. No product name yet.

## Key moments (the middle)
- The re-read: CHAPTER, Article and ANNEX markers illuminating down the page one
  at a time as the parser finds structure nothing else saw, counter climbing off 2.
- The checklist working: 239 evidence rows in all-sections mode, statuses
  flipping from grey to Met, Partially met and Not met as the assessment streams.
- The catch: one row flips to **Not met** and the quoted sentence that overrode a
  favourable table appears under it. This is the honest-judgement moment and it is
  the most defensible thing the product does.
- The deliverable assembling: the Full Audit Final Report scorecard building
  itself in the product's real template colours.

## Outro / punchline
The .docx cover page settles. Line: **"The auditor's deliverable, not a chat log."**
Then the Audit Bee mark on the Electric Blue field. One dry hit, then silence.

## User flow worth showing
Three real beats from the working app, all three panels of `src/app/page.tsx`:
1. **Entry** — the program guide PDF drops into the setup panel, parses, and the
   section picker fills with real control point IDs.
2. **Key action** — "All sections" is selected and Run Analysis is clicked. The
   assessment streams section by section, checklist rows updating live.
3. **Result** — Download Full Audit Final Report. The .docx cover and scorecard
   appear.

Scene 3 is the centerpiece and must be the working app, not a landing page.

## Tone
- Preset: `polished`
- Creative direction: quiet premium product film in the NSOffice glass house style
- Interpretation: fewer scenes, longer holds, confidence through restraint. No
  hype cuts and no zoom punches. Motion is Apple-grade, 0.2 to 0.3s micro
  easing on `cubic-bezier(0.25, 0.1, 0.25, 1)`, with soft crossfades between
  scenes. The numbers carry the drama, the edit stays calm.

## Format: landscape — 1920x1080
## Duration: 19s target

## Visual identity (from the project)
The user asked for the NSOffice glass UI theme, so brand tokens override the
app's own Tailwind palette. Both are recorded here.

**Use these (NSOffice Glass UI, authoritative):**
- Background: `#0B0E14` dark showcase ground, panels on `#141926`
- Accent: `#0000FE` Electric Blue for fills. Brand `--blue-bright` `#4D6BFF`
  measured 4.03:1 as label text on the glass, so it ships lifted to `#93A6FF`,
  which clears the 4.5:1 WCAG AA floor the check gate enforces.
- Text: `#F2F5FA` primary, `rgba(242, 245, 250, 0.62)` secondary
- Display font: DM Sans Black 900 and ExtraBold 800
- Body font: DM Sans Regular 400 and Light 300
- Surfaces: liquid glass panels over a brand-hued aurora mesh. Glass only where
  the aurora or product UI sits behind it, never over flat ground.
- Strongest visual element: the Full Audit Final Report scorecard in its real
  template palette, `D9D9D9` requirement cells, `C5E0B3` partner score cells,
  `A6A6A6` totals, `8EAADB` table headers, `7CBF33` target row. These hexes are
  lifted from `src/lib/report-builder.ts` and are the most product-specific
  visual the project has.

**App's own palette (reference only, superseded):** primary `#7C3AED`,
sidebar `#1E1B2E`, lavender `#F0EEFF`.

## Verified numbers (safe to put on screen)
Every one of these is measured from the repository or a commit message.
- 175 pages, EU MDR 2017/745, produced 2 control points before the fix
- 680,000 characters against a 300,000 character context budget
- 50 pages, FDA MAPP 5200.14, produced 17 garbled sections before the fix
- 239 evidence rows rendered in all-sections mode
- MAICPP pack verdicts after the honesty fix: 9 met, 2 partial, 3 not met
- 1,571 lines in the guide parser, 801 in the report builder
- 4 document shapes: decimal headings, questionnaire tables, legal instruments,
  flattened checklist tables

**Do not invent:** the post-fix control point count for EU MDR. Run the parser and
read the real figure, or hold the counter on an ascending blur and cut before it
settles. Never guess it.

## Share copy (draft)
Built an audit assistant that reads a 175 page EU regulation the way an auditor
does, by chapter, article and annex, then writes the final report as a .docx.

## Audio direction
- Role: sparse professional accents over a low warm bed
- Music: `happy-beats-business-moves-vol-1-by-ende-dot-app.mp3`, 120.19 BPM
- Music treatment: start at 0:00 under the hook at low volume, lift slightly at
  the re-read, hold steady through the product scenes, fade out across the last
  0.8s so the outro lands in near silence
- Music cue guidance: preset cue file read from
  `assets/music/cues/happy-beats-business-moves-vol-1-by-ende-dot-app.music-cues.json`.
  Beat grid runs every ~0.5s from 3.02s. Target strong cues at **16.02s** and
  **18.02s** for the report assembly and the final mark. Sequential reveals snap
  to every other beat (1.0s spacing) so text clears the readability floor, never
  to consecutive beats.
- Audio-reactive treatment: subtle. Music RMS may breathe the aurora mesh
  brightness and the glass panel presence. No waveform bars, no pulsing type.
- SFX posture: sparse. Roughly five cues in nineteen seconds.
- Audio-coupled moments: the page counter ticking, each structural marker
  illuminating, the checklist rows flipping status, the single click on Run
  Analysis, one dry hit on the final mark.
- Restraint rule: no whooshes, no risers, no impact booms. This is a compliance
  tool. If a cue would feel at home in a crypto ad, cut it.

## Storyboard

### Scene 1 — The failure number — 3.5s
Dark ground `#0B0E14`. A stack of regulation pages in flat perspective, page
counter in DM Sans tabular numerals racing 1 to 175 top right. Counter settles.
Beat. Then centred, DM Sans Black: **"2 requirements found."** Holds 1.4s fully
settled. Small caption beneath in secondary text: "EU MDR 2017/745".
Sequential/interaction: yes. Counter ticks up over 1.2s, then the verdict line
slams in over 0.3s and holds.
Audio intent: quiet unease. The bed is barely there. The counter ticks carry it.
Audio-coupled idea: counter ticks, low and dry, thinning out as the number
settles. One soft cue under the verdict line.
Music: low warm bed, well under the ticks.
Transition mood: soft → Scene 2

### Scene 2 — The re-read — 4.5s
Same document card. Structural markers illuminate down the page one at a time in
Electric Blue: CHAPTER I, Article 5, Article 10, ANNEX I. Each arrival is 1.0s
apart on every other beat. Right column carries the eyebrow "The same document,
re-read" over the line "Chapters, articles and annexes." A glass pill slides in
carrying the product name Audit Bee for the first time.

**Shipped note:** the plan originally had a counter climbing off 2 here. It was
cut rather than invent the post-fix control point count, which is the figure the
"do not invent" rule above protects. The markers carry the beat instead.
Sequential/interaction: yes. Four markers arrive one by one, 1.0s apart, each
with its own light and cue. The full set holds on screen 0.8s after the last.
Audio intent: recognition. Something is being understood.
Audio-coupled idea: a soft, distinct cue per marker, same sound each time.
Music: bed lifts slightly as the first marker lands.
Transition mood: soft → Scene 3

### Scene 3 — The working app — 6s
The real three panel layout, recreated from `src/components`. Setup panel left,
chat centre, evidence checklist right. A cursor selects "All sections" and
clicks Run Analysis. The assessment streams. Checklist rows flip from grey to
status one after another: Met in `C5E0B3`, Partially met in amber, Not met in a
muted red. Row counter reads **239 evidence items**.

At 4.0s into the scene the motion stills. One row flips to **Not met** and the
quoted sentence appears beneath it, small but legible, holding 1.6s:
*"round-the-clock intake is not currently offered"*. Caption in secondary text:
"Disconfirming evidence overrides a favourable excerpt."
Sequential/interaction: yes. A simulated cursor click on Run Analysis, then rows
flipping in sequence on the beat grid at 0.5s spacing for the first eight rows
(these are colour changes, not text to read, so beat spacing is fine), then a
full stop for the quoted sentence.
Audio intent: competence, then a held breath on the catch.
Audio-coupled idea: one click on the button, light ticks under the row flips
that thin out and stop dead at the catch. Silence under the quoted sentence.
Music: steady, no build. It should not celebrate the catch.
Transition mood: clean → Scene 4

### Scene 4 — The deliverable — 5s
The .docx cover page assembles on a glass panel: partner, audit dates, criteria
version, auditor. Then the scorecard table builds row by row in the report's own
palette, `8EAADB` header, `D9D9D9` requirement columns, `C5E0B3` score columns,
`7CBF33` target row. Land the table build on the strong cue at 16.02s.

Table settles. Line in DM Sans ExtraBold, holding 1.25s:
**"The auditor's deliverable, not a chat log."**
Sheet clears at 17.85, hard cut to the Electric Blue `#0000FE` field at 17.9, and
the Audit Bee mark lands on the 18.02s cue under the line "Reads the guide.
Writes the report." Hold to end as the music fades.

**Shipped note:** the report clip ends at 17.9 rather than 18.0 so the contrast
audit never samples the sheet mid-fade, which is what the WCAG pass was failing
on. The 0.12s of clean blue before the mark reads as a deliberate breath.
Sequential/interaction: yes. Scorecard rows build one by one on the beat grid.
Audio intent: arrival, then restraint. It closes, it does not celebrate.
Audio-coupled idea: light paper-settle under the cover assembly, one dry hit on
the final mark.
Music: holds through the table, fades across the last 0.8s.
Transition mood: none, this is the final scene.

**Scene durations:** 3.5 + 4.5 + 6.0 + 5.0 = **19.0s**

**Music mood for this video:** upbeat track used at restrained volume as a warm
professional bed, never as an energy driver.
**Audio summary:** Sparse ticks under a barely present bed, one lift at the
moment of recognition, complete silence under the honesty catch, then a single
dry hit on the mark as the music fades out.
