# Hyperframes Composition Brief: Audit Bee

## Objective
Create a short launch-style brag video for Audit Bee, an AI audit assistant that
reads a compliance program guide, judges evidence against every control point,
and writes the auditor's Full Audit Final Report as a .docx.

## Output
- Composition directory: `brag-output/composition/`
- Rendered video: `brag-output/brag.mp4`
- Format: landscape — 1920x1080
- Duration: 19 seconds

## Source Material
- Project root: `/home/user/audit-bee`
- Primary files read: `README.md`, `package.json`, `src/app/page.tsx`,
  `src/lib/guide-parser.ts`, `src/lib/report-builder.ts`, `src/lib/types.ts`,
  `src/components/AuditSetupPanel.tsx`, `tailwind.config.js`, and the commit history
- Product name: Audit Bee
- Tagline / strongest claim: it reads a 175 page regulation by chapter, article
  and annex, then writes the auditor's final report
- Key UI or visual moment to recreate: the three panel working app from
  `src/app/page.tsx` (setup panel, chat panel, evidence checklist), and the
  Full Audit Final Report scorecard in its real template palette
- Copy that must appear verbatim:
  - "2 requirements found."
  - "EU MDR 2017/745"
  - "239 evidence items"
  - "round-the-clock intake is not currently offered"
  - "Disconfirming evidence overrides a favourable excerpt."
  - "The auditor's deliverable, not a chat log."

## Creative Direction
- Tone preset: `polished`
- Creative direction: quiet premium product film in the NSOffice glass house style
- Interpretation: three to four scenes, longer holds, confidence through
  restraint. Micro easing at 0.2 to 0.3s on `cubic-bezier(0.25, 0.1, 0.25, 1)`,
  soft crossfades, no zoom punches. The numbers carry the drama.
- Angle: most AI document tools demo on a clean PDF. This one was built against
  documents that break parsers. The video opens on a real failure number, then
  the fix, then the product doing the work.
- Hook: a page counter racing to 175 over a regulation, then "2 requirements
  found." holding long enough to sting.
- Outro / punchline: "The auditor's deliverable, not a chat log." then the mark.
- Avoid:
  - Generic SaaS language
  - Abstract filler visuals
  - Unrelated visual redesign
  - Em dashes and emoji in on-screen copy (NSOffice copy discipline)

## Visual Identity
The user asked for the NSOffice Glass UI theme, so brand tokens override the
app's own Tailwind palette.

- Background: `#0B0E14`, panels `#141926`
- Text: `#F2F5FA` primary, `rgba(242, 245, 250, 0.62)` secondary
- Accent: `#0000FE` Electric Blue for fills, `#4D6BFF` for text on dark
- Display font: DM Sans 900 / 800, shipped locally at `assets/fonts/`
- Body font: DM Sans 400 / 500, same files (variable weight 300 to 900)
- Visual references from the project:
  - The three panel layout of `src/app/page.tsx`
  - Evidence statuses from `src/lib/types.ts`: provided, partial, missing
  - The report palette from `src/lib/report-builder.ts`: `8EAADB` table headers,
    `D9D9D9` requirement cells, `C5E0B3` partner score cells, `A6A6A6` totals,
    `7CBF33` target row
  - The `☒` / `☐` checkbox glyphs the report builder writes
- Glass treatment: liquid glass panels over a brand-hued aurora mesh. Glass only
  where the aurora or product UI sits behind it, never over flat ground.

## Storyboard
Use the storyboard in `brag-output/brag-plan.md` as the creative contract.

Scene summary:
1. The failure number — 3.5s — page counter to 175, then "2 requirements found."
2. The re-read — 4.5s — CHAPTER, Article and ANNEX markers light one by one, counter climbs
3. The working app — 6.0s — three panel UI, 239 rows flipping status, then the
   contradiction catch holding in silence
4. The deliverable — 5.0s — report cover and scorecard build, outro line, mark

## Audio
- Audio role: sparse professional accents over a low warm bed
- Audio arc: barely present under the hook, a small lift at the recognition
  moment, steady through the product scenes, complete silence under the honesty
  catch, then one dry hit on the mark as the music fades out
- Music: `assets/music/bed.mp3` (Happy Beats / Business Moves vol 1, ende.app,
  trimmed to 19.5s), 120.19 BPM
- Music treatment: baseline volume 0.22, dip to 0.10 across the catch at
  10.6s to 12.4s, return to 0.22, fade to 0 across the final 0.8s
- Music cue guidance: preset cue file at
  `assets/music/happy-beats-business-moves-vol-1-by-ende-dot-app.music-cues.json`.
  Beat grid every ~0.5s from 3.02s. Strong cues locked at **16.02s** (scorecard
  settles) and **18.02s** (mark lands). Sequential text snaps to every other beat.
- Audio-reactive treatment: subtle. Per-frame data extracted to
  `assets/music/audio-data.json` (585 frames, 16 bands, 30fps). Bass band drives
  aurora brightness and glass panel presence only. No waveform bars, no pulsing type.
- Audio-coupled moments:
  - Scene 1 counter — ticks thinning as the number settles
  - Scene 1 verdict line — one soft impact
  - Scene 2 markers — same warm accent per arrival, 1.0s apart
  - Scene 3 Run Analysis — one click, then light ticks under row flips
  - Scene 3 catch — silence
  - Scene 4 mark — one dry bell
- SFX selection guidance: low high-frequency-risk files only, per
  `skills/brag/assets/sfx/sfx-analysis.md`. Selected:
  `click_003.ogg` (ticks, click), `bong_001.ogg` (marker and row accents),
  `click_005.ogg` (row flips), `impactSoft_medium_001.ogg` (verdict),
  `impactBell_heavy_000.ogg` (final mark)
- Restraint rule: no whooshes, no risers, no impact booms. Roughly five cue
  types across nineteen seconds.

## Hyperframes Instructions
Built with the `hyperframes-core` composition contract, `hyperframes-animation`
motion rules, `hyperframes-creative` audio-reactive guidance, and
`hyperframes-cli` for the check and render gate. The `/hyperframes` entry-point
intent interview was deliberately not entered, per the `/brag` workflow.

Requirements met:
- Real UI from the source project recreated in scene 3
- All text holds past the readability floor
- 19 seconds, inside the 15 to 25 second window
- Music and SFX layer present
- Two strong-cue beat locks, marked `// beat-locked`
- Sequential reveals snapped to the beat grid, marked `// beat-grid`
- `npx hyperframes check` is the single gate before render
