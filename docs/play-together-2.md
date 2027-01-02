# Play Together 2.0 — compose together from phones

Implementation handoff for Phase Studio

**When I take Bass, show me the bassline already playing in the song. Let me change it with my thumb, hear it come around again, then put the phone down while it keeps playing.** Give the drummer, chord player, sampler, effects musician and VJ the same creative ownership of their parts.

Build the complete experience. Own the visual design, interaction details and wording. Keep the instant response, QR entry, six-character room code and account-free guest page. The host computer remains the instrument, clock and source of truth. Phones are touch instruments and pattern editors.

## Start with a working musical journey

1. Open a real Patch with a bass sequence, a synth and downstream effects. Start playback and open a room. Join from a phone, choose Bass and see the actual notes, rests, loop length and moving playhead. Start on Sequence when an editable pattern is already playing.
2. Tap a rest to add a note. Drag vertically to change pitch, horizontally to move it, and drag its edge to extend it. Make one note slide into the next. The host sees the change on the original Patch module. The next pass plays it through the same synth, effects and mixer channel.
3. Switch to Play, record two notes into the loop, then return to Sequence. Undo the recording as one action. Copy A to B, vary the ending and queue B for the next cycle. Show exactly when it will start.
4. The host edits a different step. The phone updates in place. A second phone programs drums at the same time. Neither guest needs to hold a key to keep the song going.
5. Turn off the bass phone. Release held notes immediately on disconnect and keep its completed pattern playing. The host can keep, revert or hand over that part independently of the drummer.

Use this journey as the first vertical slice and as a release test. A separate generic phone loop playing over the existing bassline fails this test.

## One instrument, three views

**Play** keeps today's immediate pads, keys and gestures. **Sequence** edits the repeating phrase or automation. **Sound** exposes the relevant musical controls. Adapt the views to the role. Keep the current part, transport position, record state, pending changes and undo within reach. Make live input, overdub and replace distinct. A guest should always know whether a press will be recorded.

Design portrait first, with more visible steps in landscape. Support short and long patterns, odd lengths, multiple cycles, ties and overlapping notes where supported. Sixteen steps is a useful starting view. Preserve the source's resolution and timing. Offer paging or zoom and precise editing without a hardware keyboard. Let a player paint across steps without toggling the same step repeatedly. Handle multi-touch, cancellation, screen lock, orientation and safe areas. Provide tap alternatives to dragging. Keep controls steady as the playhead moves.

## Give each role a purpose

| Role | Required experience |
| --- | --- |
| Bass and melody | Scale-aware piano roll, octave, gate, velocity, accents, slides, rests and ties. Record held notes and edit them. Offer relevant voice controls such as cutoff, resonance and envelope. |
| Drums and sampler | One row per sound, live pads, velocity, probability, swing, ratchets, ghost notes, fills and per-row mute. Choose host-approved sounds or capture a short phone sample for a pad. Preserve kit routing. |
| Chords and arp | Build and edit progressions in the song key. Change chord quality, duration, inversion, voicing and arpeggiator direction, range and rhythm. Show the resulting notes. |
| Mixer and effects | Preserve faders. Add assignable XY control, delay throws, beat repeat and filter/reverb gestures. Record, draw, smooth, clear and undo looping automation. Show existing modulation and who has control. |
| Visuals | Let a VJ switch approved visuals, adjust exposed shader parameters, move World Lab cameras, fire events and sequence or record gestures. Provide meaningful feedback without streaming the host screen. |
| Voice | Record with explicit microphone permission, trim, pitch, play chromatically and sequence a short recording. Allow reassignment to drum pads. Explain when audio reaches the host and when it is retained. |
| Portables | Assign a whole Portable. Render its creator-designed front panel with working keys, knobs, pads, pages, displays and sequencers. Reflect changes in both directions. Fit wide panels through readable zoom or paging. Keep execution and synthesis on the host. |

Provide A/B/C/D variations, copy, queued switching, bounded mutation, fill, clear with undo and a way back to the original. Scope actions to the assigned part. Map variations to existing song structures where appropriate and explain their scope. A fill must return to the intended pattern. Keep custom timing and unedited data intact.

## Respect the musician's patch

- Identify the real upstream pattern source and what it drives. Show a meaningful choice when multiple sources feed an instrument. If one sequence drives several instruments, explain the impact and require host approval to share or make an independent copy.
- Show the active Arrange section, clip and variation. Distinguish editing one occurrence from a shared pattern. Respect mutes, locks, transposition, timing, clip boundaries and automation. Explain a silent part. Never silently remove a user's arrangement.
- For generative Logic or Motion, offer meaningful editable inputs or macros. For arbitrary Strudel code, allow live play and offer explicit host-approved capture of a chosen passage into a separate editable variation. Preserve the original generator and a route back. Never silently flatten a changing phrase into a fixed loop or claim a preview is the original source.
- Apply accepted edits to the real host model using existing Patch, Strudel, Inspector, Portable and Arrange behavior. Preserve routing, downstream processing and code ownership. Keep the host scheduler authoritative. Avoid restarting playback, duplicate triggering or retriggering unrelated voices.

## Host control and session lifetime

- **Jam** is the default. Temporary changes are visible in Patch and audible to everyone in the room. Keep them out of ordinary autosaves, exports, versions and library originals until accepted. Preserve unrelated host edits.
- **Keep** commits one part or selected parts into the project as an undoable action, including required assets. Confirm what will be saved. **Revert** restores the relevant baseline without undoing other players' work. A later revert must respect an earlier Keep.
- **Lock** independently grants live play, sequencing, sound, recording and individual parameter permissions. Let the host reclaim, reassign, mute, silence held notes and remove a guest. Revoke stale assignments immediately. Prevent double ownership by default.
- On guest loss, separate momentary actions from durable musical edits. On reconnect, resync before enabling edits. Explain what happens on host reload, project change and room closure. Offer Keep or discard before knowingly losing uncommitted work. Any recovery copy stays local to the host and separate from the saved project.
- Add a room lock and optional host approval for newcomers. A room code alone must never grant arbitrary project editing.

## Two-way sync, privacy and cost

Review docs/together.md, src/lib/together/host.svelte.ts, parts.ts, talk.ts, Together.svelte, src/join/Join.svelte, together/room.ts, together/worker.ts and together-test.mjs. At b76ba04 the guest protocol supports take, down, up, turn and voice. The Worker persists the room stage and can relay targeted messages. Keep the public stage small. Prefer targeted messages for an assigned editor's initial state and updates. Reuse the deployed relay if possible.

- Share only a bounded representation of the assigned part. Tell the host that guests can now see its musical data. Keep full project files, raw code, host keys, private notes, library contents and unrelated parts off guest devices. No guest-supplied scripts, arbitrary paths or executable Portable definitions. Validate identities, permissions, bounds and payloads at the host on every edit.
- Give edits stable targets, revisions and acknowledgements. Handle late, repeated and out-of-order messages. Merge independent changes. Resolve conflicting edits explicitly and resync stale clients without losing newer work. Invalidate queued commands on handover, project switch or module deletion.
- Keep local touch feedback immediate. Show pending, accepted and rejected changes. Sync the playhead from host timing and distinguish the next safe scheduling boundary from the moment of touch. Handle tempo changes, swing, stop, seek and loop wraps. Interpolate visuals locally.
- Send small changes, coalesce continuous gestures and guarantee the final value. Prioritise note releases. Avoid continuous audio, frame streaming, full-pattern broadcasts on every gesture and per-step database writes. Respect current limits of 16 guests, 60 messages per second per guest, burst 180 and message lengths of 64,000 guest / 256,000 host. Measure traffic and storage operations.
- Keep recordings short and bounded, stop microphone tracks and release buffers. Forward recordings only to the host. No permanent server storage of patterns or audio. Do not log room codes, credentials, voice data or musical payloads. Update privacy disclosures to match actual behavior.
- Preserve older guests through capability negotiation and graceful fallback. Keep the existing Studio-only origin policy. No changes to Exchange, signups, billing or production deployments. If a Worker change is genuinely needed, document compatibility, rollout, rollback and cost implications for a separate deployment decision.

## Definition of done

Every role and workflow above is in scope. Deliver one reviewable PR against main. A pad-only demo, disconnected controls or mock playhead do not satisfy the brief.

Where it stands. What is ticked is tested by `together-write-test.mjs` or `together-test.mjs`, in Chrome and in WebKit.

- [x] The full bass journey from an existing Patch: the real notes, every gesture, the host's edit on the phone, recording undone as one, A to B at the boundary it was promised for, a second drummer, and playback after a phone disappears.
- [ ] Screen recordings of both screens with sound.
- [ ] An example session made for it. *Night Drive Home* with *Caravan* from Portables covers every role except a ready sampler, which a recorded voice becomes.
- [x] A custom multi-page Portable, a phone recording turned into a rhythm, and denied microphone access.
- [x] The saved project before Jam, after Revert, and after Keep plus reload. Held notes end when a phone disappears. Shared sources ask first.
- [ ] Sound across tempo changes and seeks while something is queued. Loop boundaries are tested, these are not.
- [x] Simultaneous edits, stale assignments, locks, messages sent twice, removal, dropped connections, older clients and a full room. Only the one who has a part receives its data.
- [x] Portrait and landscape in the size of a phone, and a desktop host, in Chromium and WebKit.
- [ ] Physical iPhone, iPad and Android. None of it has been tried on a real one.
- [x] Delay, messages, evenness of the host's page and size of the guest page. See [together.md](together.md#what-it-costs).
- [x] GUIDE.md and docs/together.md, with what is not there yet.
- [ ] Beat repeat, and automation of the Studio mixer. Patch knobs have curves.
- [ ] Variations mapped to song structures, and editing one occurrence in Arrange. What is written is heard wherever the pattern plays, and the phone says so.
