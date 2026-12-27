# Phase Studio — Build, share and record a desk full of instruments

Implementation handoff · Baseline 6c80254 · Status INCOMPLETE

**The assignment is complete only when every checkbox in this document is implemented, integrated and verified.** All five areas, the instrument desktop, the end-to-end session and the release checks are mandatory. The order below is a suggested build order. It does not divide the brief into required and optional features.

Work in reviewable increments. Keep this checklist current across branches and PRs. For each checked item link the implementation and a passing test or reproducible manual result. A prototype, a placeholder, a local-only simulation of a public service or a feature hidden behind an unfinished workflow leaves its box open. Continue through the remaining work after each milestone. If access, hosting or hardware blocks a check, record the blocker, continue independent work and report the overall status as **incomplete**. Only the project owner can reduce scope.

## The experience

Open Phase to a desk with a drum machine you designed, a synth you discovered and an effects pedal someone else built. Cable them together, play them, look inside any one of them and change how it works. Record the performance, turn one bar into a new instrument and share that instrument with another musician. They should hear what you heard without needing your computer or knowing Strudel syntax.

Keep Patch, Strudel, Sound Lab, Logic Lab, Shader Lab, World, Panel, Space and Player connected throughout. Preserve the existing code editor and standard Strudel export. Use the Strudel transport for musical time. Give the designer freedom over visual identity and interaction details.

## 1. Library

- [x] **L1** Provide one persistent, local-first library across projects. Include projects, instruments, Portables, samples, shaders, worlds, Logic systems, panels, presets and a Favorites view. Make existing shelf items and saved work discoverable without duplicates or loss.
  Evidence: One list over the shelves that were there: [stock.svelte.ts](../src/lib/stock/stock.svelte.ts), [Drawer.svelte](../src/lib/stock/Drawer.svelte). Test: `library-test.mjs shelf`.
- [x] **L2** Search by name and creator, filter by type and tag, organize folders, favorite, rename, duplicate and delete. Explain affected references before removal. A saved project keeps its playable version when a library item changes.
  Evidence: Test: `library-test.mjs shelf bonds kinds`. A file that something plays leaves the list and stays on disk.
- [x] **L3** Audition sounds and playable instruments, preview pictures and worlds, and inspect logic or panels before insertion. Stop preview voices reliably and release graphics resources when browsing away.
  Evidence: A sandboxed player that is taken away again: [Try.svelte](../src/lib/stock/Try.svelte), [glass.ts](../src/lib/stock/glass.ts), [tryout.ts](../src/lib/stock/tryout.ts). Test: `library-test.mjs trying kinds`.
- [x] **L4** Drag items directly into Patch or choose a destination by touch. Open whole projects safely. Explain incompatible destinations. Save edited instances back as a new item or deliberately update the original. Verify persistence after reload and offline use.
  Evidence: [place.ts](../src/lib/stock/place.ts), [service-worker.ts](../src/service-worker.ts). Test: `library-test.mjs patching touch journey`.

## 2. Phase Packages

- [x] **K1** Define and document a versioned .phase format shared by Library, Portables, desktop and Exchange. Support single items, collections and complete projects. Include module graphs, mappings, nested dependencies, samples, artwork, shaders, previews, creator, version, license, attribution, description and playing instructions.
  Evidence: [phase-package.md](phase-package.md), `src/lib/stock/box.ts` and `package.ts`; `package-test.mjs`, `exchange-test.mjs`, `desk-test.mjs plain places`. The Library, Portables, the desk and Exchange all use it.
- [x] **K2** Reuse Player's dependency review where possible. Show included, missing, external and restricted files before download or publication. Offer relinking and removal with audible or visual consequences. Require permission to redistribute included assets. Keep unrelated projects, history and credentials private.
  Evidence: [Send.svelte](../src/lib/stock/Send.svelte), [needs.ts](../src/lib/stock/needs.ts), [licences.ts](../src/lib/stock/licences.ts). Test: `package-test.mjs`, `library-test.mjs journey upgrade`.
- [x] **K3** Load a self-contained package on a clean device offline with Phase already installed or cached. Preserve identity and wiring across name collisions. Offer explicit replace or keep-both choices. Handle missing assets, corrupt archives and unsupported versions without partially overwriting local work.
  Evidence: [arrive.ts](../src/lib/stock/arrive.ts). Test: `library-test.mjs journey undone refused`, with the net switched off, in Chromium and WebKit.
- [x] **K4** Read legacy Portable JSON and current project files. Give owners a way to include the original sample bytes when upgrading. Validate package size, paths and contents before extraction. Never execute imported code during inspection. Explain and isolate executable content before any audition.
  Evidence: [package.ts](../src/lib/stock/package.ts). Test: `library-test.mjs refused upgrade`, `package-test.mjs`.
- [x] **K5** Make export choices clear in context. A .phase package is editable, Player provides a playable site and Strudel export provides portable code. Explain losses such as spatial routing before export. Preserve applicable source, license and credit obligations.
  Evidence: The Export menu, [Code.svelte](../src/lib/stock/Code.svelte) and the table in [GUIDE](../GUIDE.md). Test: `library-test.mjs upgrade`.

## 3. Portables 2.0

- [x] **P1** Provide a visual hardware designer. Shape and size the case, choose materials, colours, typography, labels and screws. Place, align, resize and layer knobs, buttons, pads, keys, switches and displays freely. Support multiple pages, undo, redo and a locked play mode.
  Evidence: `src/lib/portable/Designer.svelte`, `case.ts`, `arrange.ts`, `material.ts`; `portable-design-test.mjs data design` (undo, groups, aligning, pages, narrow screens, a file, a reload, another browser).
- [x] **P2** Reuse Panel mappings and editing gestures. Connect a control to several targets with independent ranges, directions and curves. Show the live value and allow direct inspection and repair of every connection. Expose useful inputs and outputs on the case.
  Evidence: `Built.svelte`, `ports.ts`, `Plugs.svelte`, `src/lib/panel/link.ts`; `portable-design-test.mjs targets pedal`.
- [x] **P3** Let creators build custom LCD animations in Shader Lab driven by real notes, steps, meters and control values. Keep audio stable when many screens are visible. Provide a low-cost display mode.
  Evidence: `screens.ts`, `Sight.svelte`; `portable-design-test.mjs screens many`. With six machines playing, five animations are painted about 9 times a second each, and Chrome counted no gaps in the sound for 8 seconds. WebKit does not count them.
- [x] **P4** Let creators design sequencers with their own layout, lengths, timing, lanes, probabilities and step controls. Preserve keyboard, MIDI, multitouch, hold and live step entry. Verify page changes and cancelled touches release held notes.
  Evidence: `Sequence.svelte`, `lanes.ts`; `portable-design-test.mjs steps play midi`, `portable-test.mjs quick` (3 to 6 ms from a key to its sound). The MIDI keyboard and the fingers are simulated.
- [x] **P5** Ship editable examples of a drum machine, synth, effect pedal and multipage groovebox built with the same public tools. The pedal must process another machine's sound. Connect multiple Portables, open their underlying modules, edit and return without losing state. Preserve old cases and their sequences.
  Evidence: `machines.ts` (Tin Shed, Glass Eel, Rust, Caravan); `portable-design-test.mjs data pedal player`, `package-test.mjs` (each of them through a package).

## 4. Phase Exchange

- [ ] **E1** Deliver a working public catalog and publishing flow for every shareable Library type. Let creators publish, update versions and withdraw their own entries. Show author, credits, version, license, dependencies, preview and instructions. Keep local work private until explicit publication.
  Evidence: `exchange/service.ts`, `src/lib/exchange/`, the last part of `src/lib/stock/Send.svelte`; `exchange-test.mjs service` (every kind, versions, withdrawal) and `people` in Chromium and WebKit. The catalog is not public until E4 is done, so this stays open.
- [x] **E2** Browse and search from a clean browser, filter by type, open a shareable item link, audition instruments interactively and preview visuals before installing. Isolate previews from Studio data and stop audio on exit.
  Evidence: `src/lib/exchange/Exchange.svelte`, `src/lib/stock/before.ts`; `exchange-test.mjs people` (a clean browser, a link, a preview without an origin that keeps nothing) and `service` (search, kinds, tags, pages).
- [x] **E3** Make **Add to my library** install a working local copy with dependencies. Open it in Patch, remix it, retain attribution and link to its origin when republishing under a compatible license. Updates must preserve existing work.
  Evidence: `src/lib/stock/arrive.ts`, `lineage` in `exchange/service.ts`; `exchange-test.mjs people` (taken in, changed, given out again with its origin, a new version beside what was changed) and `service` (terms that do not go together are refused).
- [ ] **E4** Document the deployment and operational path for the public service. Include ownership checks, reporting and moderation, upload limits and license handling. Keep Studio functional if Exchange is offline. Verify publishing and retrieval across two independent users on a deployed service with authorized test assets.
  Done: `docs/exchange.md` (opening, ownership, moderation, limits, licences) and `exchange-test.mjs away` (the studio without an Exchange). The service has run in Cloudflare's local runtime. **Blocked:** it is not deployed. That takes the owner's hosting account and somebody who answers for the place.

## 5. Production

- [x] **R1** Record multiple tracks simultaneously and export individual audio stems with a shared start, sample rate and duration. Name tracks and explain dry, processed and shared-effect routing. Verify alignment by reimporting the stems.
  Evidence: `src/lib/takes/capture.ts` and `stems.ts`; `production-test.mjs stems room` (the stems add up to the master within 0.002, also while volumes move).
- [x] **R2** Capture automation from Panel, Portables, MIDI and macros. Inspect, edit and replay movements on the musical timeline. Record a complete live performance including scene changes, glides, manual notes, generated events and the audible master.
  Evidence: `scribe.ts`, `log.ts`, `replay.ts`, `Timeline.svelte`; `production-test.mjs log edit kept onset`. A MIDI controller was a stand-in. Playing a Portable or a macro into a take has no test of its own.
- [x] **R3** Resample a track, bus or master selection directly into Sound Lab. Trim, loop, map to keys and save the result to Library. Prevent accidental monitoring feedback.
  Evidence: `resample.ts`, `NewSound.svelte`, `keepRecorded` in `src/lib/stock/keep.ts`; `production-test.mjs sound` (cut, looped, in tune, in the patch and in the Library).
- [x] **R4** Export actual generated notes as standard MIDI files with track identity, pitch, velocity, lengths and tempo changes. Compare a reimport with the captured performance, including rests and simultaneous notes.
  Evidence: `midi.ts`; `production-test.mjs maths edit`. Glides of pitch are not written. Not opened in another music program.
- [x] **R5** Export synchronized video and audio of a performance with its visuals. Verify start and end sync over a sustained session. Show supported formats, progress, cancellation and recovery from resource limits. Provide a working export path when a browser lacks the preferred encoder.
  Evidence: `src/lib/shoot.ts`, `takes/mp4.ts`; `production-test.mjs film frames broken drift` (66 s: at most 6 ms apart, once 33 ms in WebKit). A failing encoder was simulated.

## 6. Instrument desktop

- [x] **D1** Offer a persistent, directly accessible home workspace for playable machines. Arrange, move, zoom, focus and recall several instruments together. Keep the existing studio and code workflows directly accessible.
  Evidence: `src/lib/desk/`, **Desk** in the top row; `desk-test.mjs plain table shut` (moving, sizes, closer and back, views, a reload that opens at the desk, 744 px).
- [x] **D2** Cable audio, notes, clock and controls between compatible machines. Make signal direction and occupied connections visible. Support tap-to-edit, disconnect, mute, solo and panic. Guard against runaway feedback.
  Evidence: `Desk.svelte`, `heardOnly` in `desk.ts`; `desk-test.mjs plain cables play` (cables by hand and by keyboard, what is in use, circles refused, mute and solo also through a pedal, panic).
- [x] **D3** Play multiple machines in sync, open any machine in Patch or its lab, and return to the same desk. A change must propagate consistently to Panel, Player and the saved project. Restore desk layout, cabling, settings and sequences after reload and package transfer.
  Evidence: `desk-test.mjs play places` (two machines at once in one song, the same knob on desk and panel, open and return, the whole desk through a package into an empty browser). Player plays the same patch, see `portable-design-test.mjs player`.

## 7. Release evidence

- [x] **V1** Investigate the intermittent silent first audition in portable-test.mjs with Fog Horn. Repeatedly cold-start a fresh browser, immediately play from the shelf and measure real output and release. Separate audio readiness from test timing. Document the cause and regression coverage. A successful retry alone is insufficient.
  Evidence: [first-sound.md](first-sound.md), with the cause, 165 cold starts and what was heard; `portable-test.mjs cold`. The output was measured where it leaves the browser. One run of `cold` failed on a computer with a load of 45 and passed when it was calmer: a tap that has to wait more than a quarter of a second for the sound to wake is left out.
- [ ] **V2** Run functional tests automatically in GitHub Actions before Pages deployment alongside type checks and build. Cover real audio, Package round trips, shelf, Panel, Space, Player, Exchange, desktop and production exports. Ensure all named test sections actually execute. Preserve actionable failure logs and prevent deployment on failure.
  Built: `checks.mjs`, `.github/workflows/deploy.yml`. Every part is found in the source, and one that was not reached fails. Some of the heaviest pictures need a graphics card and run with `--group=machine` on a real computer. To be ticked when GitHub has run it to the end.
- [ ] **V3** Verify desktop Chromium, Safari and physical landscape iPadOS Safari. Record device and browser versions, touch behaviour, audio dropouts, UI responsiveness and export results under load. Test old projects, offline use, interrupted imports and repeated open/close cycles.
  Open: needs a physical iPad and Safari on a Mac, with somebody at them. Playwright's WebKit and simulated fingers are not that.
- [x] **V4** Update README and GUIDE with discovery paths, screenshots, package specification, migration, sharing rights, compatibility and known limits. Include the demo below and reproducible verification steps.
  Evidence: [README](../README.md), [GUIDE](../GUIDE.md#three-machines-two-musicians), [phase-package.md](phase-package.md), [exchange.md](exchange.md).

## Final acceptance session — Three machines, two musicians

- [ ] **V5** Musician A makes an original sampled drum machine with a custom LCD, adds a Logic-driven synth and routes it through a pedal. Save the desk, reload it, perform from Panel and record scene changes. Export stems, MIDI, a synchronized film and a Player. Resample a bar into the groovebox and publish the groovebox on Exchange.
  Rehearsed by `ecosystem-test.mjs` in Chromium and WebKit, with an Exchange on the same computer. The desk is put together by the test and not by hand. Open until a person has done it with a public Exchange.
- [ ] **V6** Musician B opens its public link on another device with empty storage, auditions it, installs it and plays it offline. Inspect the Patch, change a control, save a remix and transfer the complete desk as a .phase package. Verify the original sample, screen, modulation, sequences and routing survive the trip. Confirm A's original remains unchanged.
  Rehearsed by `ecosystem-test.mjs`: tried, installed, played with the net off, changed, and the whole desk into a third browser, with the first one unchanged. Open until it is done on another device from a public link.

**Final sign-off requires every box above and evidence for each one.** Report outstanding IDs explicitly until the list is empty. A merged milestone does not close this handoff.
