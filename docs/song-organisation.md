# Songs and projects — implementation handoff

Help musicians answer three questions quickly. Where is the track I was working on yesterday? Which version had the good ending? What order do I want these songs in for my set?

This brief covers organising whole Studio projects. Arrange continues to own sections inside a song. This is a separate deliverable from Motion Lab. Both briefs share a branch for handoff only. Start implementation from current main, including Library 2.0 (PR #66). Coordinate with work on new project types so an older snapshot never drops an unfamiliar field.

## What is there today

Source and guide review at 19cdef5. Recheck current behavior on desktop and iPad before editing.

- The project button in src/routes/+page.svelte renders every db.list item above New project and the file actions. Each row has a Patch or Code icon, title and active check. Similar names are hard to distinguish. Delete warns that the project cannot be recovered and removes it from the list.
- Library already has Mine, Factory, Exchange, folders, tags, saved searches, sorting, gallery and isolated Try. Heard records auditions. Someone who worked on a song last night might never have auditioned it there.
- Review src/lib/projects.ts, keep.svelte.ts, stock/Drawer.svelte, stock/stock.svelte.ts and all rename, duplicate, import, backup, delete and media-reference paths. Preserve existing IndexedDB recovery, unreadable-data protection, storage warnings and single-writer safeguards. The recovery copy is valuable even after musicians gain explicit versions.

## 1. Make the project button fast at any library size

Keep the current title visible. Put **New project**, **Find a project** and **All projects** within immediate reach. Show a short list of pinned and recently opened songs, with the current one marked. Keep rename, duplicate, checkpoint, export and move to trash accessible without scrolling through the collection. Separate examples from personal work.

Search all local songs directly from the switcher. Support keyboard navigation and a discoverable shortcut that respects text editing and existing shortcuts. On touch, make search, row actions and dismissal explicit. Show enough context to tell two songs called Untitled apart. Opening a result must respect existing save and transport behavior. Moving focus, searching and previewing must leave the active song alone.

## 2. A dedicated Projects view inside Library

All projects opens a project-focused view of Mine. Reuse existing records, identifiers, folders, favourites, tags, filters and saved searches across both surfaces. Preserve the previous general Library view when leaving. Use one consistent name for the same object throughout Studio.

- Offer a dense list and visual gallery. Lead with title, last musical edit, folder and an optional colour or cover. Show BPM, Code/Patch, status and a short note where space permits. Distinguish project tempo from variable tempo in code. Show duration only when meaningful. Many pieces loop indefinitely.
- Provide useful views such as Continue, Pinned, Unfiled, Albums & Sets, Archive and Trash. Keep examples accessible in Factory. Preserve existing user edits to bundled songs, even when the name matches a factory example. Never classify or discard work by title alone.
- Allow optional notes, tags and a lightweight workflow status such as Sketch, In progress, Ready and Finished. Support combined filtering and saved views like “unfinished dub tracks, 110–125 BPM”. Search notes too. Keep personal notes and workflow metadata out of public packages by default.
- Distinguish last opened, last musically edited, created and last previewed. Opening, pinning, moving, renaming or auditioning must not promote a project in the last-edited sort. Give legacy projects with unknown dates a stable fallback. Never stamp every old song as edited today.
- Include multi-select, move, tag, change status, archive, restore and backup. Offer touch actions alongside dragging. Make scope and selection count clear. Preserve scroll position, filters and selection when returning from details.
- Reuse Try for a clearly labelled, isolated song preview. Help users recognise a track by ear before switching. Show when preview is unavailable or needs review. No execution of untrusted project code during browsing. Stop preview on dismissal and prevent unexpected overlapping audio.

## 3. Albums and setlists

Folders answer where a song lives. An ordered collection answers which songs belong together. Let the same project appear in an EP, a live set and a shortlist without duplicating project data. Reuse existing collection infrastructure where appropriate.

Create and name lists, add songs from either surface, reorder by drag or buttons and show the next title. Allow a reprise with its own cue note. Give each occurrence an identity and keep references stable through renames and moves. Removing a song from a set must never delete it. Support deliberate previous/next opening with clear transport behavior. Automatic playback and gapless live transitions are outside this brief.

## 4. Versions without a pile of copies

Keep autosave for normal edits. Add **Save version** with an optional label and note, then show named checkpoints beneath the song. **Duplicate** creates an independent project. Explain this distinction before committing.

Capture the whole creative state, including code, Patch, Arrange, scenes, visuals, labs, controls and required media references. Preview a checkpoint safely, open it as a new project or restore it in place. Before restoring, preserve the current working state as a recoverable checkpoint. Keep the song identity, folder and set membership intact. Make storage cost and version removal understandable. Avoid copying large recordings on each save.

## 5. Safe housekeeping

- Archive finished songs without losing references. Trash is recoverable from every deletion entry point. Offer immediate Undo. Keep trashed items out of normal lists, mark unavailable set entries and restore them in place. Handle the active song and last remaining song safely. Never start a different song automatically because an item was removed.
- Permanent deletion requires explicit confirmation with scope, affected versions, set references and media consequences. No silent expiry. Keep media needed by other songs, versions, recoverable items and library entries. Count references before reclamation.
- Make local-only storage and backup discoverable. Full backup and restore must round-trip organisation, versions, set order and assets. Keep public sharing separate from private backup. Test older backups, identical names, ID collisions, missing files, cancelled imports, failed writes and two tabs. On failure keep the last good data and offer a way out.
- Keep this local-first. No changes to signups, publication gates, cloud sync or backend services.

## Evidence required before completion

- [x] Seed 300 projects including repeated names, older projects, mixed Patch and Code songs, finished tracks and edited demos. Show a musician finding yesterday's sketch from the title button without scrolling the full list. Verify New remains immediately accessible.
  **Evidence:** `songs-test/finding`, in Chrome and WebKit: 300 songs, some of them called Untitled, some finished, some undated. A word from a note finds yesterday's sketch with the keyboard alone, and New project is in view the whole time. `songs-test/examples` opens every demo without marking it as worked on, and makes one mine when a word in it changes.
- [x] Pin and file a song, save a filtered view, edit it and reopen offline. Verify agreement between Library and the switcher. Audition another song during editing and confirm the active draft, history and musical edit date stay intact.
  **Evidence:** `songs-test/order`, in Chrome and WebKit: pin, file, tag, note, a saved view for unfinished dub songs between two tempos, all there again after a reload with everything but Phase's own address blocked. The star in Library is the pin. A preview leaves the projects and the edit dates as they were, byte for byte.
- [x] Create an EP and a live set sharing a song. Reorder a reprise, rename the source, remove one occurrence, trash and restore the song. Verify exact order, cue notes and references.
  **Evidence:** `songs-test/sets`, in Chrome and WebKit, and `songs-model-test` (sets): an EP and a live set with a song in common, a reprise with its own cue, dragged and moved with buttons, renamed, thrown away, brought back in its places.
- [x] Save an alternate ending, change the arrangement, recover the original ending and then recover the newer one. Verify actual playback, visuals and sample availability after a clean-profile backup restore.
  **Evidence:** `songs-test/versions`, in Chrome and WebKit: back to an ending and forward again, a backup brought into a clean profile, the older ending opened there, and the level of its own sound measured while it plays. `songs-model-test` (versions, backup) compares patches, with their pictures and labs, value by value. By hand in Chrome: a song with one picture now and another in an older version was backed up and brought into a clean profile. Both pictures were there while it played, and the older one had the same modules and values as before.
- [x] Exercise bulk actions, last-project deletion, permanent deletion with shared assets, full storage, interrupted migration, tab contention and damaged data. Check failure paths retain recoverable work.
  **Evidence:** `songs-test/trash`, `songs-test/trouble` and `songs-model-test` (room, trash, damaged, refused): several at once, the last song, deletion for good with one shared and one unshared sound, a full disk at each step, a list that cannot be read, a version whose list was never written, a backup that is damaged, cut short, newer, or called off half way, and two windows. If the browser cannot write down that a song is gone for good, its versions and files stay, since the song may still be there next time. By hand: a "Save a copy of everything" file made with Phase as it was at 19cdef5 was opened in this one, and all six songs in it came in unchanged.
- [ ] Test landscape iPad at 1024 × 768 and 1180 × 820, including software keyboard and touch-only reordering. Check desktop keyboard access, themes and reduced motion. Report actual iPad Safari separately from WebKit and emulation.
  **Evidence:** `songs-test/tablet`, in Chrome and WebKit, at both sizes: everything is inside the screen, nothing to press is lower than 34 px, sets are put in order by touch alone, and what is written stays above a keyboard that takes half the height. That keyboard is **simulated** by making the visual viewport smaller. Neither the iOS simulator nor an actual iPad has been used, so this stays open. Keyboard access is in `finding`, reduced motion is on in `tablet`, and the colours were looked at in Midnight and Amber.
- [x] Measure opening and searching the large collection during playback. Avoid eager project evaluation or rendering a live preview per row. Report responsiveness, audio continuity and regressions.
  **Evidence:** Chrome on an M1 Max, 300 songs (1.85 MB), while music plays: the list under the name opens in 30 ms, All projects in 38 ms, a search answers in 26 to 33 ms, pictures in 26 ms, and no task was longer than 50 ms. Before this, every change to a song held the page for 146 ms with that many. Now it does not, since only the song that changed is copied. No song is evaluated and no preview is made for a row. In Chrome the list and All projects were opened and searched four times over while music played, and the browser counted no underruns in the sound.
- [x] Extend existing Library and recovery tests, update GUIDE.md and deliver a dedicated PR with screenshots, a short walkthrough and evidence for each item. Clearly flag incomplete work. All required flows must be implemented and verified before sign-off.
  **Evidence:** See the [guide](../GUIDE.md#projects-which-song-which-ending-which-order), a [walkthrough](song-organisation/walkthrough.gif) and the pictures in [song-organisation](song-organisation). `library-test`, `recovery-test` and `test` were extended for the trash, the new backup, and a list that stands still while the open project is worked on. All 263 tests passed in Chrome on the finished code, and the nine parts of `songs-test` in WebKit.

## What was built, and what was decided

- Songs lie where they always have. What is said about them, sets, the list of versions and the trash lie beside them under a key of their own. If all of that were lost, every song would still be there, also those in the trash.
- A pin is the star of the library, and folders and tags are the ones of the library. Status, notes, colour and dates are private and are not in the library's notes, so no package can have them. In a package of a song the folder is left out, and tags go along only when you say so.
- Each version says itself which song it belongs to, so it is found again if the list of them is not.
- What you have recorded in Takes stays with the song and is not copied to a version.
- A sound or picture that a version plays can be taken out of the library, and its file stays until the version goes.
- A backup has a format of its own and is told apart by what is in it, not by its name. Files saved with the earlier "Save a copy of everything" are packages, and still open as such.
- Opening a song has always stopped the music. In a set that is the same, and it is said there.
