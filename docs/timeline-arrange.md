# Timeline — Arrange instruments and whole patches

Implementation handoff for Phase Studio · OPEN

**Both scales of arranging are required.** A musician can draw when an instrument plays directly in Patch, then place several complete Patch compositions in one song and edit the instruments inside them. Keep one musical timeline, one transport and one saved arrangement across these views.

Work in increments. Keep each item open until it works in the product and has evidence. Reference tests, recordings or reproducible device checks beside each ID. Continue through the full brief, including visuals and export. Call out blockers and untested devices. Preserve existing projects and the immediate experience of pressing Play on a new patch.

## The first minute

Start with three tracks called **sky**, **handchimes** and **ground**. Keep the patch playing. Open a shallow Arrange drawer at the bottom of Patch. Drag across the handchimes row from the start of cycle 5 to the start of 9. The bells now enter at 5 and fall silent at 9. Sky and ground continue unchanged. Drag the right edge to 13. Tap the clip to hear it alone, then jump back to its source. Change the arpeggiator. The notes visible inside the clip change and the next unscheduled notes follow.

Zoom out. Save this patch as **Garden**, bring in **Transit** and **Afterglow** from Library, and place all three in sequence. Overlap Garden and Transit by two cycles and hear the handover. Open the second occurrence of Garden, move just its bells later, then return to the whole song. The first occurrence still sounds as before. This is the benchmark for the interaction.

## Start from what exists

Read [GUIDE.md](../GUIDE.md), especially Arrange Lab, Arrange view, Patch Mixer sections, Live Glide, Takes, Panel and World Director. Trace Patch compilation through Strudel evaluation, event extraction and the current Timeline before choosing an architecture. Reuse section jumps, scene transitions, parameter targeting, touch gestures and recording wherever their semantics fit. Keep authored arrangements distinct from a recorded Take. Keep hand-written code safe when switching views.

## 1. One timeline, two editing surfaces

- [ ] **T1** Keep the current infinite event view and add **Arrange** in Timeline. Distinguish this view switch from the existing Live performance workspace. Switching views must preserve playback position, selection and the active arrangement. Make auditioning the raw patch an explicit, reversible action.
- [ ] **T2** Put an Arrange action on eligible Patch instruments, groups and mixer channels. Open the bottom drawer focused on that source without losing canvas position or zoom. Select a row to reveal the corresponding module and vice versa. Allow placing a whole patch from Patch or Library.
- [ ] **T3** The drawer and full Timeline edit the same clips. Expand, collapse and resize without stopping playback. Provide fit song, fit selection, follow, independent vertical scroll, horizontal zoom and a visible overview. Let a musician inspect another passage while playback continues.
- [ ] **T4** Preserve the existing visual language of coloured track headers, name, mute, solo, level, cycle ruler and fine grid. Keep rows compact enough to see a whole arrangement. Show actual events inside clips, simplified at distance and detailed up close. Make source, occurrence, selection and playhead legible without relying on colour alone. Give the designer freedom over the details.

## 2. Playing regions for individual sources

- [ ] **I1** Untouched sources keep playing as before. The first drawn region switches only that source to arranged playback. Show **Always**, **Clips** and **Off** clearly. An empty Clips lane is silent. Deleting its last clip must never unexpectedly unmute it. Provide a one-step return to Always and undo.
- [ ] **I2** Draw, move, trim either edge, stretch by explicit action, repeat, duplicate, split, copy, paste, multi-select and delete. Distinguish revealing more of a running pattern from changing its rate. Support snap to section, cycle, beat and subdivision, fine adjustment and exact numeric entry. Show start, end and length while dragging.
- [ ] **I3** Support a group as one playable source with expandable child rows. Parent and child activity intersect. Respect mixer sections, shared effects, mute and solo. A source must never double simply because it is selected through a group and a channel. Make the reason for silence inspectable.
- [ ] **I4** Use half-open musical intervals. An onset at the left edge plays once, one at the right edge belongs to the next region. Let releases and effect tails decay by default and offer an explicit cut. Prevent stuck notes, overlapping duplicates and clicks. Explain or resolve overlaps on the same lane before committing an edit.
- [ ] **I5** Create named sections, reorder or duplicate them with their contents, select a loop range across sections, jump while playing, queue changes beyond scheduler lookahead and play from the cursor. Offer play once, loop selection and repeat song. Extend the timeline as needed without a fixed maximum song length.

## 3. Living clips and variations

- [ ] **C1** Clips reference editable Strudel patterns and Patch sources. Editing a source affects all linked uses. Make link status and affected uses visible. Support independent copies and resetting individual overrides. Preserve stable identities across rename, duplication, project reload and undo.
- [ ] **C2** Give each occurrence its own transpose, rate, pattern offset, gain, pan, fades and parameter overrides, including cutoff and effects. Demonstrate Bass A unchanged, B up an octave, C at double speed and D with a lower cutoff, all from one source.
- [ ] **C3** Offer **Restart here** and **Follow song** for pattern phase. Explain which part of a long pattern plays after moving or trimming. Splitting a clip must preserve the music across the split until edited. Document what repeats and what evolves when looping or revisiting generative sections.
- [ ] **C4** Use the actual scheduled patterns and queryArc results for notes, rests, chords and velocities after transformations. Verify sometimes, every, rev, fast, slow, seeded randomness and arpeggios. Preview queries must not advance Logic Lab memory or change what will play. Distinguish unpredictable live input from known future events. Only show waveforms from real audio.

## 4. Whole patches in a song

- [ ] **S1** Provide a song overview where a complete saved Patch is one clip. Mix different patches, repeat the same one, show an overview of its musical content and expand it in place. Keep the parent song position visible while editing a local timeline. A breadcrumb returns to the same selection and zoom.
- [ ] **S2** Distinguish **Edit this occurrence**, **Edit shared source** and **Make independent**. Default local arrangement edits to this occurrence. Keep a project-owned playable version of imported patches. Library changes require explicit adoption. Show missing assets and relink them. Prevent recursive embedding.
- [ ] **S3** Song tempo and the Strudel transport govern all occurrences. Explain how a source with another tempo or section length fits. Respect internal arrangement, pattern offsets, section repeats and nested automation. A parent boundary limits new child events. Keep channel IDs, controls, effects, Logic state and visuals isolated between instances.
- [ ] **S4** Support hard cuts, intentional gaps, layered patches and adjustable crossfades. Show the fade overlap and both active sources. Offer linked or independent audio and picture fades. Preload the next patch and report unavailable assets ahead of the boundary. Preserve headroom and release inactive resources after tails.
- [ ] **S5** Keep the current Patch section mixer and the code Arrange strip meaningful. Show how existing sections constrain clips. Provide a reversible path to bring supported sections into Arrange without applying the same gate twice. Custom or computed code that cannot round-trip stays intact and clearly labelled.

## 5. Automation and visuals

- [ ] **A1** Reveal automation under a lane or directly from a Patch control. Support edit points, curves, steps, ramps, exact values, recording a gesture, erase, copy and bypass. Offer clip-relative and song-relative automation. Moving a clip moves its relative curves. Splitting preserves the value at the boundary.
- [ ] **A2** Reach mixer levels and pans, synth and effect controls, Sound Lab macros, Portables, Logic behaviour, Panel mappings and eligible visual parameters. Clearly explain unavailable targets. Show the effective value and which of base, section, automation, modulation cable or live gesture controls it. Define touch takeover and return. Reuse existing precedence rules where possible.
- [ ] **A3** Place visual clips and point cues on the same ruler. Activate shaders and worlds, transition between visualizations, keyframe cameras, trigger a Shockwave once, and change a Logic state at a section. Honour Director curves. A seek must not replay all skipped triggers. Explain any limits on restoring physical simulation state.
- [ ] **A4** Film and record the arranged performance with synchronized audio, visuals and automation. Keep Panel and Live usable while arranging. Record actual overrides in Takes without silently rewriting the arrangement.

## 6. Reliability, touch and portability

- [ ] **R1** Use official Strudel scheduling and pattern operations. Keep UI animation subordinate to the engine clock. Live edits should affect the next safe musical boundary without restarting unrelated voices. Show pending changes. Test pauses, stop, tempo changes, long sessions and invalid edits. Keep the last working arrangement playable.
- [ ] **R2** Design for landscape iPad and desktop. One finger edits, two fingers navigate. Lifting fingers in either order must never jump the canvas, alter a clip or leave a gesture active. Handle cancellation, rotation and focus loss. Provide visible touch actions, keyboard navigation, shortcuts and undo/redo for compound edits.
- [ ] **R3** Keep editing responsive with many lanes, nested patches and active visuals. Render only visible detail, bound event queries and avoid running every World simultaneously. Record device and browser versions, audio dropouts, UI responsiveness and memory behaviour. Compare against the same project in the existing event view.
- [ ] **R4** Autosave the arrangement, sources, overrides, routing, automation, cues and dependencies. Round-trip through project export, .phase packages, Library and Player. Test on a clean device with the original library absent. Migrate old projects without enabling arrangement unexpectedly.
- [ ] **R5** Generate readable standard Strudel code for supported arrangements using official constructs such as arrange and stack. Check actual event timing in strudel.cc. Show an export review for unsupported state, custom assets and visuals. Offer an editable capture of a chosen span where useful. Preserve a complete Phase version and never silently discard the original code.

## Acceptance session — Night Crossing

Ship a playable, editable example made using the public UI. Use 32 cycles, displayed from 1. Garden plays 1–8, Transit 7–16, Garden again 17–24 and Afterglow 25–32. The first overlap is a two-cycle crossfade. Put the bells in local cycles 5–8 of the first Garden and 7–8 of its second occurrence. Automate cutoff, fade a shader into a World and fire a Shockwave on the first beat of cycle 25.

- [ ] **V1** Start with the three-track patch and reproduce the first-minute workflow using only the drawer. Open full Timeline and confirm the same selections, audible regions and notes. Move only the second bells entrance. Change the shared instrument and hear both occurrences update.
- [ ] **V2** Verify bell activity in song cycles 5–8 and 23–24. Check the crossfade starts at 7 and ends at 9. Loop cycles 23–26, hear each onset once and observe one Shockwave per pass. Seek into 26 without firing the missed cue. Split a sustained passage, undo, reload and compare actual event traces and audio.
- [ ] **V3** Test desktop Chromium, Safari and physical iPadOS Safari. Include automated timing, serialization and interaction coverage in CI. Export the example to Player and a clean .phase import. Include a portable music-only variant tested in Strudel. Update the guide with the drawer, nesting, shortcuts, export limits and examples.

**Done means a musician can go from a live patch to a complete audiovisual song, return to any source and change it, then share a playable result.** Report remaining IDs explicitly until every item is verified.
