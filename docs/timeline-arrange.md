# Timeline — Arrange instruments and whole patches

Implementation handoff for Phase Studio · OPEN: T2, C1, C4, S2, S3, S4, A2, A3, A4, R1, R2, R3, R4, V1, V2 and V3 have parts that are not verified. Each says which.

**Both scales of arranging are required.** A musician can draw when an instrument plays directly in Patch, then place several complete Patch compositions in one song and edit the instruments inside them. Keep one musical timeline, one transport and one saved arrangement across these views.

Work in increments. Keep each item open until it works in the product and has evidence. Reference tests, recordings or reproducible device checks beside each ID. Continue through the full brief, including visuals and export. Call out blockers and untested devices. Preserve existing projects and the immediate experience of pressing Play on a new patch.

## The first minute

Start with three tracks called **sky**, **handchimes** and **ground**. Keep the patch playing. Open a shallow Arrange drawer at the bottom of Patch. Drag across the handchimes row from the start of cycle 5 to the start of 9. The bells now enter at 5 and fall silent at 9. Sky and ground continue unchanged. Drag the right edge to 13. Tap the clip to hear it alone, then jump back to its source. Change the arpeggiator. The notes visible inside the clip change and the next unscheduled notes follow.

Zoom out. Save this patch as **Garden**, bring in **Transit** and **Afterglow** from Library, and place all three in sequence. Overlap Garden and Transit by two cycles and hear the handover. Open the second occurrence of Garden, move just its bells later, then return to the whole song. The first occurrence still sounds as before. This is the benchmark for the interaction.

## Where it is and how it is checked

The model is in `src/lib/song/model.ts`, and is only data. `src/lib/patch/compile.ts` writes it as Strudel. The view is `src/lib/song/Arranger.svelte`, the same one in the drawer and in Timeline.

- `arrange-test.mjs` runs the written code in Strudel without a browser and compares every onset. Its parts are written below as `arrange-test/regions` and so on.
- `timeline-test.mjs` does it with a mouse, fingers and keys, in Chromium and in Playwright's WebKit. Both run on every pull request.

A box is closed when all of its text works and something shows it. The others say what is left.

## Start from what exists

Read [GUIDE.md](../GUIDE.md), especially Arrange Lab, Arrange view, Patch Mixer sections, Live Glide, Takes, Panel and World Director. Trace Patch compilation through Strudel evaluation, event extraction and the current Timeline before choosing an architecture. Reuse section jumps, scene transitions, parameter targeting, touch gestures and recording wherever their semantics fit. Keep authored arrangements distinct from a recorded Take. Keep hand-written code safe when switching views.

## 1. One timeline, two editing surfaces

- [x] **T1** Keep the current infinite event view and add **Arrange** in Timeline. Distinguish this view switch from the existing Live performance workspace. Switching views must preserve playback position, selection and the active arrangement. Make auditioning the raw patch an explicit, reversible action.
  `timeline-test/edits` goes between the views with the same clips and the same choice. **Arranged** turns the arrangement off and on, and `arrange-test/regions` shows that the patch without it is the very same code.
- [ ] **T2** Put an Arrange action on eligible Patch instruments, groups and mixer channels. Open the bottom drawer focused on that source without losing canvas position or zoom. Select a row to reveal the corresponding module and vice versa. Allow placing a whole patch from Patch or Library.
  `timeline-test/minute`: the drawer opens and the canvas stays where it was, and **Source** goes to the module. Open: a whole patch is brought in from the Patch menu in Arrange, which has the projects of this browser and the examples. It cannot be dropped straight from the Library drawer. A mixer channel's button is in `timeline-test/independent`, and a group's has no test of its own.
- [x] **T3** The drawer and full Timeline edit the same clips. Expand, collapse and resize without stopping playback. Provide fit song, fit selection, follow, independent vertical scroll, horizontal zoom and a visible overview. Let a musician inspect another passage while playback continues.
  `timeline-test/edits` and `crossing`. The drawer is resized at its upper edge.
- [x] **T4** Preserve the existing visual language of coloured track headers, name, mute, solo, level, cycle ruler and fine grid. Keep rows compact enough to see a whole arrangement. Show actual events inside clips, simplified at distance and detailed up close. Make source, occurrence, selection and playhead legible without relying on colour alone. Give the designer freedom over the details.
  Seen in Chromium at 1440, 1180, 820 and 744 wide. A chosen clip has a frame, and one with something of its own has a double edge and says so in words. Level is moved as a curve, and is otherwise in the mixer.

## 2. Playing regions for individual sources

- [x] **I1** Untouched sources keep playing as before. The first drawn region switches only that source to arranged playback. Show **Always**, **Clips** and **Off** clearly. An empty Clips lane is silent. Deleting its last clip must never unexpectedly unmute it. Provide a one-step return to Always and undo.
  `arrange-test/regions`, `timeline-test/minute`.
- [x] **I2** Draw, move, trim either edge, stretch by explicit action, repeat, duplicate, split, copy, paste, multi-select and delete. Distinguish revealing more of a running pattern from changing its rate. Support snap to section, cycle, beat and subdivision, fine adjustment and exact numeric entry. Show start, end and length while dragging.
  `arrange-test/edges`, `timeline-test/edits`.
- [x] **I3** Support a group as one playable source with expandable child rows. Parent and child activity intersect. Respect mixer sections, shared effects, mute and solo. A source must never double simply because it is selected through a group and a channel. Make the reason for silence inspectable.
  `arrange-test/groups`, `rests`. A silent row says why in the bar above.
- [x] **I4** Use half-open musical intervals. An onset at the left edge plays once, one at the right edge belongs to the next region. Let releases and effect tails decay by default and offer an explicit cut. Prevent stuck notes, overlapping duplicates and clicks. Explain or resolve overlaps on the same lane before committing an edit.
  `arrange-test/regions`, `edges`, `tails`. What would be covered is said while dragging, `timeline-test/edits`.
- [x] **I5** Create named sections, reorder or duplicate them with their contents, select a loop range across sections, jump while playing, queue changes beyond scheduler lookahead and play from the cursor. Offer play once, loop selection and repeat song. Extend the timeline as needed without a fixed maximum song length.
  `arrange-test/ends`, `loop`, `timeline-test/moves`, `crossing`.

## 3. Living clips and variations

- [ ] **C1** Clips reference editable Strudel patterns and Patch sources. Editing a source affects all linked uses. Make link status and affected uses visible. Support independent copies and resetting individual overrides. Preserve stable identities across rename, duplication, project reload and undo.
  `arrange-test/variations`, `song`, `timeline-test/song`, `independent`: a clip keeps its name in the file through a reload, an independent copy and an undo. Open: a rename has no test of its own.
- [x] **C2** Give each occurrence its own transpose, rate, pattern offset, gain, pan, fades and parameter overrides, including cutoff and effects. Demonstrate Bass A unchanged, B up an octave, C at double speed and D with a lower cutoff, all from one source.
  `arrange-test/variations` has the four from one source, and `timeline-test/edits` makes them by hand.
- [x] **C3** Offer **Restart here** and **Follow song** for pattern phase. Explain which part of a long pattern plays after moving or trimming. Splitting a clip must preserve the music across the split until edited. Document what repeats and what evolves when looping or revisiting generative sections.
  `arrange-test/edges`, `tails`. What repeats is told in [GUIDE.md](../GUIDE.md#arrange-say-when-everything-plays).
- [ ] **C4** Use the actual scheduled patterns and queryArc results for notes, rests, chords and velocities after transformations. Verify sometimes, every, rev, fast, slow, seeded randomness and arpeggios. Preview queries must not advance Logic Lab memory or change what will play. Distinguish unpredictable live input from known future events. Only show waveforms from real audio.
  The notes in a clip come from queryArc on the patterns that play. `arrange-test/logic` shows that asking does not move Logic Lab. Open: sometimes, every and rev are not compared one by one inside a clip.

## 4. Whole patches in a song

- [x] **S1** Provide a song overview where a complete saved Patch is one clip. Mix different patches, repeat the same one, show an overview of its musical content and expand it in place. Keep the parent song position visible while editing a local timeline. A breadcrumb returns to the same selection and zoom.
  `arrange-test/song`, `timeline-test/song`.
- [ ] **S2** Distinguish **Edit this occurrence**, **Edit shared source** and **Make independent**. Default local arrangement edits to this occurrence. Keep a project-owned playable version of imported patches. Library changes require explicit adoption. Show missing assets and relink them. Prevent recursive embedding.
  One time and the shared source: `arrange-test/song`, `crossing`, `timeline-test/song`. A song inside a song is left out, `arrange-test/strangers`. `timeline-test/independent`: a patch of its own for one time. Open: taking in a newer version and finding a missing file have no browser test.
- [ ] **S3** Song tempo and the Strudel transport govern all occurrences. Explain how a source with another tempo or section length fits. Respect internal arrangement, pattern offsets, section repeats and nested automation. A parent boundary limits new child events. Keep channel IDs, controls, effects, Logic state and visuals isolated between instances.
  `arrange-test/song`: names, effects and time are apart. Open: Logic state and Panel in two patches at once.
- [ ] **S4** Support hard cuts, intentional gaps, layered patches and adjustable crossfades. Show the fade overlap and both active sources. Offer linked or independent audio and picture fades. Preload the next patch and report unavailable assets ahead of the boundary. Preserve headroom and release inactive resources after tails.
  `arrange-test/crossing`, `curves`. The next patch is made ready four cycles before it plays. Open: headroom in a crossfade is not measured, and separate fades for the picture have no browser test.
- [x] **S5** Keep the current Patch section mixer and the code Arrange strip meaningful. Show how existing sections constrain clips. Provide a reversible path to bring supported sections into Arrange without applying the same gate twice. Custom or computed code that cannot round-trip stays intact and clearly labelled.
  `arrange-test/rests`. A project written in code keeps its code and its own strip, and Arrange says so.

## 5. Automation and visuals

- [x] **A1** Reveal automation under a lane or directly from a Patch control. Support edit points, curves, steps, ramps, exact values, recording a gesture, erase, copy and bypass. Offer clip-relative and song-relative automation. Moving a clip moves its relative curves. Splitting preserves the value at the boundary.
  `arrange-test/curves`, `timeline-test/moves`. Recording a gesture has been built and is not covered by a test.
- [ ] **A2** Reach mixer levels and pans, synth and effect controls, Sound Lab macros, Portables, Logic behaviour, Panel mappings and eligible visual parameters. Clearly explain unavailable targets. Show the effective value and which of base, section, automation, modulation cable or live gesture controls it. Define touch takeover and return. Reuse existing precedence rules where possible.
  `timeline-test/moves`: a hand takes a value from its curve, and **Return** gives it back. Open: Master cannot be moved by a curve, choices with named steps are set for a clip and not on a curve, and Panel reaches only the patch that is open.
- [ ] **A3** Place visual clips and point cues on the same ruler. Activate shaders and worlds, transition between visualizations, keyframe cameras, trigger a Shockwave once, and change a Logic state at a section. Honour Director curves. A seek must not replay all skipped triggers. Explain any limits on restoring physical simulation state.
  `arrange-test/loop`, `crossing`: one strike for every pass, and none for what was jumped over. Open: cameras are keyed in the Director and not on this ruler, and where things in a World have moved to cannot be brought back by a jump.
- [ ] **A4** Film and record the arranged performance with synchronized audio, visuals and automation. Keep Panel and Live usable while arranging. Record actual overrides in Takes without silently rewriting the arrangement.
  `timeline-test/recorded`: a recording has sound, and writes nothing in the arrangement. Open: a film of an arrangement, and a replay of a take of one, have not been tried.

## 6. Reliability, touch and portability

- [ ] **R1** Use official Strudel scheduling and pattern operations. Keep UI animation subordinate to the engine clock. Live edits should affect the next safe musical boundary without restarting unrelated voices. Show pending changes. Test pauses, stop, tempo changes, long sessions and invalid edits. Keep the last working arrangement playable.
  `timeline-test/recorded`, `crossing`: pause, tempo, loop and end. Open: sessions of hours.
- [ ] **R2** Design for landscape iPad and desktop. One finger edits, two fingers navigate. Lifting fingers in either order must never jump the canvas, alter a clip or leave a gesture active. Handle cancellation, rotation and focus loss. Provide visible touch actions, keyboard navigation, shortcuts and undo/redo for compound edits.
  `timeline-test/fingers`: either finger first, lifted or cancelled, and a lost window. Open: a real iPad.
- [ ] **R3** Keep editing responsive with many lanes, nested patches and active visuals. Render only visible detail, bound event queries and avoid running every World simultaneously. Record device and browser versions, audio dropouts, UI responsiveness and memory behaviour. Compare against the same project in the existing event view.
  Night Crossing in Chromium 160 on a Mac with 10 cores, 1440 by 900: 60 pictures a second in the drawer, in Timeline and in the event view, none later than 17 ms, and 44 to 67 MB of JavaScript. Open: much larger songs, dropouts in the sound, and a tablet.
- [ ] **R4** Autosave the arrangement, sources, overrides, routing, automation, cues and dependencies. Round-trip through project export, .phase packages, Library and Player. Test on a clean device with the original library absent. Migrate old projects without enabling arrangement unexpectedly.
  `arrange-test/files`, `strangers`, `timeline-test/edits`, `sent`. A clip in a file can only carry knobs and choices, so no code comes in that way. Open: a song with samples of its own on a clean device.
- [x] **R5** Generate readable standard Strudel code for supported arrangements using official constructs such as arrange and stack. Check actual event timing in strudel.cc. Show an export review for unsupported state, custom assets and visuals. Offer an editable capture of a chosen span where useful. Preserve a complete Phase version and never silently discard the original code.
  The code uses `stack`, `filterWhen`, `late`, `fast`, `ribbon` and `signal`, with small helpers written out at the top, and not `arrange`. Night Crossing was opened on strudel.cc on 2026-12-27: it played with no error and had events in all 32 cycles and none after. The export review names cues and pictures. The Timeline's Events view has the notes of any span.

## Acceptance session — Night Crossing

Ship a playable, editable example made using the public UI. Use 32 cycles, displayed from 1. Garden plays 1–8, Transit 7–16, Garden again 17–24 and Afterglow 25–32. The first overlap is a two-cycle crossfade. Put the bells in local cycles 5–8 of the first Garden and 7–8 of its second occurrence. Automate cutoff, fade a shader into a World and fire a Shockwave on the first beat of cycle 25.

**Night Crossing** is among the examples in Patch, and so are its three patches. The one that is shipped is put together by `src/lib/song/examples.ts`, with the same functions as the view uses. `timeline-test/song` makes the same layout from Garden with only what is on the screen.

- [ ] **V1** Start with the three-track patch and reproduce the first-minute workflow using only the drawer. Open full Timeline and confirm the same selections, audible regions and notes. Move only the second bells entrance. Change the shared instrument and hear both occurrences update.
  `timeline-test/minute`, `song`. Open: nobody has listened to it beside this list.
- [ ] **V2** Verify bell activity in song cycles 5–8 and 23–24. Check the crossfade starts at 7 and ends at 9. Loop cycles 23–26, hear each onset once and observe one Shockwave per pass. Seek into 26 without firing the missed cue. Split a sustained passage, undo, reload and compare actual event traces and audio.
  `arrange-test/crossing` has all of it as event traces: bells, crossfade, loop, one wave for each pass, the jump into 26 and a split held chord. Open: the sound itself is not compared.
- [ ] **V3** Test desktop Chromium, Safari and physical iPadOS Safari. Include automated timing, serialization and interaction coverage in CI. Export the example to Player and a clean .phase import. Include a portable music-only variant tested in Strudel. Update the guide with the drawer, nesting, shortcuts, export limits and examples.
  `timeline-test/sent` makes a Player and a clean .phase import, in Chromium and WebKit. Open: Safari on a Mac and a physical iPad. Playwright's WebKit is not that.

**Done means a musician can go from a live patch to a complete audiovisual song, return to any source and change it, then share a playable result.** Report remaining IDs explicitly until every item is verified.
