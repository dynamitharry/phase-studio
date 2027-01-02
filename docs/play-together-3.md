# Play Together 3 · Shape a song from the phone

Start from current main. Review baseline 550c78e, after Studio #87 and #86.
Read docs/play-together-2.md, docs/together.md and the actual implementation first.
This is a build brief. Implement the whole experience, beginning with correctness.
Preserve existing songs, old phones, the room protocol and the private membership
reporting binding. Keep changes in Studio. No production deployment or changes
to Exchange, accounts, publishing or licensing are needed for this brief.

## The experience to aim for

The bass player picks up a phone in the middle of a song. A plays. They make B
sparser, copy their unheard B into C, write a pickup in C and audition it
privately. They queue C for the next chorus only. The drummer answers with a
one-bar fill. The host can keep the chorus and discard the fill. After reconnect
both people see exactly what is playing, what is waiting and what was kept.
The song continues if either phone goes away.

## First fix and prove these review findings

The following are code-path findings at the baseline. Add failing regression
tests first. The reviewer's local browser attempt timed out opening the room
before the variation assertion. Do not treat these as device reproductions.

1. **Copy the selected variation.** In src/join/Join.svelte around 52 and 340
   the label uses the viewed slot. pen.svelte.ts and lib/together/wire.ts
   send only the target and action. lib/together/write.svelte.ts around 454
   always copies the playing Patch phrase. Extend the slots test in
   together-write-test.mjs immediately after making B different from A.
   With A playing and B selected, tap +C. Assert C equals B, changing C
   leaves A and B intact, and no audible switch occurs. Carry explicit source
   identity, resolve against host state, handle stale requests and keep the
   previous behaviour for legacy messages. Never silently overwrite a slot.
2. **Always end a temporary fill.** write.svelte.ts around 247–272, 432–438,
   460–467 and 620–629. Start and restore are separate plans. Giving the part
   away or revoking write deletes both, even after the start has run. Another
   plan at the same time can replace the restore. Separate pending launches
   from cleanup of applied changes. Restore exactly once without overwriting
   newer host edits. Test before, during and after a fill with lock, handoff,
   variation launch at the same boundary, stop, seek, disconnect and Keep.
   Check the audible result and saved project after reload.
3. **Keep undo history consistent.** Inactive slot edits bypass the 60-entry
   limit in did(). Vary, Clear and Original on an inactive slot push a deed
   without clearing redo (around 391–392 and 415–422). Use the same bounded
   history rules for all slots. On B edit, undo, then Clear. Redo must be
   unavailable. No-op actions should add no history. Verify undo never writes
   through a newly locked or reassigned source (back at 207–218).
4. **Protect the host's decision.** Check host.svelte.ts around 273–280,
   368–380 and 402. Removing a guest sends them out but leaves their remembered
   identity in known. Confirm a removed phone cannot silently re-enter through
   the remembered-device shortcut when approval is required or doors are shut.
   Preserve normal brief reconnects. Explain the difference between removal
   and a permanent ban. No persistent device fingerprinting.

## V3 musical work

- **Arrange and variations.** Show the active section, occurrence, source,
  playing slot, viewed slot and queued launch in one thumb-friendly strip.
  Give explicit choices for this occurrence, every repeat or the shared
  source. Preview affected destinations. Default to the narrowest safe edit.
  Let the host map slots to sections, duplicate a section with independent
  ideas and return to the original. Persist kept mappings through reload.
  For free-running patches keep A–D useful without creating an arrangement.
- **Performance and listening.** Add a private preview for a variation with
  a clear local audio enable gesture. Use the actual pattern and timing.
  Explain unsupported sounds and offer an explicit fallback. Never send
  recordings or stream master audio to guests for this. Add quantised beat
  repeat, momentary throws and touch release recovery. Record, draw, smooth,
  clear and undo automation on host-approved mixer controls as well as Patch
  knobs. Indicate automation ownership and return to the prior value smoothly.
- **More than presets.** Let players select a region, pin notes or beats,
  change density, register, rhythm and probability independently, preview a
  variation and undo it in one step. Keep the song scale, range, accents and
  locked steps. Use role-specific gestures for bass, chords, drums, samplers,
  Portables and visuals. Keep a playable surface visible on a small phone.
- **Host review and recovery.** Show before/after differences per part,
  including affected sections, new samples and automation. Let the host
  audition, keep or revert individual changes or a whole take. Preserve host
  edits. Test plain(), autosave, versions, export, library, project switching
  and reload. An unkept recording must never leave a silently broken kept pad.
  Give a clear recovery or discard choice after interruption.
- **Timing and collaboration.** Use engine time. Test queued changes over BPM
  changes, pause, seek in both directions, late packets, duplicate messages
  and phone sleep. Never replay a stale edit into a new part. Show pending,
  applied and rejected states. Preserve single-writer rules and host controls.
  Keep room traffic bounded. No extra telemetry or room content in analytics.

## CI investigation, separate from the phone work

GitHub Actions browser 3 failed on form-test/grow in both PR #87
(run 53219936588) and main (53221196049). The same failure was present before
#87 (53209038621). See form-test.mjs around 52. After Stop, gPlant should
settle as the audio tail dies while the grown image remains visible.
Reproduce under software rendering. Compare actual audio decay with canvas
changes and frame timing. Fix the cause in a separate commit. Do not weaken
the assertion or assume the phone code caused it.

## Evidence required before calling it done

- Build the phone client before browser tests. Run existing Together and
  Together Write suites plus the new regressions in Chromium and WebKit.
  Test a desktop host and two guests, older client compatibility and a full
  room. Measure host frame time, gesture-to-sound delay and message volume
  against v2 on the same setup.
- Ship an original playable example with bass, drums, a Portable, sampler
  and a visible section change. Document a two-minute walkthrough. Include
  a short synchronised capture of both screens with original audio.
- Exercise portrait and landscape, physical iPhone, iPad and Android when
  available. Name devices actually tested. Explicitly mark missing coverage.
- Update GUIDE.md and docs/together.md. Report test commands, results,
  remaining gaps and any protocol implications. Open one reviewable PR
  against main. No placeholder controls or silent substitutions. If any
  requirement remains, mark the delivery partial.
