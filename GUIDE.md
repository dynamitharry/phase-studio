# Phase Studio · Studio guide

A browser music workstation built with SvelteKit, Svelte 5, TypeScript, Tailwind, CodeMirror 6, Canvas 2D and Strudel. Copyright © 2026 Phase contributors. Distributed under AGPL-3.0-or-later without warranty.

## Run and publish

Use Node 22.12+ or 24, npm and a modern browser. Run `npm ci`, then `npm run dev`. For production run `npm run check` and `npm run build`. Serve the resulting `build/` directory from the root of a dedicated HTTPS origin. Use `npm run preview` to test the build on port 3000. Cloudflare Workers Builds publishes main to [Phase Studio](https://studio.openphase.app/). See [deployment and rollback](docs/address.md). Only run trusted code.

The editor runs JavaScript using Strudel's evaluator. Only use trusted code and imports. Saved projects evaluate on opening, including after reload. A malicious program can read origin data or block the tab. Do not share an origin with sensitive services. A CSP must accommodate Strudel's dynamic evaluation and audio worklets. HTTPS or localhost is required for worklets and secure-context APIs.

## Compose

Press the name of the project, or Ctrl / ⌘ + K, and choose one. Then press Play. A cycle is four beats. Use named labels such as `Bass: note("c2 g2").s("sine")`, one or more `$:` statements, or a single expression. Each label gets a lane. An unlabeled stack shares Main. Press Update or Ctrl/Command + Enter to apply edits. Ctrl/Command + Space toggles pause and Ctrl/Command + Shift + Space stops. System shortcuts can take precedence. Drag the divider to resize. Expand a track for more vertical space and event labels. Use M and S for mute and solo. Each track is a block of its colour: it lights up and its name widens when a note sounds, and goes dark when it is muted. The four lights beside Cycle count the beats. The movement stays still if the system asks for reduced motion.

The bundled examples use Strudel synth sounds with no external sample downloads. Phase maps bd, hh, sd, oh, cp, cb, shaker and piano to VCSL. Other legacy bank names may need replacement. This changes the sound of previous projects using these short names. Load additional banks with Strudel's samples() function. Availability, CORS and licenses for external sounds depend on the source. Code exports contain standard Strudel source and tempo. Mixer, view settings and local sound presets do not travel with JS. Use JSON for the complete project. IndexedDB is local to this browser and origin. Export backups before clearing storage. Concurrent tabs can overwrite each other.

## Implementation notes

* engine.ts initializes @strudel/web 1.4.0 with a fresh AudioContext. Its bundle already includes @strudel/core 1.3.0, transpiler, mini, tonal and SuperDough. Importing the core API from that bundle keeps a single Pattern prototype and scheduler. evalScope installs globals. No custom notation parser, synthesis or music scheduler is used.
* evaluate.ts calls the official REPL with autostart disabled and restores the previous pattern and tempo on evaluation failure. JavaScript side effects cannot be rolled back. The BPM control sets cycles per second to BPM / 240. Explicit tempo calls in the composition take priority on evaluation.
* tracks.ts wraps the REPL's freshly installed Pattern.p registration in beforeEval and carries the lane identifier in Hap context. editPattern assigns a dedicated SuperDough orbit per lane. This overrides manual orbit routing. Separate orbits can change the behavior of shared effects. Nonstandard outputs, custom scheduling, explicit code-level solo labels and context-replacing transforms may bypass or obscure tracks.
* playback.svelte.ts uses Cyclist's most recent scheduled interval, latency and the audio clock. Pause suspends the context, preserving queued events. Stop resets the graph. Changes already in the scheduler lookahead may still sound briefly after Update. Background tabs can be throttled.
* events.ts queries visible arcs of the evaluated pattern. timeline.ts draws cycle windows that advance indefinitely, with pitch scaled per lane. Duration represents the event span, not the release tail. editor.ts uses source locations supplied by Strudel. Deterministic cycle-based randomness is supported. Side effects, external inputs and non-repeatable JS randomness can cause preview queries to differ from scheduled sound. Highlighting is suspended on unpublished edits.
* audio.ts taps real post-gain orbit and output nodes. Waveforms are live oscilloscope views, not audio recordings. Spectrum and sample peak use the Web Audio analyzer's mono downmix. A WebKit compatibility guard handles fixed destinations reporting zero configurable channels. REPL hooks, Cyclist fields and SuperDough graph access are version-sensitive. Test before upgrading.
* projects.ts stores project data through idb-keyval. +page.svelte owns reactive UI state. Browser storage failures are displayed.

## Contributing

Run `npm run check`, `npm run build` and `node checks.mjs` before submitting a change. The same is run on every pull request. For playback issues include your browser, device and the smallest trusted Strudel pattern that reproduces the problem. Keep contributions compatible with AGPL-3.0-or-later.

## Validation

With a local server running, use `URL=http://localhost:3000 npm test` and `URL=http://localhost:3000 node test.mjs --webkit`. Install browser binaries and OS libraries first with Playwright. The script prefers system Chromium if present. WEBKIT_PATH optionally selects a WebKit launcher. Tests use temporary browser contexts and exercise signal levels, playhead phase, mute/solo, volume, pause, live updates, invalid syntax, reload, alternating reversed notes, per-track waveforms, project switching, duplication and deletion. An intentional syntax error is logged. Linux WebKit at 1024 × 768 is a compatibility check. Physical Safari and iPadOS still require device verification, particularly audio interruptions, touch editing and file downloads.

### Every test, with one command

`npm run build`, then `node checks.mjs`. It serves the build by itself, runs every test there is in Chromium, a few at a time, and stops what it started. `node checks.mjs portable-test/play` runs one part, `--list` shows all of them, `--group=webkit` runs them in Safari's engine, and `--software` runs them as GitHub does, without a graphics card or a sound card. The browsers are those of the installed Playwright (`npx playwright install chromium webkit`), or the ones that CHROMIUM_PATH and WEBKIT_PATH point at.

A new test needs no list. Any `*-test.mjs` in the top folder is found, and so are its named parts, when they are written in one of the ways shown at the top of `checks.mjs`. Afterwards Node tells which lines were reached. A part that was skipped, or that stopped half way without a word, counts as a failure. A test that fails is run once more by itself. If it passes then it is called unsteady, and what went wrong the first time is told and kept. For everything that failed there is a folder in `checks-out/`, with what the test said, what its pages said, and pictures of them.

GitHub Actions runs checks for pull requests and pushes to main. Cloudflare deploys independently. The top of `.github/workflows/deploy.yml` says what is not covered: real sound cards and graphics cards, the heaviest pictures, Safari, which is run but does not stop a release, and tablets in the hand. [The first sound](docs/first-sound.md) tells how a key that was sometimes silent was found, and what watches over it.

## License and corresponding source

Phase follows [Strudel's integration guide](https://strudel.cc/technical-manual/project-start/#respect-the-license) and treats the combined application as AGPL-3.0-or-later. See [LICENSE](LICENSE), including sections 5, 6 and 13. Browser delivery conveys program code. Network users of modified versions must also be offered corresponding source. Keep copyright, attribution, license and warranty notices intact and offer source for the deployed version at no charge. Include dated change notices for modifications. Review distribution obligations for any extra assets or dependencies.

2026-12-21 — Initial Phase integration, including the registration wrapper, audio routing, stereo compatibility guard and original interface. Strudel and SuperDough are © their respective contributors, including Felix Roos and Alex McLean. Upstream npm packages are used unmodified. See [Strudel source](https://codeberg.org/uzu/strudel), [package guide](https://strudel.cc/technical-manual/packages/) and the pinned dependency tree in package-lock.json.

source.mjs generates the footer's LICENSE.txt and source.zip on build. The archive includes Phase source, scripts, lockfile, upstream Strudel and SuperDough source from installed packages, and available dependency license files. Rebuild and deploy both files with every change. If adding other source or assets, update the archive manifest. Third-party components retain their own licenses. User projects stay in browser storage and are never included in the build archive.

2026-12-21 — Added the waterfall FFT view, searchable upstream docs, sound browser and preview. Run `node reference.mjs` to refresh API entries after dependency changes. Examples are extracted from installed Strudel package comments, so some require extra assets or extensions. The waterfall retains 36 past analyzer frames. Expand from the top right of Master output or switch to Waveform.

2026-12-22 — Switched the default sample library to [Versilian Community Sample Library by Versilian Studios](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/README.md). The publisher releases these recordings under [CC0 1.0](VCSL-LICENSE.txt), allowing reuse including commercial music. Phase's AGPL covers the software. Check rights separately for imported sounds, older recordings and custom code. We removed the previous Dirt and Tidal Drum Machines indexes because we could not establish uniform permissions across those collections. Reference examples calling `samples()` are omitted.

To rebuild the index, run `gh api 'repos/sgossner/VCSL/git/trees/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e?recursive=1' > tree.json` then `node catalog.mjs tree.json`. Review upstream terms before changing revisions. Audio remains on the upstream hosts. Selecting preview or playing samples sends requests to cdn.jsdelivr.net. Review the respective sample licenses before reusing recordings. Preview uses the master bus, respects master volume and requires the transport to be playing or stopped. The plus button appends an anonymous track and keeps your code pending until Update.

## Performance update · 2026-12-21

Open Night Signals, press Play and select Live. Its four scene pads demonstrate switching arrangements. Existing libraries receive this example once. Your existing projects are preserved.

* CodeMirror suggests Strudel functions with documentation and examples, plus current sounds inside s() and sound() strings. Ctrl+/ or Command+/ opens suggestions. Ctrl+Space still controls the transport.
* Use Live for the knobs found by the official Strudel transpiler. For example, append .lpf(slider(800, 100, 5000, 10)) to a pattern. Live → + Slider lets you choose where to append a control and applies the edit. Drag vertically, hold Shift for fine changes or tap the numeric readout to reset. Values are stored separately from source by slider position and default, so editing earlier text may reset a dial. A slider is a Strudel signal, intended for pattern-valued parameters.
* FX sets per-track overrides for cutoff, room, delay and distortion on new Strudel events. **as written** under a knob means that the code or the patch decides. Tap a value to go back to that. Earlier notes and effect tails may continue. Project JSON preserves overrides, MIDI assignments, knobs and scenes. JS export includes code and tempo only.
* Scenes → Snapshot stores code, BPM, master gain, mixer, bindings and live settings. It keeps what is heard when you press the button, however long the name takes, and the music plays on while you type. A name that is taken says so on the button, which then replaces that scene. A stopped launch restores the snapshot immediately. A running or paused launch stages a Strudel stack filtered at the next integer cycle beyond scheduler lookahead. Both patterns keep absolute phase. The transport retains its live tempo and master gain during playback. Stop cancels a queued launch. Make a snapshot before switching if you want to keep current settings. Only use trusted code. Side effects in scene code run when queued.
* Press REC in the transport to record what you hear, and press it again to finish. WAV ↓ beside it is the file, stereo 16-bit PCM at the rate of the device. A take is up to 10 minutes. Everything else that a take gives is under [Takes](#takes-play-it-once-keep-all-of-it). Pausing suspends the audio clock, and the take waits too.
* MIDI → Connect MIDI requests Web MIDI input access. Play velocity-sensitive one-shot notes, or select a target, choose Connect a knob and turn a hardware controller. Bindings use channel and CC number across connected inputs. This version does not send MIDI, implement MIDI clock or sustain notes until note-off. Use a supported desktop Chromium browser. Web MIDI may be unavailable in Safari, iPadOS or embedded contexts.
* Run npm run test:live to exercise the Strudel evaluator, scene boundaries, control values, simulated CC messages, completion sources, worklet sample processing and WAV encoding. This Node test uses an audio context stub. It does not validate device I/O, browser permissions or the rendered interface.

## Stack Lab and themes · 2026-12-22

Open Stack Lab and press Play. In Knobs, select + Slider → Layers → Cutoff → Add slider. In this example the final expression is Layers, so both voices share one cutoff control. The kick has its own lane. Return to Live and drag the cutoff vertically. In Scenes, compare Dry, Both and Bass only. The last scene puts the filter inside the first argument of stack. Use separate labels for separate mixer lanes.

Use the palette button in the header to choose Midnight, Lagoon, Ember, Glacier, Graphite or Terminal. This browser remembers the choice across projects. Track colors stay consistent.

## Arrange Lab · 2026-12-22

Open Arrange Lab and press Play. Journey repeats three stacks lasting 2, 4 and 2 cycles. Choose Live → + Slider, then pick Journey for every section, Part 2 for the middle four cycles, or Part 2 › Voice 2 for just its bass. Select Pan and Add slider. Move the knob while the middle part plays. Outside that part you can set the position for its next entrance.

The picker finds direct JavaScript calls, including inline stack voices and literal arrange pairs. Definitions of named stacks can affect every use. Computed sections and custom helpers may require manual edits. A new parameter can override an earlier value for the same control. Resonance requires an active low-pass filter. The mixer follows top-level labels, so Journey shares one lane.

## Arrange view · 2026-12-22

Open Arrange Lab. A strip above the timeline shows the entire form. Select a section before Play to start there, or during playback to queue a jump at the next cycle beyond audio lookahead. Loop repeats the active section from its beginning. Choose another section to move the loop. Release Loop to continue, or Stop to reset. While paused, queued changes take effect after resuming. These transport actions affect the whole composition and leave the code unchanged.

Use a top-level `arrange([2, intro], [4, verse], [2, outro])` with positive integer cycle counts. The strip takes names from identifiers or a standalone // comment immediately above a pair. It falls back to Part 1, Part 2 and so on. The overview spans the form independently of timeline zoom. Computed durations, nested arrangements, time transformations around arrange and conflicting section lengths across tracks are outside the supported view. Strudel still plays the code.

## Terminal · 2026-12-22

Select Terminal from the palette to use a monospace interface with sharp corners and lime accents. The waterfall in all themes now draws finer lines across the full width of the monitor. The newest frame uses the logarithmic frequency scale shown below it. Older frames recede in perspective while retaining both ends of the spectrum.

## Live visuals · 2026-12-22

Open Stereo Lab, play and select XY Scope under Master output. Horizontal motion is the difference of the two channels and vertical motion is their sum. Both axes share an automatic display gain. Center both pan controls in Live to collapse the figure to a vertical line. The scale changes only the display.

Spectrogram scrolls from right to left with bass at the bottom. Radial uses bass energy for its radius. Terrain connects consecutive spectra in a perspective mesh. ASCII maps frequency levels to columns of characters. These four displays and Waterfall use the master FFT. Waveform shows the mono downmix.

Choose a Terminal palette and optionally enable CRT mode for scanlines, glow and short trails. Palette, CRT and visual mode persist locally. Fullscreen visuals hides controls after inactivity. Move the pointer or tap to reveal them. Code moves the studio editor into the projection and keeps its controls visible. Edit directly and press Update or Ctrl/Command + Enter. The same document and undo history return to the studio on exit. Exit with Escape or the shrink button. When native fullscreen is unavailable the visual fills the browser viewport.

## Ink · 2026-12-22

Choose Ink in Master output. Bass expands the shape, mids bend its contours and treble adds fine ripples. Each layer samples a recent master spectrum. The flow follows the audio clock and pauses with the transport. Ink uses the current theme and works with fullscreen and Code.

## Blob and Particles · 2026-12-22

ASCII is the starting visual for a fresh browser. Existing choices stay in place. Choose Blob for a liquid surface driven by smoothed bass, midrange and treble energy. Particles emits bursts when energy rises across the spectrum. Sustained sounds leave a lighter stream. Both use the audio clock and pause with playback.

## Cinema · 2026-12-22

Thirty-four displays are rendered as light through a shared WebGL 2 lens: Night Drive, Neon District, Silk, Arc, Atomic, Galaxy, Singularity, Aurora, Blob, Ink, Particles, Prism, Loom, Radial, Terrain, Sonar and everything under Organic. `src/lib/scenes.ts` holds one short GLSL scene per display. `src/lib/cinema.ts` follows the music and adds light trails, depth of field, bloom, a film curve and fine grain.

Each frequency band is measured against its own recent floor and ceiling, so quiet and loud mixes both use the full range. Bass onsets swell softly instead of flashing. Long passages steer slow changes such as how far Bloom opens. Motion follows the audio clock, freezes on pause and settles to rest in silence.

The **Visual palette** selector beside Visualization lets you choose Neon, Dusk, Ice, Jade, Lava or Mono independently of the editor. Your choice persists locally across projects. Theme restores the original colors. The round swatch beside it opens **your own colours**: choose up to six, paste them as `#rrggbb`, let chance suggest some, and pick a background, light or dark. Changing a palette that came with Phase makes a copy, which you can name. Your palettes stay in this browser. The painted scenes use the first three colors, and your own pictures blend through all of them. The background works in every scene painted with light. Fluid and the simple displays keep theirs. Cinema uses the full palette, while simpler displays use its main accent. Terminal palettes keep the companion hues close to the accent. Scenes run at up to 60 frames per second outside the timeline's own pace and lower their internal resolution if the computer cannot keep up. Shaders compile in the background where the browser supports it. Without WebGL 2 and float render targets Phase uses the original Canvas drawings described below.

## Touch editing in projection mode

On touch devices the projection fills the browser viewport so opening the keyboard can leave the editor mounted. Browser tabs and toolbars may remain visible. The projection follows the visible viewport when the keyboard opens. Use the shrink button to return to the studio.

## Fluid · 2026-12-22

Choose Fluid under Master output and play a project. Three streams follow the bass, midrange and treble energy of the master output. Sudden increases inject extra force. Drag across the image to stir with a finger or mouse. In fullscreen with Code enabled, drag outside the editor. Without WebGL and renderable half-float textures Phase shows Ink and a notice.

Phase adapts the fluid solver and shaders from [Pavel Dobryakov’s WebGL Fluid Simulation](https://github.com/PavelDoGreat/WebGL-Fluid-Simulation/tree/a2d292931f19d9b3b9f564e23e6c32729d2121c3). The [MIT notice](src/lib/fluid-license.txt) accompanies the solver, source archive and deployed build. Phase replaces the original demo UI and animation loop with audio-driven inputs, touch controls and a bounded rendering resolution.

## Fluid beat response · 2026-12-22

Beat is enabled by default for Fluid. A rise in master energy around 28–155 Hz triggers two fresh streams of dye at a new position while framing and exposure stay fixed. The detector follows audio rather than the BPM grid, so bass notes can also trigger it. Switch Beat off for the original continuous motion. The choice is saved locally and does not change the audio.

## Aurora and live editing

Select Aurora in Master output. Three bands of light trace the current master spectrum and its recent history. Bass is on the left and treble on the right.

While typing, Phase limits timeline and visualizer redraws to roughly ten per second. Playback keeps its own Strudel clock. Phase skips hidden lanes in fullscreen. Fluid uses a worker on browsers with compatible offscreen WebGL and only requests one frame at a time. Other browsers try local WebGL. Both paths share GPU resources with the editor.

## Light displays

Choose a display in Master output. Only the selected display draws. Vector and XY Scope skip frequency analysis.

- **Vector** plots left against right with a 3 ms delay on the right and a short phosphor trail. Use XY Scope for stereo width instead.
- **Prism** reflects the spectrum into twelve facets, with previous frames nested inside.
- **Loom** weaves recent spectra into crossing threads. Louder frequencies spread farther from the center.
- **Peak** groups frequencies into segmented columns with falling peak markers.

Prism, Loom and Peak share the existing spectrum history. Switching displays leaves playback untouched.

**Mycelium** sprouts clusters of threads while sound is present. Frequency energy drives growth speed and branching probability. A fixed pool of 64 branches fades and recycles old paths. Aurora smooths adjacent frequency bands and eases between measurements over approximately 160 ms.

**Pocket** is an original LCD drummer. Bass and treble move the sticks independently. The sixteen cells show frequency bands in reading order. ENERGY is the average normalized spectrum magnitude, not calibrated loudness.

**Cat Mix**, **Dive** and **Orbit** are original LCD scenes. Bass moves the cat’s head, makes a walking submarine bob and launches bread from a flying toaster. Midrange drives mixer lights, sonar and toaster height. Treble animates the right paw, bubbles and stars. All three use the existing master spectrum and audio clock.

**Coral** grows branching fans from the bottom of the display. **Medusa** traces three drifting jellyfish whose filaments respond to separate frequency bands. The OUT meter has a dedicated column in normal and expanded views. Fullscreen keeps the entire canvas available.

**Galaxy** drifts above and through a spiral of 320,000 points. Low notes leave the core as rings of light that roll out along the arms, and supernovae open at intervals. **Singularity** bends each ray of light around a black hole, so the far side of its disc appears above and below the shadow. Bass travels outward through the gas, and the side turning towards you shines brighter. The camera path in both takes a few minutes. Without WebGL 2 they fall back to simple line drawings.

The visualization selector groups displays under Worlds, Cosmos, Organic, Motion, LCD, Geometry and Analysis. Organic includes Fern (unfurling fronds), Bloom (spiral petals) and Spores (floating seeds). Their growth follows master spectrum energy and pauses with the audio clock.

**Hyphae** connects neighboring nodes with growing threads. **Nautilus** draws curved chambers along a rotating logarithmic spiral. **Flock** moves 1,536 points in twisting streams that split and rejoin. Bass affects separation while upper bands brighten the swarm. All three use the shared Organic band levels and audio-driven motion.

**Oddities** uses the existing master spectrum. Receipt prints normalized lows, mids and highs (00–99) beside a spectrum barcode, newest line first. Watchers assigns seven frequency bands to seven eyelids. Sonar maps bass near the center and treble at the rim, with a rotating trail of recent spectra.

**Rhizome** pans gently without rotating or zooming as it follows the tip of a branching root. The tip grows continuously along smooth curves in `src/lib/growth.ts`, so motion stays even at any frame rate. Bass and onsets quicken growth and thicken new wood, and onsets trigger forks. New shoots glow, then cool and swell as they age. Fine hairs and grains of soil stay fixed to the root. Only the most recent 3,072 segments are kept. Without WebGL 2, Rhizome uses the earlier line drawing with a cached grain texture.

**Silk** under Motion is a dancer nobody can see. Only the cloth shows: a veiled gown and two long sleeves of red silk, lit by one lamp on a polished floor. The silk lies in a heap until the music starts, and sinks back when the song falls quiet. The dancer takes a new pose every half cycle and a step on every beat, and turns once around every fourth cycle. The first track drops the weight and sends a wave out through the skirt. The melodies lift the arms, higher for higher notes, the busiest track ripples and glitters in the cloth, and long notes fill it with air. Near the end of every sixteenth cycle the body lets go and the empty gown hangs in the wind. The same song always gets the same dance. `src/lib/dancer.ts` holds the poses, `src/lib/cloth.ts` moves the cloth on the graphics card and `src/lib/silk.ts` lights it. Without WebGL 2 it becomes a line drawing.

**Wyrm** under Organic is a jade dragon flying through a thunderstorm by moonlight, chasing a burning pearl. Its body is the song's memory: a note lights up behind the head when it sounds and travels towards the tail for a cycle and a half, with one row of scales for each track. With more than four tracks the rows are shared. The first track sends a swelling through the body and lights the clouds from inside. The busiest track feeds the pearl, long notes make the mane glow, and one turn of the coil takes two cycles. Near the end of every eighth cycle the scales rise, the dragon roars and lightning strikes. `src/lib/wyrm.ts` flies the dragon, `src/lib/sculpt.ts` shapes its head and claws, `src/lib/scales.ts` places every scale and hair on the graphics card and `src/lib/storm.ts` makes the weather and the light. Without WebGL 2 it becomes a line drawing.

**Regina** under Organic is a queen ant built as a machine. She crosses a circuit board while her workers carry sparks along the copper lanes, and the view travels between extreme close-ups and the whole scene. Three of her six feet land on every beat. The first track makes her nod, the busiest one twitches her feelers, bass lights the core behind her armour and every note lifts the plates around one spot and sends a pulse along the copper. Long notes open the armour. Near the end of every eighth cycle it opens in a wave from head to tail and her wings slide out. `src/lib/regina.ts` holds her walk, `src/lib/forge.ts` builds every part on the graphics card and `src/lib/board.ts` holds the metal, the board and the lens. She shares her film with Silk in `src/lib/film.ts`. Without WebGL 2 she becomes a line drawing.

**Monolith** under Worlds turns the song's own words into architecture. Track names stand as black slabs along an avenue towards a red sun, and rename themselves when the tracks do. Their letters are keys: a note pushes one forward and fills it with light, by pitch, while the first track strikes its whole word. The floor is the code, lit at the very characters that sound. The sun shows the first note of the longest held track, and quick notes appear as letters of sparks. Words are drawn with a heavy system typeface, so their shapes differ a little between computers. `src/lib/type.ts` turns them into distance fields, one piece a frame while music plays. Without WebGL 2 it becomes a line drawing.

**Cathedral** under Worlds is a flooded Gothic nave that drifts by at the pace of the music. Tracks take turns owning the stained glass windows: a note lights the panes at its pitch, and the sun carries the colours through the room, over the stone and into the water. The rose window is a memory, with sound born in the middle and travelling outwards. Organ pipes beside it show the spectrum, the first track makes rings on the water and bass runs along the ribs of the vault. Notes leave the water as birds. Now and then the vault dissolves and Leviathan swims past among the stars. Without WebGL 2 it becomes a line drawing.

**Hart** under Organic is a white stag that carries a wood in its crown, walking through still water in front of the moon. It takes one stride a cycle, so each hoof meets the water on a quarter, sends out rings and leaves a small garden behind. Every track owns branches of the antlers: a note opens blossom there, low notes and high notes on different branches, and the petals let go in the wind. Bass rises through the antlers as light. Long notes lift the head, the first track makes it nod, and the other tracks flick the ears. Without WebGL 2 it becomes a line drawing.

**Leviathan** under Organic is the skeleton of a whale in mended porcelain, swimming through deep water. Notes play its ribs from low to high like a keyboard. The first track is the glowing heart, long notes lift the flippers, the deepest remaining track beats the tail, and other tracks send light down the spine. The tail completes one stroke every two cycles. Points of light trace the body the whale once had. It shares casting and labels with Specimen through `src/lib/rig.ts`. Without WebGL 2 it becomes a line drawing.

**Specimen** under Organic is an animal played by your tracks. Phase already knows the coming notes, so each leg lifts early and meets the water exactly on its note, sending out a ring. The track with the longest notes opens the wing cases and lights the body. A busy track works the jaws, and the remaining tracks share the six legs. Thin lines name each track, its latest note and the part it moves. Muted tracks let go of their part. The pose is solved in `src/lib/specimen.ts` from the notes in `src/lib/score.ts`. Without WebGL 2 it becomes a line drawing.

**Ecdysis** under Organic is a translucent creature shedding its skin. A delayed bass signal travels through its ribs and nerve cord. Treble disperses the peeling mantle into motes. A lighter line version runs without WebGL 2.

**Arc** in Motion suspends two coils in darkness. Bass onsets bridge the gap, midrange lengthens streamers and treble feeds finer forks. The Canvas fallback draws a simpler bass-driven discharge.

**Atomic** in Motion is an artistic interpretation of an atom. The nucleus responds to bass, the surrounding cloud changes shape with sustained energy, and high frequencies illuminate three electron trails.

## Drift

**Drift** beside Visualization changes display by itself while music plays. Tick the displays it may use and choose 30 seconds, 1, 2 or 5 minutes. The next scene is prepared in advance and fades in on the first beat of a cycle. Each choice is shown once before any returns. Picking a display by hand restarts the wait. Your selection is saved in the browser. `src/lib/drift.ts` holds the starting selection.

## Worlds

**Night Drive** follows a low sports car across a wet suspension bridge towards the moon. Road, car and lamps mirror each other because the whole scene is ray traced in metres. Bass runs outward along the cables and lights the tail lamps, and the skyline fills like a slow spectrum. Try Dusk. **Neon District** follows a flying car between rainy towers. Bass climbs the corners of the buildings, and some signs show the live spectrum. Try Neon. Both live in `src/lib/worlds.ts`. Browsers without Cinema support get a simplified moving road.

## Patch

**Code**, **Patch** and **Live** in the header are three views of one project with one transport. A patch opens as a project of its own, so code you have written is never replaced.

Cables carry five kinds of signal: rhythm (amber), notes (blue), movement (green), sound (the theme colour) and pictures (pink). Music runs from left to right and ends in the mixer. Movement enters from below, under the value it moves. While you drag a cable, only ports that can take it respond. Drop it on empty space, or just press a socket, to choose among what fits. The lights on modules and cables are the notes Strudel is about to play, read from the same patterns.

**Every way in has a name.** Modules with more than one, and all picture modules, show the names beside the sockets. Where there is only one, the name appears when you point at it. On a touch screen, tap a module to see the names from far away. Hold the pointer still to read what a socket takes and what is connected to it. A bolt marks a socket that is struck. While you drag a cable, a note beside it says where it would land, or why it cannot. Each kind of signal has a shape of its own as well as a colour: a square for rhythm, a diamond for notes, a ring for movement, a double ring for sound and a flat box for pictures.

**Connect without dragging.** Press a socket. First comes what is in the patch already, then new modules that fit. If a cable has to go, it says which one before anything is done. If a module could take the cable in several places, you are asked which. Search by the name you know: *cutoff*, *LPF* and *frequency* all find Filter. What does not fit is listed too, with the reason and what to put between. Esc leaves everything as it was.

**Put something in a cable.** Press the cable and then **Insert**, or drop a module that is not connected on it. What the cable was set to stays, and if something cannot stay it is said first. One Undo takes it all back.

Each module is played on its own picture: turn the ring, draw the melody, pull the filter curve. Drag a value under the picture for exact settings. The key in the toolbar applies to the whole patch, and a **Scale** module overrides it for one chain.

* **Arp** turns a chord into a path. Open **Prism Steps** or connect **Chords → Arp → Synth**. Set **octaves** to 1–4, then choose Up, Down, Bounce, Outside or Shuffle. Shuffle again for another repeatable pattern. Drag across the dots to draw your own path, tap a lit dot for a rest, and drag the **VEL** bars for accents. **Custom** recalls the last drawing. For 17–32 steps the last button switches pages. **Gate** controls note length and **Swing** delays alternate hits. A single input note gives one row per octave. Labels follow the first connected instrument, and arbitrary Code inputs can have more voices than the grid can infer.
* **Ready to play**, at the top of **Add**, holds small parts such as a beat, a bass or a pad. They land under the rest of the patch, in its key, and are already connected to the mixer.
* **Surprise me** makes a small song of its own, with chords, bass, a tune, drums and sections that go together. In an open patch, the crossed arrows beside Mutate do the same at the tempo you have. It replaces the whole patch, also what is locked, and Undo brings it back.
* **Mutate** changes the selected modules, or all of them, by the amount beside it. Locked modules stay as they are. **A** to **D** hold four versions to compare.
* The **Mixer** has level, mute and solo for each channel, and sections that decide which channels play where. Click a section to go there on the next bar.
* A **Macro** also appears as a knob in Live and can be mapped to MIDI.
* **Code** is a module for your own Strudel. Code that does not run is refused, and the music goes on.
* **Drum** is one drum that any rhythm can play. Tap it to change which. Under **Edit** it can play a recording or a sound of your own instead.
* **Acoustic** has twelve chosen instruments on its picture and 29 more under **Edit**, such as grand piano, sax, ocarina, kalimba and bowed vibraphone.
* **One voice** takes the lowest, highest or middle notes out of each chord, or everything but one of them. **Bass on its own** and **Top on its own**, under **Edit** in Chords, set it up: that note gets a synth and a channel of its own, and everything else plays the rest of the chord.
* **Master** changes the whole mix at once and needs no cables to the sound: **tone** closes the treble to the left and removes the bass to the right, **chop** cuts everything in time, and **level** fades it. Move them with a Wave, a Macro or through the sections. It uses the same filter as `djf` and the same chop as `tremolosync`, so it takes the place of a **Tremolo** in a channel while it chops. A patch has one Master.
* **Drums** has a sound for each row under **Edit**. The list starts with drums that suit the row, then your own sounds. **Show every sound** opens the rest. Pitch tunes recorded and synthetic drums alike.
* **Own channel**, under **Edit** in Drums, takes one drum out of the kit through the module **One drum**. Put effects after it and they reach only that drum. **Play on a synth** uses **Trigger** instead: the steps stay in Drums, but a synth plays them, as hard as you drew them. **Whole kit on synths** does it for every drum with steps. Bypass or delete the module to put the drum back in the kit. **Strike the picture** lets that drum alone hit the picture, and it still plays in the kit.
* **Synth kit**, among **Ready to play** in Add, is a kit made only of synths. The wave **noise** in Synth is for snares and hats.
* **Steps** has a lane along the bottom. Drag there for how hard a step lands, and tap to hold the note before it.
* **Pump** presses a channel down each time something else strikes, usually the kick. It presses the whole channel, wherever in the chain it stands. The fader in the mixer is not affected.
* **Chorus**, **Phaser**, **Tremolo** and **Bend** colour and move a voice. Bend slides into each note from a fixed distance. It does not glide from one note to the next, since Strudel has no such glide.
* **Sample** plays a sound of your own. Choose a file in the module or drop it on the canvas, up to 25 MB. The files stay in this browser and are not part of an exported project or of the code. Where a file is missing, the module says so.
* **Picture** steers the visuals. A cable into **strikes** makes it flash on every hit, and colour, closeness, speed, force and light can be moved like any other value. A patch has one Picture. It chooses among the painted scenes, or shows [a picture of your own](#your-own-pictures). It is not part of the code.
* Selected modules can be saved as a building block and used in other patches.
* Select two or more modules and press **Instrument** (or G) to play them as one. Choose under **Knobs** which values stay on the outside. **Open**, or a double-click on the title, shows the modules again. The code is the same either way. Save an instrument as a building block to use it in every patch.

### What does this do, and why does it move?

![A walk through the Inspector: why the filter moves, and how the snare alone makes a shape grow](docs/patch-inspector.gif)

Press **Inspect** in the toolbar, or **I**, and then press anything: a module, a value, a socket or a cable. Looking changes nothing. With the Inspector open, a tap on a value asks about it, and dragging still turns it. **←** goes back to what you looked at before, and the pin keeps one thing there while you work on something else. What you look at is traced on the canvas, all the way from where it begins to where it is heard.

* **A module** says what it does, what comes in, where it leads and what can be set, and opens its own editor.
* **A value** shows what is applied right now and a few seconds of history, and below it everything that could decide, in the order the engine goes by: a cable, a hand on a knob, a line in Arrange, Director, the sections, and last what you set. The one that decides is marked. A cable that is in charge makes the others wait, and nothing of them is lost. Write an exact number, go one small step at a time, or reset it. Each section can be set there too.
* **A cable** shows what passes. From drums there is a row for each drum, bright for those that get through. **Pause** stops a cable without losing its settings, so you can hear the difference and let it through again. A movement can be given a range with **begins at** and **goes to**, and be turned round. A sound that pushes a value has how far, how fast it comes and how fast it falls back.
* **A socket** says what it takes, what is connected and where it leads.

If nothing comes through, the Inspector says why: the source is bypassed, muted, resting in this section or not connected to the mixer. Movements and hits are read from the pattern that plays. Loudness is measured in the sound.

**To make only the snare move a shape:** press the output of **Drums**, choose **Shape** and then **size**. In the Inspector, choose **snare** and take away **kick**.

### When a patch gets large

![A group in First Light, with its name, note and colour in the Inspector](docs/patch-groups.png)

* **Group** puts a frame with a name, a colour and a note round what is selected. Drag the frame to move all of it, or fold it to a small card that keeps its sockets. **Ungroup** takes the frame away and leaves the rest. A group is only there to see by. It is not an **Instrument**, and it changes nothing in the sound or the code.
* **Tidy** first shows where everything would go. Choose the whole patch or only what is selected, and press **Tidy**. The pin above a module keeps it where it is.
* **Find** (Ctrl / ⌘ + F) looks for modules, values and groups, also inside groups that are folded.
* The **overview** in the corner takes you where you press. Beside it are buttons that hide it, fit the selection and go back to the view you had.

**Patch examples**, last in the list under the name of the project, brings back the examples at any time, sorted into Music, Sound Lab, Logic Lab, Pictures, Shader Lab and World. The patch you have goes on playing behind them, and an example opens as a project of its own.

**Values**, above a selected module, shows every value in it with its whole name, and they can be changed there too. When the song has more than one section, each value can go its own way through them: drag the middle of a section to move it, or one end to let it rise or fall. Turning the knob afterwards moves the whole journey. A value with a cable follows the cable instead. The lock beside a value keeps it from **Mutate**. The Picture can also have a scene of its own for each section.

| Key | Action |
| :--- | :--- |
| A or / | Add a module |
| F | Show the selection, or everything |
| I | Open or close the Inspector. On a value, ask about it |
| Ctrl / ⌘ + F | Find in the patch |
| 0 | Back to the view before |
| M | Mutate |
| B | Bypass the selection |
| H | Hide or show the picture modules |
| Esc | Close what is open, then clear the selection |
| G | Make an instrument of the selection |
| Shift + G | Put a group round the selection |
| Delete | Remove the selection and join the chain around it |
| Arrows, with Shift for longer steps | Move the selection |
| Ctrl / ⌘ + C, V, D, A | Copy, paste, duplicate, select all |
| Ctrl / ⌘ + Z, with Shift to redo | Undo |

On a touch screen, pinch to zoom, drag the background to move and hold on it to add a module. Tap the dashed square in the toolbar to select several modules, one tap each. Double-tap a value to reset it, and hold on it to ask about it. A second finger always means the view: what the first one had begun is taken back.

If you edit the code of a patch by hand, Phase plays your code and asks whether to stay with it or go back to the patch. Edited code cannot be turned back into modules.

The patch is plain data in `src/lib/patch/graph.ts`, `modules.ts` describes each module and `compile.ts` writes the Strudel. `faces.ts` draws the modules, and `live.ts` finds the notes that light them. `Sheet.svelte` is the Values panel, `Inspector.svelte` the Inspector, `explain.ts` its words and what decides a value, `wiring.ts` says what fits where and `layout.ts` tidies, and `own.svelte.ts` keeps your own sounds. With a server running, use `URL=http://localhost:5173 node patch-test.mjs`, and add `--webkit` for WebKit. Name one or more parts, such as `pump`, to run only those. `ideas.ts` holds the ready-made parts and Surprise me, and `node ideas-test.mjs` checks them without a browser. `patch-inspector-test.mjs` does the same for the Inspector, connecting, groups and Tidy, and `node inspector-model-test.mjs` checks what they know without a browser. `node drums-test.mjs` checks drums that are taken out of their kit, and `node voices-test.mjs` One voice, Master and Listen.

Recordings are fetched from jsDelivr instead of GitHub, because Chrome refuses GitHub's reply for files with a comma in their name, such as the piano.

While you edit a patch the picture in the corner runs at half the frame rate. Enlarged or in fullscreen it runs at the full rate and the patch behind it rests.

### Your own pictures

Picture modules are patched like instruments, but what runs through their cables is an image. Connect the last one to **picture** on the Picture module and it plays in the corner, in Live and in fullscreen, where it is called **Your own**. Every module shows what it makes. Open **Rose Window**, **Long Tunnel**, **Quicksilver** or **Loud Letters** to take one apart, or choose from **Ready to see** in **Add**: those are added under the patch you have and follow its drums and tune.

* **Pictures** start a chain: **Shader**, which you build yourself, **Shape**, **Clouds**, **Lines**, **Spectrum** (the sound itself), **Notes**, **Text**, **Image**, **Camera**, **Scene**, **Background**, **Particles**, **Landscape** and **Solid**, a body in three dimensions that reflects whatever picture is connected to it.
* **Picture effects** change what comes in: **Kaleidoscope**, **Warp**, **Repeat**, **Move**, **Pixels**, **Light**, **Glitch**, **Outline** and **Colour**. **Blend** and **Mask** join two pictures, and **Layers** puts up to four on top of each other with room between them. **Feedback** keeps the last image and draws the next one on top, which makes tunnels and trails.
* **background** on the Picture module takes a picture that lies behind your own. Any picture will do. **Background** is made for it: a wash of colour, a spot, a sunset, stars, a grid or a studio, with two colours and a horizon that you can move. It keeps still when the drums play, unless you connect something to one of its values.
* **Landscape** is a flight over mountains, dunes or a sea. **sound** decides how much the music raises the ground. Its sky is empty, so the background shows there. Open **Night Drive Home** to see it.
* **Particles** are snow, rain, fireflies, bubbles or a flight through stars.
* **Light** makes what is bright glow, throw rays or stretch into streaks. **Glitch** tears the picture apart on every strike, so connect the snare to **strikes**. **at rest** is how much is torn in between. **Outline** draws only the edges, which suits Camera and Image.
* **Scene** is one of the painted scenes, such as Galaxy or Aurora, to put through a Kaleidoscope or any other effect. All of them can be used except the few that are line drawings. The heavy ones cost as much here as they do on their own, so use one or two at a time.
* **Cut** changes between up to four pictures: with the bars, on every strike, with the sections or by hand. **fade** makes the change soft.
* **Listen**, under Movement, follows the bass, middle, treble, kick or volume of everything you hear, or of a single sound that you connect to it. It moves pictures only, since the sound is written before it is heard.
* **Camera** starts when you press **Turn on the camera** in the module, and goes off when the module or the patch is closed. What it sees is only shown. It is never saved or sent, unless you film the picture yourself.
* **strikes** takes any drum, rhythm or instrument and strikes the module each time it plays. From a whole drum kit it follows the kick, until you choose other drums. With nothing connected it follows the bass drum it hears in the mix.
* **notes** on the Notes module paints every note where its pitch belongs, low to the left and high to the right.
* **pulse** decides how much a module grows when it is struck. At 0% it keeps its size and only the light answers. The Picture module has a **pulse** for the whole picture, and **Pulse** above the picture turns it off for every painted scene and every picture of your own. That choice is remembered in the browser.
* Movement works as everywhere else: an LFO, a Macro or a journey through the sections can turn any value of a picture.
* Drag on the picture in a module to change its two main values. Type words directly in **Text**. In **Image**, choose a file or drop it on the canvas, up to 25 MB. A film works too, up to 100 MB. It plays in a loop without its sound. Files stay in this browser and are not part of an exported project.
* Colours come from the palette above the picture. **Edit** on a picture module gives it colours of its own, from one to six. **Edit** on the Picture module gives the whole song its colours and its background, and those follow the project when you export it.

#### Forms that the music builds

Under **3D forms** in Add are modules that build something in three dimensions while the music plays. Open **Orchard**, **Cathedral of Glass** or **Becoming** to see whole patches of them, or add **A tree from the tune** and its neighbours from **Ready to see**.

![A tree with yellow and pink flowers, grown from a melody](docs/forms.jpg)

Five of them grow. Connect a melody, a drum or any rhythm to **grows with**:

* **Plant** gets a branch for every note, high up for high notes and low down for low ones. It is a tree, a bush, a coral or a vine. A note runs as light from the root and out to its branch.
* **Crystal** gets a spike for every note: as a star, a cluster or a flake of snow with six arms that are always alike.
* **Towers** gets a house for every note, and a high note gives a high house. Where there is a house already it becomes taller.
* **Ribbon** draws the melody itself through space, as a spiral, a knot, a shell or a tunnel, with a bead for every note.
* **Field** is there from the beginning, as a sheet, a ball, a block or a ring of pieces. Every note goes through it as a wave.

The same notes always grow the same form. It begins again from the ground when you press play, and **again** can make it do so every few bars or with every section. When the music stops, what has grown stays. After 360 notes Plant and Crystal are full, and the notes give light instead. With nothing connected a form follows the beat it hears.

The others take a form and make something more of it. Put as many as you like after each other:

* **Copies** makes many of it: in a ring, as a tower where each stands on the one before, in rows or all over a ball.
* **Bend** wrings it, bends it, makes waves in it, crumples it or blows it apart. Connect the kick to **strikes**.
* **On top** sets one form on the ends of another: crystals on a tree, or small trees on the roofs of a city.
* **Join** shows two forms side by side, or lets one become the other piece by piece. Let a slow Wave move **blend**.
* **Studio** comes last and gives it a material (clay, metal, glass, light or pearl), lamps, a floor and a camera that backs away as the form grows. A picture connected to **mirrors** is seen in the metal and the glass.

Every form is a picture too. You see it grow at each step, and it can go straight to Picture, or through Kaleidoscope, Feedback and all the others. Once it has been through one of those it is a flat picture, so the 3D forms come first in the chain. All their values can be moved by Movement or by a sound, as everywhere else.

`src/lib/form/grow.ts` works out every form from its notes, `shape.ts` copies, bends and joins them, and `draw.ts` paints them. `form-model-test.mjs` holds them against what is promised here, and `form-test.mjs` lets them grow in a browser.

When you want to work on the music alone, press the picture button to the right in the toolbar, or H. Every picture module goes out of sight, together with movement that only they use, and the picture itself plays on. Hidden modules are left alone by Mutate and Select all. Press again, or add a picture, to bring them back.

Tap the socket of a value, or drag from it to an empty place, to choose what moves it. Wave, Macro and the other movements come first in the list.

#### Let the music play the picture

Open **Drum Faces** to see all of this at work, or add it to a patch of yours from **Ready to see**.

* Every row in **Drums** has a socket of its own. Drag from the snare to one picture and from the kick to another, and each grows and lights up with its own drum. Drag one more drum to the same place and it joins the cable. The drums sound as before.
* Any sound, rhythm or melody can also be connected to any **value** of a picture, along the lower edge of the module. The cable then decides what happens: **push** moves the value on every hit and lets it fall back, **step** moves it on in four steps, **jump** throws it somewhere new, **pitch** follows how high the notes are and **loudness** how loud the sound is in the mixer. A snare that makes the colour jump, or a bass that bends a shape by its notes, takes one cable.
* Tap a cable to choose its drums, how far it moves the value, up or down, and how long it takes. It starts from where you have set the value.
* **Spectrum** shows the whole mix, or only the sound you connect to **only this sound**. Loudness, Listen and Spectrum hear the channel in the mixer that the sound ends up in, so a muted channel is still.

A scene chosen for a section on the Picture module goes before your own picture in that section. Pictures move while the music plays and never change the code or the sound. Your own pictures need WebGL 2.

`pictures.ts` describes the modules, each with a few lines of GLSL. `signals.ts` turns hits and notes into movement, `weave.ts` draws the modules in order on the graphics card and `photos.svelte.ts` keeps the images. `clips.svelte.ts` keeps the films and opens the camera. `node pictures-test.mjs` checks them in a browser.

#### Shader Lab: build a picture from nothing

**Shader**, first among the Pictures in **Add**, is a module whose inside you make yourself. Double-click its picture, or press **Lab**, to open it. The music, the patch and everything you had selected stay as they were, and **← Patch** takes you back. **Living Cell**, **Molten Letters**, **Coral Garden** and **Mercury** are examples to take apart.

**The graph.** Every node shows what it makes, also when that is not yet a picture: coordinates are a coloured grid, distances are a map with rings, numbers go from black to white and below zero in blue.

* Drag from a socket to another one. Those that fit light up, and the message under the cable says why one does not. Let go over nothing to choose among the nodes that fit. Press **A** or double-click the background to search all of them.
* Drag inside a shape to move it and at its rim to size it. Drag in any other picture to turn its two main values. Drag the colours of a gradient, tap beside one for another colour, and pull one away to remove it. Drag a number, or tap it and type.
* The eye on a node, or **S**, shows that step in the large view without changing anything.
* Coordinates, numbers and colours turn into each other where it makes sense: a number becomes grey, a colour becomes its brightness, and a colour or a number that goes into a **picture** socket is worked out wherever the effect looks. Cables cannot go in circles, except out of **before** on a Buffer. **Previous frame**, **Trails** and **Accumulate** remember the picture before this one instead.
* **Image** and **Camera** are nodes too. The camera starts only when you press its button.

**The gallery.** **Gallery** shows shaders to begin from. The bookmark beside it keeps the one you are working on, with its knobs as they are now, for every project in this browser. **Vary** tries other values in the same graph. Press it until something surprises you, and undo to go back.

**Buffers.** A **Buffer** paints what comes into it as a picture of its own first. Effects after it are cheap, so several blurs can follow each other. Its **before** socket is the same picture as it was the last time, and that cable may go back to where it came from: this is how things grow, flow and spread. **times** repeats it for every picture, and **medium** and **small** paint it 360 and 180 lines high, so that a simulation looks the same in the small picture and in fullscreen. **Clear** empties it. There is room for four.

**Three dimensions.** Ball, Block, Ring and Gyroid are bodies. **Fuse bodies** melts two together, cuts one out of the other or keeps what they share, and others turn, twist, repeat and roughen them. **Render 3D** gives them light and a camera and makes a picture. Connect a picture to **skin** to wrap it around the body, or to **reflects** to see it mirrored.

**Nodes of your own.** Add **GLSL** and write a function. Every argument becomes a socket: `float` a number, `vec2` coordinates, `vec4` a colour and `picture` a picture that you read with `src(p)`. A comment after a number sets its range:

```glsl
vec4 stripes(vec2 p, picture src, float count /* 1 to 40, starts at 12 */) {
  return src(p) * step(0.5, fract(p.x * count));
}
```

Cables stay on the sockets that keep their name. Mistakes are marked on their line, and the last version that worked keeps playing.

**Knobs.** Press ◆ beside a number to bring it out to the module, where it is a value like any other: turn it, mutate it, or connect an LFO, a drum or a melody to it. Name, range, start and unit are under **⋯** to the right. The cable from Patch stays when you change the name. If you remove a knob that something is connected to, the Lab says what goes with it first. A shader has room for twelve.

**GLSL.** The **GLSL** tab shows what the graph writes, as code that you can read. **Edit as GLSL** makes a copy that is yours. The graph is kept as it was, and **Play the graph** and **Play my GLSL** change between them at any time. **Start over from the graph** puts what you had written aside, and **Bring back the other** returns it. Choose **Write GLSL** in the **Gallery** to begin with code. Write one function:

```glsl
vec4 image(vec2 p) {                       // 0 in the middle, the short side is -1 to 1
  float ring = 0.02 / (abs(length(p) - 0.5 - 0.2 * bass) + 0.02);
  return vec4(palette(time * 0.05) * ring, 1);   // light, and how much it covers
}
```

Everything you can use, with your own knobs first, is listed to the right and suggested as you type. A mistake is marked on its line and the last picture that worked keeps playing. A shader that is too heavy for the computer is stopped, and the Lab says so.

A function called `pass1` is painted before the picture and read with `buffer1(p)`, and `before1(p)` is how it was the last time. A line such as `// pass1: 8 times, medium size` says how it is painted.

Code from Shadertoy with a `mainImage` can be pasted as it is, if it is a single image without tabs for buffers or sound. `iChannel0` and `iChannel1` are the picture sockets, `iChannel2` is the spectrum and `iChannel3` the last picture. Shaders there belong to those who wrote them, so check the licence before you publish one.

**.frag** saves the shader as one GLSL file with everything it needs and a list of what to feed it. The project file keeps the graph, the code and the knobs. Code that arrives in a project file from somewhere else does not run until you press **Run it**. The Strudel export has the music only, as before.

In the source, `lab/kinds.ts` describes the nodes, `lab/shader.ts` turns a graph into GLSL, `lab/custom.ts` reads the nodes people write, `lab/host.ts` holds what surrounds it, and `shaders.ts` compiles in the background. `node lab-test.mjs` checks the graph without a browser, and `node shader-test.mjs` checks the Lab in one.

#### World: a scene in space that the music strikes

**World**, among the Pictures in **Add**, is a scene in three dimensions with weight and time in it. Double-click its picture, or press **Open World**, to step inside. The music goes on, and **← Patch** takes you back to where you were. **Gravity Keys**, **Living Mycelium**, **Cell Division**, **Soft Body**, **Second Skin**, **Eclipse**, **Urchin**, **Trampoline**, **Tide**, **Night Water**, **Magnetic Dust**, **Resonant Skin**, **Collapse**, **Chrome Passage**, **Liquid Chrome**, **Long Exposure** and **Title Sequence** are examples to take apart.

**The scene is the workspace.** Press **A** to add something. Drag it to move it, pull a coloured arrow to follow one direction, and pull the round handle to change its size or its reach. Drag beside it to look around, scroll or pinch to come closer, and hold Shift to slide. Double-tap a thing to look straight at it. **⌘D** makes one more, **⌫** removes it and **⌘Z** takes back a step. Lines show the place and reach of everything while you work, and are never in the finished picture. **G** hides them.

**Turn it by hand.** Choose a thing, and press **Turn** below the picture, or **E**. The arrows become three rings, one for each direction. Pull a ring to turn the thing, and hold Shift for steps of 15 degrees. **Move** brings the arrows back.

* **Shapes** are balls, blocks, rings, planes, models of your own and **words**: up to 24 letters, in three typefaces, where each letter is a body of its own. **Copies** makes one into a row, a field, a ring, a tower, a cloud or a chain, or spreads it over the skin of another shape. **Rounded** gives a block round corners, all the way to a ball, and it rolls as it looks. A shape stands still, floats or falls, or **falls when struck** and waits in the air until then.
* **Matter** is dust, a membrane that ripples, an elastic ball full of air, **liquid** in drops that melt together, **threads** that remember where they have been, **water**, and **ties**: ropes, springs and rods that hold bodies.
* **What lives** is matter too. **Mycelium** grows, branches and withers, and never quite the same way with another **chance** number. It grows towards a shape if you choose one, and every Pull and Whirl bends it. A strike starts a new branch, and **Spores** shakes seeds out of it that may begin again where they settle. **Cells** divide: a strike divides the largest, and when there is no more room two of them melt together. **Living pattern** is a skin of spots, stripes and mazes that spreads by itself. Choose it as the **skin** of any shape, and every strike sets a new seed.
* **Forces** pull, whirl, blow and press on all of it, all the time.
* **Strikes** happen once: a shockwave, a burst of sparks, a rebuild that carries everything fallen back to its place, or a **next shot** that changes camera.
* **Stage** is light, groups to hang things on, the camera and more **shots** to film from, the air with its floor and fog, and a passage without end to travel through.

**The camera** of the finished picture stands still until you move it. You look at the world from a view of your own. Press **C** to look through the real camera instead, and drag to place it. Turning, shaking and blurring by itself are choices under **Opt in**, and are off from the start.

**Several cameras.** Add a **Shot** and it films from where you are looking. Add a **Next shot** and connect a drum to it: every strike goes on to the next one, and after the last comes the camera again. It cuts at once, or glides if you give it time. A camera in the list marks the one that films now.

**Skies.** Under **Air**, choose what stands above the world and is reflected in it: **a studio**, **sunset**, **clouds**, **stars** or **northern lights**. They take their colours from **light above** and **light below**. The sun, or the moon, stands where the first lamp is and has its colour, so move the lamp to move the sun. Choose **the sky** under **behind** to see it, and not only its reflections. **Soft shadows** darkens corners and the places where things meet. It is off in worlds from before, and in low quality.

**Light with a shape.** A light can shine through **blinds**, **a window** or **leaves**. Only the first light casts shadows. Turn up **beams** under the air to see the light on its way through the haze.

**It plays back.** Choose glass, wood, metal or a drum under **Sound** for a shape that moves, and it is heard when it lands. Each body has a tone of its own in the key of the patch, large ones deeper and hard hits brighter. **On the next sixteenth** keeps them in time, and **at once** lets them fall as they like. These sounds are made while you listen, so they are not in the Strudel export.

**Strike it.** Look for the lightning labels on the left edge of World in Patch. Drag a row from **Drums** directly onto the label of the thing to strike, such as **shockwave**. A filled bolt shows a connected input. One hit is one strike, also when the computer drops pictures, and a hit is never caught up with later. The bolt beside its name strikes once by hand. **Knobs** work as in Shader Lab: press ◆ beside a value, and connect a sound, a Wave or a melody to it. The difference matters. A strike gives the dust speed that it keeps, and a knob moves only while something turns it.

**Material Lab.** Choose a shape and press **M**, or **Open in Material Lab** under Material. The shape stands by itself while the music plays, and you carry a lamp around it by dragging. **Look around** turns the view instead. Begin from a material, such as **Oil film**, **Quicksilver**, **Soft clay**, **Silk** or **Hammered copper**, and change it. The lamp and the view are only for you, and are never saved.

* **Finish** is layers over the material: **see-through**, **oil film**, **hologram**, **brushed**, **waxy**, **velvet** and a **shining rim**. They change how light and colour behave, and can be mixed.
* **Surface** makes real hills and valleys: waves, ridges, dents, scales, stone or cloth. **Soft lumps**, **folds** and **melting** go further and change the whole shape, without one edge. **Softened** rounds off dents, scales and stone until they melt together. Connect a sound to **how deep** and it shapes the whole body: open **Soft Body** to see it. **The skin** raises what is light in the picture on the shape, so a Shader from Shader Lab or a living pattern can become a relief. This is another thing than a **skin**, which only colours.
* Every value has a ◆, so a bass line can raise the surface. **Flash** is a strike that lights up the rim or the whole shape for a moment, or lets its surface rise. Give it a snare.
* The outline itself moves on balls, blocks, rings, planes, membranes and elastic balls with at most six copies. On words, models and many copies, and in low quality, only the light changes. That is much cheaper, and looks the same except at the edges. Falling bodies always bump into the smooth shape.
* Waxy is an approximation that does not know how thick the shape is. See-through shapes show solid things behind them, but not each other.

**A chain for copies.** Every shape, and every word, has a **Chain** at the bottom of its panel. The copies go through its steps from the top down, and the order matters.

* **Scatter** moves, turns and sizes them by chance. **Drift** carries them on slow waves. **Turn by place** and **Size by place** change them along the way. **Second colour** gives some of them another colour.
* **Hear the music** lets every copy move with the kick, the bass, the middle, the treble or everything, and hear it a little later than the one before. It listens to the whole mix.
* **Repeat** makes many of each: 400 copies times 9 is 3 600. They are only for the eye. **A chain never makes a body**, so a dense sculpture costs no physics.
* Move steps with the arrows, go past one with the eye, or see the chain up to a step. That last one is only for you. ◆ and Director reach every value.
* **Chance** is a number: the same number always gives the same scattering.
* At most 6 000 copies of a shape are shown, 3 000 in medium and 1 500 in low quality, and fewer of a heavy model. The panel says so when some are left out.
* Copies that fall are bodies, at most 240 in a world. A chain changes how they look, but they still bump into each other as they were. Shapes that stand still are met where the chain has put them, in the size they had before it, unless Repeat has made many of each.

**Director.** Press **T**, or **Director** at the top. Below the picture there is now a timeline: one row for each thing that changes, and a mark for every time it does. Time is counted in cycles from where the section begins, and every section of the song has rows of its own, so what happens follows when sections are moved, and goes when they are removed.

* Press **＋ time** beside a value to put it on the timeline. Under **Add a row** are strikes, showing and hiding, and which shot the camera films from. A mark for the camera cuts, or glides from the mark before.
* Pull a mark along its row, and hold alt for any time between the sixteenths. Choose it to change its value, and how it gets there: straight, soft, slowly at the start or the end, or with a jump. Between two marks with the same value nothing moves. A section can go round every 1, 2, 4, 8 or 16 cycles.
* **Record** writes down what you turn and drag while the music plays, thinned out to the marks it needs. It writes over only what you touch, and each movement is one step to undo.
* Your own view is never recorded. Look through **Camera** to move the real one.
* While the music is stopped or paused, press the cycle numbers to look at any moment. Values, light and camera go there at once. **What has moved by itself does not go back:** dust, bodies and springs carry on from where they are. Restart lets them begin again.
* Before its first mark a value already stands where that mark puts it, and after the last one it stays, until the section ends.
* **Together with cables:** Director says where a knob stands. A sound moves it from there. A Wave or another steady cable decides over Director, and Director decides over the journeys that sections give a knob. A row for the camera decides over **Next shot**. Strikes from Director and from cables both count.
* Director is a part of the picture. It is in projects, share links and films, but not in exported code or MIDI.

**The world plays your instruments.** Open **Gravity Keys** and press Play: balls fall between pegs, and every landing is a tone. To do it yourself, choose a shape in World and press **Play an instrument with it**, or add **Landings** in Patch and connect a World to it. Connect Landings to a Synth, a Sampler or anything else that takes a rhythm or notes.

* The menu on the module chooses **what plays**: everything that lands, one shape, or a group. A shape that stands still plays when something hits it. In mycelium and cells, every new branch and every cell that divides or melts together plays.
* **Plays** chooses what a landing becomes: a **hit**, a tone by **height** or from left to **right**, or a tone for **which one** of the copies it was. The tones follow the key of the patch. Harder landings are louder, and **wide** spreads them over the loudspeakers.
* **In time** waits for the next place in the grid, or lets them sound **as they fall**. **Force** leaves out the soft ones, and **apart** thins out what comes too close.
* **Falling bodies** can **start over** when they have fallen far enough, which makes rain that never ends.
* Sounds of its own, under **Sound** in World, are separate. Use either, both or neither.

**Keep what it played.** Press **Record** while the music plays. It waits for the next bar, listens for one to sixteen bars, and becomes a **take**: an ordinary pattern on the face of the module. Tap in it to add or remove a landing, and drag to move one. The take remembers when everything really fell, so **in time** can be changed afterwards, and back. It plays without the world, survives if you remove it, and is in the Strudel export. **Live** gives the instrument back to the world and keeps the take. Duplicate the module to have one of each.

While it is live a landing cannot be known beforehand, so the Strudel export has silence there until you record. The world goes on playing in Code and Live, and with every picture hidden, but not in a browser tab that is hidden: then it waits, and nothing is caught up with. At most 48 landings a second are played.

**Knobs that follow the world.** **Motion** is a movement like Wave, but it follows something in a World: its height, how far to the side or how deep it is, its speed, how far it has turned, or the distance to something else. Connect it to any knob with a socket. Drag on its face to choose the range that counts, and **Flip** turns it round. In the Strudel export it is a slider that stands still.

A world cannot be struck by what it plays itself, not even by way of other modules. Patch does not take cables that go in a circle.

**Pictures in and out.** A picture from Patch, such as one from Shader Lab, can be the **skin** of any shape, or what everything **reflects**. There is room for two. **Itself** wraps the world's own last picture around a shape. The world is a picture like any other on the way out, so it goes through Light, Mirror and the rest, and into a shader.

**Time.** The world moves in steps of the same length on every computer. Pause holds it still. After Stop it comes to rest by itself, and Play begins again from the start, or every section does if you choose so under **The whole world**. A tab that has been hidden goes on from where it was. If a computer cannot keep up, time in the world goes a little slower and never jumps. The same world with the same **chance** number begins alike every time. Falling bodies answer the same strikes in the same way, but dust is worked out by the graphics card and may differ in the details from one computer to another.

**Water.** Open **Tide** or **Night Water**, or add **Water**. There is room for one in a world.

* What falls in it floats or sinks by its **weight**: at 1 it lies with half of itself above the surface, and at 2 or more it goes down. **Carries bodies** changes that for all of them.
* Everything that moves in the water pushes it aside, so rings, wakes and splashes come by themselves. Connect a drum to its lightning label for a ring at **struck at**.
* **Play an instrument with it** plays every body that falls in.
* **Clear** is how far down you see. Turn on a floor, below the surface, to have a bottom that the light plays on. **Ripples shine** makes the water light up where it is stirred.
* Rings run as far as **ripples reach**, and the sea beyond has swell only. Dust, liquid, threads, membranes and elastic balls pass through the surface. Waves are not felt by what **falls when struck** and still waits, and they do not break. The water looks its best from above.

**Things move each other.** Open **Trampoline** to see it.

* A membrane and an elastic ball have **carries bodies**. Turn it up, and what falls on them makes a dent and is thrown back. At 0 bodies push the surface aside and fall through, as in worlds from before. Send the membrane to Patch, and what lands on it plays.
* A **Tie** holds a shape that falls or floats. Every copy, and every letter, gets a tie of its own from a **hook** or from another shape, or they hang **one after another** in a row. A rope only pulls, a rod keeps its length, and a spring swings back.
* **Breaks at** is how hard a tie can be pulled before it snaps. A strike cuts the one that pulls hardest. Every tie that breaks can play a note. Restart, or a Rebuild, mends them all.
* A pull, a whirl, a shockwave, sparks and a light have **rides on**. Choose a shape, and they go where it goes, also when it falls. Their own place is then how far beside it they ride. On a shape with copies they ride on the first.
* Only the first sixteen solid shapes in a world, counting copies, can meet membranes, elastic balls, dust, threads and liquid. The panel says so when there are more. A shape that something soft carries is felt as large as it is, but it is not turned by it.

**Limits.** There is room for 40 things, 12 knobs, 8 that can be struck, three clouds of dust with at most 120 000 grains each, two of threads with at most 4 000, one liquid of 20 drops, two mycelia of about 2 400 pieces each, two groups of at most 120 cells, one living pattern, three words, six shots, four ties that together hold at most 240 times, and 240 bodies that move. Dust and springs meet the sixteen first solid shapes. A passage hides what is behind it and is hidden by what is in front, but nothing bumps into its walls. Quality **auto** steps down when the pictures come too slowly: there are fewer grains, plainer shadows and no reflections in the floor, and the editor stays quick.

**Models of your own.** Add **Model** and choose a `.glb` file, without Draco or Meshopt compression, up to 40 MB and 200 000 triangles. Shape and plain colours are used, not the textures in the file. The file stays in this browser and is not in the project you save. Send it along if you share the project. Until it is chosen again a ball of wire stands in for it, with the same name and place.

The project file keeps the whole world. The Strudel export has the music only, as before.

In the source, `patch/world/world.ts` describes what a world can hold and `patch/world/World.svelte` is the editor and `patch/world/materials.ts` the materials to begin from. `world/chain.ts` is what is done to copies. `patch/world/director.ts` is the timeline: its marks, what they say about a moment, and recording. `patch/world/Director.svelte` shows it. `world/engine.ts` keeps time and paints, `world/springs.ts` moves membranes and lets them carry, `world/ties.ts` pulls ropes, springs and rods, `world/water.ts` moves water and lets it lift, `world/letters.ts` cuts letters out of the typefaces, `world/drops.ts` pours the liquid, `world/alive.ts` grows mycelium and cells, `world/chimes.ts` makes the sounds of landings, `patch/world/play.ts` decides what a landing plays and writes takes, `patch/world/perform.ts` plays them at once through their channel, and `world/bodies.ts` is the way to [Rapier](https://rapier.rs) (Apache-2.0), which is a file of its own of about 4 MB and is fetched only when a world has bodies that move. The pictures use the WebGL2 renderer that was already here. Three.js would have been a second renderer with a graphics context of its own, and pictures could not have gone between it and the rest without being copied. `node world-test.mjs` checks all of it, and `node world-test.mjs model motion letters take living directs chain meets files water turns soft` needs no browser.

### Film the picture

**Film**, the camera above the picture, records what you see together with the sound, also in fullscreen. Press it again to finish and download the film beside it. It is 1280 × 720 or, from a large fullscreen, 1920 × 1080, and at most ten minutes. The best kind of file that the browser can make is chosen, and **Takes → Film** shows which. Keep the tab in front while it records.

### Sound Lab: an instrument of your own

**Sound Lab**, among the Instruments in **Add**, is an instrument that you shape yourself. Press **Open Lab** on the module, or double-click it. Choose a **Synth** and press **Sound Lab** to begin from that one instead: it sounds the same, and keeps its cables. The music goes on while you work.

* **Two waves.** Each has its own pitch in semitones and cents. **Blend** goes from one to the other. Choose **Drawn** and draw one cycle by hand.
* **A filter and two envelopes.** Drag the corners of an envelope, and drag in the filter: sideways for the tone, up for the peak. White dots show where each note is on its way.
* **A wave that sways** tone, pitch or level, in time with the music or in turns per second.
* **Notes** can come as many as they like, a few at a time, or one at a time with a glide.
* Drag any value, use the arrow keys, or tap it and type: `1.2 k`, `340 ms` and `50%` all work.

**One knob for many things.** Press **New knob**, and then tap what it is to turn, or drag its round handle there. Every connection has a depth of its own, up or down, and says what it goes from and to. The coloured band on a value is how far it can be moved, and the bright line is where it is now. **Velocity** and **Wave** are connected in the same way. The knobs are on the module in Patch, where anything that moves can be patched into them. The module **Velocity**, under Movement, turns how hard a note lands into such a movement.

**Play it by hand** on the keys, or on A to P. **Phrase** goes round by itself, **Chord** gives each key a chord, **Hold** keeps keys down and **Silence** stops everything at once.

**Compare.** **As it was** plays the instrument from when you opened the lab, equally loud. The level is worked out, to within two or three decibels.

**Library.** **Keep** puts the instrument in this browser, for other patches. A patch always has its own copy: what you change stays there until you press **Update**, and it goes on playing if the library is emptied. The lab comes with Copper, Slack Water, Rubber, Thin Ice and Paper Reed. Open the examples **Copper Wire** and **Slack Water** to hear them at work.

Everything becomes standard Strudel, and sounds in strudel.cc without Phase. Good to know:

* What a note begins with, such as attack and decay, is read when it begins. The wave can only reach what sounds on and on.
* The lines for waves, envelopes and the filter are calculated. The grey behind the filter and the picture under **Out** are measured. FM is not in the calculated picture.
* A key that is held by hand rests on the sustain of the filter, and fades by the release of the volume. In the patch the filter has its own release too.
* The library is in this browser only. A project file carries the instruments that are in it.

In the source, `patch/sound/voice.ts` describes an instrument and writes its code, `patch/sound/presets.ts` has the ready-made ones and the library, `patch/sound/preview.ts` plays by hand and `patch/sound/SoundLab.svelte` is the screen.

### Sampler: sixteen sounds of your own

Add **Sampler** in Patch and press **Open Sampler**, or open the example **Sixteen Pads**. It has sixteen pads with a sound on each, and a pattern that plays them.

**Get sounds onto the pads**

* **Record** takes the microphone, and **From the music** takes what Phase is playing. Either one can go on for a minute. The quiet before and after is cut away, and the sound lands on the pad you have chosen, or on the next empty one.
* **From a tab** records what another tab plays, in two channels and for up to two minutes. The browser asks which one. Leave the switch for its sound on. Chrome and Edge on a computer can do this, and some of them can share the sound of the whole computer too. Safari and telephones cannot. What other people have recorded belongs to them, so ask before you publish it.
* **Files** puts one file on each pad. You can also drop files on a pad.
* **Kits** has two kits that are made on the spot, **Dusty** and **Toy box**, each with a beat, and four bars to cut up.
* The menu beside the name of the pad has your own sounds and the drums from the library.

**Play them**

* Press a pad nearer its top to strike harder. On a computer keyboard Z X C V is the lowest row and 1 2 3 4 the highest. A MIDI keyboard or a box with pads plays them from note 36.
* **Keys** plays the chosen pad as a melody. **Find its note** listens for which note the sound is, so that it is in tune with the song.
* Copy a pad or let two change places with the buttons above them: press the button and then the other pad.

**Choose what is heard.** Drag the handles in the waveform. They hold on to where something is struck. **Plays** decides whether a pad goes to its end, sounds only while it is held, or goes round. **Silences** puts pads in a group where one cuts off the other, as a shut hat does with an open one. **Lasts** makes the sound as long as a number of bars, whatever the tempo is, and the pitch goes along.

**Cut up** a loop where it is struck or in equal pieces, with one piece on each pad. With **Play it as it was** the pattern puts the pieces back in their places, so the loop follows the tempo of the song without changing its pitch.

**Make a new sound of it** changes the recording itself: another length with the same pitch, another pitch with the same length, as loud as it can be, or a loop that goes round without a click. What you had is still among your own sounds.

**The pattern** is 1, 2, 4 or 8 bars. Tap for a hit and again to take it away, drag a hit up or down for how hard it is struck and sideways for how long it lasts. With **Record what I play** on and the music playing, what you play stays in the pattern, on the steps, halfway there or just as you played it. **New beat** listens to the sounds and gives the darkest to the kick.

Notes and rhythms that you connect to the module play one pad, which you choose under **cables play**. The sounds stay in your browser with your other own sounds, and a package takes them along.

The sampler is in `src/lib/sampler`: `kit.ts` is its data and the Strudel it becomes, `cut.ts` finds strikes, stretches and makes beats, and `Sampler.svelte` is the view. `sampler-model-test.mjs` and `sampler-test.mjs` test it.

### Portables: instruments in a case of their own

A **portable** is an instrument in its own case, with keys, controls, a small screen and steps. It can be one synth, a synth with everything after it, a pedal, or a whole box with drums, bass and lead. Keep it in your library and it is there in every patch.

**Create Portable** is always first under **Portables**, in Patch and on the desk, and among the examples when there is no patch yet. Three ways lead in:

* **From a template.** Synth, Drum machine, Effect and Groovebox are ready to play. **Listen** plays one by itself. Press it, look at it, and press **Create**. The name can wait.
* **From Patch.** Choose what makes the sound, or choose modules in the patch first and press **Portable**. You see everything the sound goes through, in order, and tick what goes along. **Select signal chain** takes all of it and **Selected only** just what you chose. Movement, notes and sound from outside stand by themselves, and each can be taken in, copied or left outside, still cabled. What another instrument uses as well is never taken from it, but you can have a copy. What will change in the patch is written out before you press **Create**, one Undo takes it back, and **Cancel** changes nothing.
* **Blank.** An empty case, with what can make a sound to begin with. **A copy of one from Phase** is the same with something in it.

**Add one to the patch.** Press one on the shelf and it is in the patch and in the mixer, or drag it to where you want it. **Add** finds them by name as well, and a portable in a file can be dropped on the patch. **Try** opens it large first, and **Add to patch** brings it back with you. One that is in the patch opens with a double-click. Pip, Dune, Kettle, Fog Horn and Knock come with Phase, and so do four with a case of their own: Tin Shed, Glass Eel, Rust and Caravan.

#### Build, Design, Connect and Play

A portable that is open has four views. The name, **Listen**, Undo, Redo, **Silence** and **Save & Share** are in the same place in all of them, and the music goes on when you change.

* **Build** is what is in the case. At the top is the way through it: a whole line is sound, a dotted one notes and a dashed one movement. Below is every module with everything that can be set on it. **Add a module** puts an effect last and notes before the instrument. What stands beside the case in the patch is there too, so a filter that was forgotten can be taken in afterwards, and the panel and its connections stay as they are.
* **Design** is what it looks like. See below.
* **Connect** is what each control moves. See below.
* **Play** locks everything, so nothing moves while you play. Use fingers, A to P or a MIDI keyboard. Z and X change the octave, and the pin holds the keys that you press. Press a step to turn it on or off. With the pencil on, every key you play is written on the next step.

**Listen** plays it by itself with a small phrase of its own. An effect gets a test sound to work on, plucks or drums. The test sound is never saved with it.

**It sounds at once.** Everything is made ready before you press, so a key is heard as soon as the computer can. Headphones without a cable are often a fifth of a second late, and Phase says so when they are. Use a cable, or the speakers of the computer, to play by hand.

#### Connect a control

A control can move up to twelve values, and there are three ways to say which. All of them work with one finger.

* **Drag** a value from the list onto a control, or to an empty place on the panel for a new control. Or tap the value and then the place.
* **Learn.** Choose a control and press **Learn**, and then move what it should turn. That value stays where it was. Only your hand counts: music, automation and **Listen** are not heard. **Cancel** goes back.
* **Search.** Values are found by what people call them: *cutoff* finds the tone of a filter, *reverb* the amount of a room. If the module is not in the case but beside it, the list says so and can take it in.

A line goes from the control to what it moves. Press the line, or a value under the panel, to change its two ends, its curve and how long it glides, or to turn it around. **Turn it** moves everything the control moves, and says what each value is now. If another control or a cable has the value already, Phase says so and asks before anything is replaced. If a module goes away, every control that had it is named. **Repair** connects them again, one at a time, and suggests what fits.

#### Save & Share

* **Test standalone** opens a new one as somebody else would get it, listens to it, and says what is missing: a recording that is not here, a control that moves nothing, a cable from outside. Each has a button that takes you there.
* **Save to library** keeps a copy in this browser. A patch has a copy of its own, so what you change there stays there until you press **Update the library**. **Save as new** makes one more and leaves the first alone. Who made it and on what terms goes along.
* **To the panel** puts the whole machine on your panel, and it goes along when you export a Player. **Look inside** shows the modules in Patch. They are ordinary modules: the music that comes out is the same Strudel as before.
* **Save a file** makes a small file, and **Open a file** takes it in. If there is written code in it you see that code, and nothing runs until you say yes. **Package or Exchange** sends the one in your library, with its sounds, and shows you all of it first.

What you make before it is in a patch is a **draft**. It is kept in this browser as you work, and is found again under **Drafts** if the page goes away. A draft is not in your library until you save it.

In the source, `portable/signal.ts` finds the way of the sound and takes modules in and out, `portable/wires.ts` has the connections, `portable/propose.ts` lays out a first panel, `portable/check.ts` tests it on its own, and `portable/drafts.ts` keeps drafts. `portable/PortableView.svelte` is the workshop, with `Create`, `Build`, `Connect` and `Save` beside it. `portable/portable.ts` packs and unpacks, and `portable/shelf.ts` has the shelf and the ready-made ones. `node portable-model-test.mjs` checks the data, and `node portable-studio-test.mjs [--webkit]` the whole way in a browser.

### Design a portable of your own

Open a portable and press **Design**. The case you had becomes loose parts that you can move, and from there it can look and work any way you like. **Play** locks everything again, so nothing moves while you play. **Make a panel from the instrument** shows a new one made from what is in the case. It is only a preview until you press **Use this one**. A portable that you never design looks and plays as it always has.

* **Parts.** Press **Knob**, **Fader**, **Button**, **Switch**, **Pads**, **Keys**, **Display**, **Sequencer**, **Label**, **Socket** or **Plate**, or drag it to its place. Drag to move, and pull a corner to resize. Parts stop at each other's edges and middles. Hold Alt, or turn off **Snap**, and they do not. Arrows move a part a little, and with Shift further.
* **Several at once.** Shift adds a part to what is chosen, and so does **Choose several** for a finger, and a drag on the empty case draws a square around many. They move and grow together, and can be lined up, spread out and laid over or under each other. Undo and Redo take back each step.
* **The case.** Press the case itself for its shape, size, material, colours, letters and screws. It can be plastic, metal, wood or glass. **Another piece of the same** gives new grain and new scratches.
* **Pages.** **New page** makes one more side of the machine. A part is on one page or on all of them, and a button can turn to a page. Turning the page lets go of the keys you hold.
* **One control, several things.** Choose a control and press **Connect one more thing**. Each connection has its own **From**, **To** and **Curve**, and can be turned around, and it says what the value is now. If the module it moved is gone the part turns amber, and you connect it to something else right there.
* **Displays** show the small screen, the wave, the level, the notes or a shader. A shader is an ordinary one: **Change it in Shader Lab** opens it, and going back brings you to the case. Choose which notes, steps, levels and controls move it. When many are seen at once they are painted less often, so the sound is left alone.
* **Sequencer.** It lies in rows, in a ring or in a grid, and shows the steps of the modules inside. Draw along it to set many. The words above it choose what a press changes: on or off, the note, the force, the chance, how many times it strikes, the length of a row, and the time, which is steps in a bar and swing. Rows of different length go round at their own pace.
* **Sockets** are ways in and out for sound, notes, strikes and movement. Press one to see what is plugged in and what else could be.
* **Pedals.** One or more effects can be a portable without a synth. It makes no sound by itself. Plug another machine into its **in**, on the case or with a cable in Patch, and that machine is heard through it.

**Look inside**, under **Save & Share** and in Build, opens the modules, and the case is as you left it when you close them again. The design goes along in the project, in the file and in Player. Tin Shed is a drum machine, Glass Eel a synth, Rust a pedal and Caravan drums, bass and lead on four pages. They are made with the same tools, so open one and change it.

In the source, `portable/case.ts` describes a case and cleans it, `portable/Designer.svelte` is the workshop and `portable/arrange.ts` does its sums. `portable/Machine.svelte` draws and plays any portable, and `portable/ports.ts` lists its ways in and out and plugs them together. `portable/Built.svelte` is a designed case, `portable/Sequence.svelte` its steps, `portable/screens.ts` paints every display with one graphics context and `portable/machines.ts` has the four. `node portable-design-test.mjs data` checks the data without a browser, and `node portable-design-test.mjs [design play targets screens steps pedal player many] [--webkit]` the rest in one.

### Logic Lab: a part that listens and answers

**Logic Lab**, under Melody in **Add**, takes in a phrase, chords and something to listen to, and decides for every bar what to play. Open the example **Answering Machine**: when the kick has been busy the bass plays one low note, otherwise it answers in the gaps between the kicks, and after two answers it plays a fill.

Press **Open Lab** to see it think. At the top is every bar: what was heard, what was chosen and what was played. Tap one, and it tells you why: *6 kicks last bar → Root*. The history is still there after Stop.

* **Listen** counts what is struck. What sounds together counts once. A row in **Drums** is chosen by name. Nothing connected is not the same as silence, and the lab says which it is.
* **Remember** chooses how long it counts: from the start of the song, within each section, or some bars at a time.
* **Decide** has the rules. The first that fits is the one that counts. A rule can look at hits, silence, how often an answer has been played, what came before, where in a round it is, and the knob **control**. It can lead to several answers with odds of their own, rest for some bars afterwards, and go ahead **at once** of an answer that is to stay. The button with sliders makes the number a knob on the module.
* **Play** has the answers: the phrase, the phrase between the hits, the lowest note of the chord, a fill, an earlier bar again, or nothing. **Only this** holds one so that you can hear it.

**Pin this answer** keeps the notes of a bar and plays them every time that answer comes, moved to the chord there is. **Keep 8 bars** makes a **Kept phrase** beside the module: notes to move, stretch and take away, that play without the rules. What **While** and **Cue** did is not in it.

**While**, under Movement, turns a knob for as long as one answer plays. **Cue**, under Rhythm, is a hit when it comes. In the example, **While** opens the **Bite** of the bass during a fill.

The same start, the same parts and the same **dice** always give the same choices, also in strudel.cc: the rules go along as code. It only looks back, never ahead, and begins afresh every 512 bars at the latest. What a World plays live cannot be counted. Record a take in **Landings**, and the take can.

In the source, `patch/logic/rules.ts` describes the rules, `patch/logic/engine.ts` has the deciding, as the same text that plays and is drawn, and `patch/logic/LogicLab.svelte` is the screen.

### Motion Lab: build your own sequencer

If the song or patch has a time limit, tap the Arrange badge on a Motion Lab module (for example **Clip ends at 4**). **Play continuously** sets the entire open patch to Always in the song and changes active song and patch endings to **goes on**. The song will no longer stop or repeat. Clips stay saved, with their settings bypassed on that patch row. Individual track clips, mutes and transport loops still apply. Undo restores the previous timing. To repeat the same passage instead, choose **begins again** in Arrange.

![Two lines drawn across a loop, a dot that goes round, and a note each time it passes](docs/motion-lab/first-minute.gif)

**Motion Lab**, under Rhythm in **Add**, is a surface where you build something that moves, and decide what it plays. Press **Open Lab** on the module.

1. Take **Path** and draw a crooked loop. It closes by itself.
2. Choose **Put a dot on it**.
3. Draw another line across its way, and choose **Play a note when crossed**. You hear a trial voice at once, without the song.
4. Choose **Higher up, higher note**, and drag the line.

**The quickest way in** is on the surface itself, while it is empty. **A dot you play** puts out a dot whose place is the note: drag it up for higher notes, and to the right for louder ones. It stays where you put it, whatever fields and walls do. **A loop that plays** draws the four steps above for you. **Something that is made** has whole machines to take apart.

**Let a dot decide the note.** Tap any dot and choose **Its height is the note**. Lines over the surface show where each note is. If nothing plays yet, the dot plays by itself, eight times a bar. If something does, the dot moves all that is played on that output. Under **What its place decides** you choose what up and down and side to side mean: the note, how loud or how long. There you also choose how many octaves it covers and how often it plays. A dot on a path, on a pendulum or in a field plays a melody of its own making. A second dot gets an output of its own.

Nobody has decided what your machine is. A **Dot** can move freely or along a path. A line can be a track, a wall, something that is crossed, or all three. There are also **Zone**, **Field** (gravity, a magnet, wind or a whirl), **Emitter**, **Pendulum**, **Spring**, **Switch**, **Cells**, **Plant**, **Words**, **Clock**, **Memory** and **Signal**. **Begin from** has six machines to take apart: Orbit, Pinball, Railway, Organism, Pendulum and Cellular. They are drawings like yours, made with the same parts. If you already have something on the surface, it is kept under Snapshots.

**By hand.** Tap something to choose it, and drag it to move it. What is chosen has handles: the corners of a zone, how far a field is felt, which way a dot or an emitter sets off. Double-tap a chosen line for one more point, and double-tap a point to take it away. **Steps** makes everything go in even steps, and **Names** says what everything is called. What you remove is told at the top, with **Undo** beside it.

* **Things** has everything on the surface. Tap one to see what it does, and below that what it is like. A dot also says which rules it can set off by getting there, like a line that it passes. The numbers that matter most are shown, and **Everything about it** has the rest. The small curve beside a number lets the number follow something else, like the speed of a dot or the distance between two of them. The sliders beside it make it a knob on the module.
* **Rules** say what happens: *When Hand is crossed by a moon, play Moons.* A rule waits for one thing, can ask for more (a value, a throw of the dice, every third time), and can do many things, now or later. What it does can change the machine itself: move a line, turn gravity round, throw a switch, grow a branch. An open rule shows what most would change and what you have changed, and **Everything about it** has the rest.
* **Sound** has the outputs. Each is **notes**, **hits** or a **level** that moves, and each has its own time: as it happens, or held until the next step of a grid, with swing. Each has its own scale, or that of the patch. **Give it an instrument** puts one in the patch and connects it.
* **Why** says what made a note: which thing, which rule and which values. What did not play is there too, with a cross: *the dice said no: 95 against 70%.* Tap a note in the strip below to go straight there, or drag the strip to go back and forth in time.
* **Machine** has the dice, what happens when a new section begins, snapshots to compare, and **Start from here**, which makes this moment the beginning. **Clear the surface** asks first, and can be undone. There is room for eight snapshots, and those that were kept by themselves go first. If you leave while you compare, your own version is kept there too.

**Several** chooses many things. **Make them one mechanism** gives them a name and lets you copy them, move them as one and keep them in the library, to put in another machine.

**Play it** lets you push and throw things with your fingers. **Write down what I do** remembers it, and plays it again each time. **Perform** hides all but the machine.

**Pause one machine.** While the song plays, **Pause** on the module, or the pause button in the lab, stops only that machine. Its dots, clocks and levels stay where they are, and the rest of the song goes on. **Go on** lets it move again from there, at the same place in the bar as it stopped, so that it is still in time. That can take up to a bar. It does not start over while it is paused, and Stop takes the pause away.

**With the rest of Phase.** Each output is a socket on the module. Notes and hits go to any instrument, and hits also strike things in a World. A level turns any knob, in sound and in pictures. A **Signal** that comes from the patch takes in a drum, notes or a level. Several machines can play in one patch. The timeline shows what they really play. Try **Slow Moons** and **Night Shift** among the patch examples.

**Keep the last** 1 to 8 bars makes a **Kept phrase** of what an output played: notes to edit, and ordinary Strudel in the code. The machine itself needs Phase, and the code says so.

**When it is heard.** The song asks for its notes a little ahead. What it has asked for stays as it was, and a change or a touch is heard from the first moment after that, a tenth to a fifth of a second later. By itself, a touch is heard at once.

**The same again.** The same machine, dice and written touches give the same notes, whether the lab is open or not and however fast the screen is. What comes from a live hand that nobody wrote down does not come back. Things move in 192 steps a bar, and what happens between two steps is placed where it happened. A machine that is never told to start over does it by itself every 256 bars.

**When it is too much.** There is room for 160 dots, 1500 events in a bar and 24 things that set each other off. Beyond that the machine is held back, a line at the top says which rule did it, and **Leave it out** turns the rule off. The rest of the song goes on.

**From the keyboard.** Tab reaches everything. With a tool chosen, Enter puts it in the middle, the arrows move what is chosen, and Shift moves it further. Every tool has a letter. R runs or pauses, `.` goes to the next event and `,` plays the last bar again. Copy and paste work between machines too. `0` puts everything in sight, `\` hides the panel, and `?` shows all the keys and gestures.

**On a small screen** the surface is on top, the tools are in a row below it, and the panel is pulled up when you tap one of its tabs. Tap the same tab again to put it away.

In the source, `motionlab/machine.ts` describes a machine, `motionlab/engine.ts` moves it, `motionlab/runtime.ts` answers Strudel, and `motionlab/MotionLab.svelte` is the screen. How it was tested is in [docs/motion-lab.md](docs/motion-lab.md#what-was-built).

### Playing the expanded instruments

Start with **Glass Circuit**. Listen to the kick against the hats, then open **Edit** on Drums and change the kick length from 7 to 16. The sequencer advances one sixteenth per step, so a seven-step row gradually changes its position against the bar. Close the panel with Escape or ×. You can keep playing as you edit.

From far off, point at a module or select it to see the button. A drag in the panel is undone as one step.

| Open Edit on | Try this |
|---|---|
| Chords | Select a numbered chord, choose its quality or build a Custom chord from intervals above its root. Set inversion, spread and duration per chord. Voice leading shifts notes by octaves towards the preceding voicing. Auto uses the scale and the Notes control. |
| Steps | Set up to 64 steps and pick a page of 16. Turn on Poly to toggle individual pitches. Draw velocity, probability, gate, ratchets, timing or slide below the grid. Timing is a percentage of one step. Slide uses the preceding step's main pitch. Rotate, Reverse and Shuffle move whole columns. **Play in** records notes from a MIDI keyboard connected under MIDI in Code, or from the keys A to L, which always stay in the scale. While the music plays a note lands on the nearest step. Standing still, it takes the marked step and moves on. |
| Drums | Pick a row, choose a registered sound or an imported recording and set its level, pan, pitch, length, rotation, mute and solo. Draw chance and ratchets per hit. The five rows each support 1–16 steps. |
| Acoustic or Sample | Choose a region or draw a 16-position slice sequence across 4, 8, 16 or 32 divisions. Adjust playback speed, pitch, attack, release, looping and reverse. Pitch changes playback speed too. Slice numbers start at zero. Imported recordings still need to be supplied on other devices. |
| Chance | Draw a probability contour over 1–8 bars. Keep sets its overall strength. Other actions repeat, lift scale degrees by an octave, soften, delay or reverse selected events. Use Octave before the instrument. |
| Wave | Choose Draw, Hold or a continuous shape. Adjust phase and set the depth separately for each destination. Zero depth gives the bottom of the destination range. |

### Patching the new modules

* **Transpose** moves scale degrees before an instrument or shifts the final pitch by semitones or octaves. Its shift can be different in each section under **Values**, which is the quickest way to a change of key. **Quantizer** sets a target scale for degrees and applies Strudel scale quantization to named notes.
* **Humanize** delays a subset of hits and varies velocity and tuning. Drums are not retuned. **Ratchet** fits repeated hits inside the source event. **Freeze** repeats each source cycle for the specified number of cycles before moving on.
* **Logic** compares the onsets of two rhythm inputs on a common grid. NOT uses only input A. Connect the result to a rhythm socket.
* **Switch** alternates between two melodies. **Morph** trades events between them using changing probabilities. Morph goes there and back by itself, or follows **blend** when it is set to move by hand, so that a Macro, a cable or a section can decide. Where both melodies have a note at the same time, one of them plays.
* **Envelope** accepts triggers on the left. Draw its curve and send it to a parameter such as cutoff. **Random Walk** makes a repeatable, seeded drift with adjustable stride and period.

Transpose, Ratchet, Humanize and Morph can be moved by cables and sections. Extended chords and plain melodies can share one instrument.

Filters use separate Strudel FX stages. Acoustic Ring multiplies the incoming gate. Stereo Place moves both copies when Twin is active. Sample Speed also multiplies the rate of bar-synced loops.

A shared melody displays the first instrument branch's scale. Arp uses the largest chord in a progression for its grid, so shorter chords can wrap voice indices. Custom and extended voicings use chromatic degrees, where a one-degree shift moves one semitone. Voice leading is a local choice between adjacent chords. The waveform playheads estimate position from event timing and playback rate.

## Arrange: say when everything plays

![Night Crossing in Arrange: four clips of three patches, with sections, a loop and a cue](docs/arrange.png)

Open a patch and press **Arrange**. A drawer opens under the canvas, with a row for everything that sounds or shows a picture. Everything plays on as before until you draw something. Drag along a row, from cycle 5 to the start of 9, and that instrument plays there and nowhere else. The others are not touched. The same view is in **Timeline** under **Arrange**, beside **Events**, which shows the notes as before.

Three examples to begin with are **Garden**, **Transit** and **Afterglow**. **Night Crossing** is a song made of them.

**Always, Clips, Off.** Each row says which. A row with clips and none left is silent, and does not come back by itself. Choose Always to have it as it was.

**Clips.** Drag one to move it and its edges to trim it. Trimming shows more or less of a pattern that runs on. **Stretch** makes the edges change how fast it plays instead. Under **Values** are exact times, transpose, rate, offset, gain, pan and fades, and any knob of the instrument can be set to something else for this clip only. **Follow song** plays the part of the pattern that belongs to that cycle, and **Restart here** begins from its first cycle. A note that is held over the edge rings out, unless the clip is told to cut it. Rules and chance give the same answer every time the same cycle of the song is played.

**Sections and loops.** Drag in the ruler to mark a range, then **Loop** goes round it and **Section** gives it a name. A section can be moved or copied with all that is in it. The song goes on, plays once or repeats, as you choose.

**Curves.** The curve sign on a row opens what can move over time: level, pan and the knobs along its cables. Press the line to give it a point. Take hold of a knob while its curve plays and your hand has it, until you press **Return**.

**Cues** strike a thing in a World once, or tell Logic Lab which state to be in. A jump over a cue does not fire it.

**A song.** **Make a song** turns the patch into one clip, and **Patch** brings in more, from your projects and the examples. Let two overlap and set a fade to cross from one to the other. Double-click a clip to work inside it. What you arrange there is for that time only, unless you choose **every time** at the top. **Make independent** gives it a patch of its own. All of them follow the tempo of the song, and **Rate** makes one go slower or faster. A song cannot hold another song.

| Key | |
|---|---|
| arrows | move what is chosen, with Shift in smaller steps |
| S | split at the mark |
| L | loop what is chosen |
| P | play from the mark |
| F | fit the song, or what is chosen |
| + and - | zoom |
| ⌘C, ⌘V, ⌘D | copy, paste at the mark, duplicate |
| ⌘A, Delete | choose all, take away |
| Enter, Escape | work inside a clip, let go |

With fingers, one edits and two move and zoom the view. Lift them in any order.

**What goes along.** A package, a project file and a Player have all of it. The code that a patch writes has the clips, fades and curves, and plays in Strudel anywhere. Pictures and cues to a World are not in the code. A clip that struck a World in Phase is only heard there.

**What it does not do yet.** A value on a curve is read when a note begins, so a note that is held keeps the level it had. Master cannot be moved by a curve. A panel reaches the patch that is open, and not the others in the song. After a jump the things in a World are where they are, and not where they would have been. A project written in code has its own strip, described under Arrange view.

## Desk: several machines on one table

**Desk** in the top row shows the portables of a patch side by side, each ready to play. It is the same patch seen from outside: what you do here is there too, and on the panel. If you leave Phase at the desk, it opens there the next time.

- **Machine** puts one on the table: press it, or drag it in. A synth that has no case yet is offered one at the bottom.
- **Move** a machine by the strip above it, and make it larger or smaller by its corner. **Line up** stands them side by side.
- **Look around:** drag the table, scroll, or pinch. **Fit** (or 0) shows all. The arrows in the strip bring one machine close, and Escape goes back. **Keep this view** remembers a place, and the number keys go there.
- **Cables:** drag from a socket to another machine. The colour says what goes through it, and the light runs the way the sound goes. A full ring is in use, and a dot in the middle goes to the mixer. The cable button in the strip shows every way in and out, also for notes, strikes and knobs. Press a socket for a list, or a cable to pull it out.
- What would go round in a circle is refused, because it would only grow louder.
- **M** and **S** mute and solo, also a machine that goes through a pedal that others use.
- **Panic** stops the song and every note.
- The keys of the computer and a MIDI keyboard play the machine you touched last.
- **⋯** opens a machine large, shows its modules in Patch, or puts it on the panel. **Desk** at the top left takes you back.

The places, sizes and views are kept in the project, and go along in a package.

## Library: everything you have kept

Press Library at the top, in any workspace. It has three places to look, with one way to search them:

| | What is there | Can it be changed |
| --- | --- | --- |
| **Mine** | Everything that lies in this browser: projects, portables, instruments, presets, samples, shaders, worlds, Logic, panels, pictures, films and models | Yes |
| **Factory** | What Phase comes with, from drum recordings to whole projects. It is there without a net, except for recordings, which say so | No. **Make a copy in Mine** and change that |
| **Exchange** | What others have made. See [Exchange](#exchange-what-others-have-made) | Not until it is in Mine |

- Find by name, maker, tag or what it does. "Reverb", "room" and "hall" find the same things. A chain with a bass in it is found under Instruments, Effects and Chains.
- Choose a kind, a tag, a maker, a folder and an order. They work together. The bookmark keeps a search, and it answers with what there is when you press it.
- The squares show everything as pictures. The library is as you left it when you come back to it, and each place remembers its own search.
- **Heard** is what you have tried lately. It is kept in this browser only, and **Forget these** empties it.

### Try, Swap, Add and Keep

| | What it does | What it changes |
| --- | --- | --- |
| **Try it** | Plays it on its own behind glass, in a frame that reaches nothing Phase keeps | Nothing |
| **Swap** | Puts it in the place of what is chosen in the patch, while you listen | Nothing until **Apply** |
| **Put it in the patch** | Adds a copy. You can drag it there as well | The patch, and Undo takes it out |
| **Keep** | Puts what is chosen in the patch in the library | The library |

**Trying.** Play a portable or an instrument with the keys, on the screen or on the computer. A recording shows its shape, and **Play it once** plays only that. An effect is heard on a small band, with and without it. Shaders and worlds move when you touch them. Logic and panels are also told in words. A strip at the bottom has **Stop** and a level of its own, for as long as something is heard.

**In time.** While the project plays, **Hear it in time with the project** lets a pattern or a chain in at the next bar, beside your tracks. With a module chosen, **Hear Sky through it** does the same with an effect. Neither writes anything, and neither starts a project that stands still.

### Swap: hear something else in its place

1. Choose a module in Patch, such as Sky in First Light, and press **Swap**. It is in the row above what is chosen, and in the Inspector. For one drum, open the drums in the Inspector and choose it under **Swap one drum**.
2. The library shows what fits. Press one. It takes over with the same notes, the same effects after it and the same place in the mixer. The arrows go to the one before and the next.
3. A sound comes in at the next beat, a pattern at the next bar. Until then you hear what was there, and you are told what is waited for. The same goes for a recording that has to be fetched.
4. **Compare** plays the original for a moment. The other one stays chosen.
5. **Apply** makes it so, in one step that Undo takes back. **Cancel**, Escape, closing the library or opening another project leaves everything as it was.

What goes into the module, out of it, turns it or plays it on a timeline goes over to the new one when that has the same thing. When it has not, you see which one it is and choose another place for it, or leave it out. **Apply** waits until you have. What does not fit at all is at the end of the list, with the reason.

If you change something else in the patch meanwhile, the change is kept and the swap follows it. If you take away the module itself, the swap ends. When you have written the code yourself, the patch does not decide it any more, and there is no Swap.

### Keep a chain

Choose several modules: hold Shift, or press **Select** in the toolbar and then each of them. You can also draw around them. Then drag them to the library, or press **Keep**.

You see which modules go along, the cables between them, and what comes from outside. For each of those you say whether its source comes along, or whether it is left as an open input with a name, such as "Bass notes". A name that is taken gives two buttons, **Update** and **Save as copy**.

When you put it in a patch you are asked what goes into each open input, and told where it goes out. Nothing that is there is moved aside: a picture waits beside the one you have. Each one you put in is on its own. Changing or deleting the one in the library leaves them as they are.

- A project has a copy of its own of what it plays. When you change or delete something in the library, the project sounds as before.
- Your own sounds, pictures, films and models are the exception, since they are large and everything shares one copy. Before one goes you see who plays it. It leaves the list, and the file stays for as long as something needs it.

Once Phase has been opened with a net it also opens without one. Sounds from the free library have to have been heard once, or come in a package that has its recordings along.

### Packages: send it to somebody

**Make a package** gives you one file, `.phase`, with everything in it: the thing itself, your own sounds and pictures, what you have said about it and how it is played. Choose several things for a collection. **Export** makes one of the whole project.

Before there is a file you see what goes along, what is missing and who made it. You say for each file that it may be handed on, or leave it out and read what goes silent. Things that others made keep their terms: what may not be handed on stops here.

**Bring in** and **Import** open one. It is only read to begin with. You see who made it, which code it has and what you have already, and can try it behind glass. Then you choose: keep both, replace yours, or leave it out. All of it comes in, or nothing. Code that somebody else wrote waits, and you are asked before it runs in your project. Portables and projects saved as JSON by an older Phase open in the same way. Their samples were never in the file, so find them in the library first and make a package.

| You want | Choose | What it does not have |
| --- | --- | --- |
| Somebody to go on with it in Phase | Phase package | Nothing is lost |
| Somebody to listen and play | Player | It cannot be taken apart |
| The music in strudel.cc | Strudel code | The room, pictures, panel, scenes and your own sounds. You are told which |

The format is described in [docs/phase-package.md](docs/phase-package.md).

### Exchange: what others have made

**Library → Exchange** is a shelf that everybody can see. The studio has one when whoever runs it has opened one; until then you can write the address of another. It needs a net. Everything else in Phase does not.

- **Look around.** Search, choose a kind, or look in **Collections**, where people have put things together. Press a thing to see who made it, on what terms, what it was made from and what it needs.
- **Try it** fetches it and plays it behind glass. Nothing of it is kept.
- **Add to my library** shows the same sheet as a package from a file, and then it is yours to open, change and play without a net.
- **Give something out:** open it in your library, press **Make a package**, say who made it and what others may do with it, and press **Publish it**. You get a link.
- **A new version:** the same way. Those who have the old one are told when they look at it, and theirs is kept unless they choose to replace it.
- **Made from somebody else's?** It says so by itself, with a link to the first one, and only on terms that go together.
- **Take it back** when you like. Copies that others have are theirs to keep.

**Who you are there.** Where the Exchange has passkeys, **Publish it** opens a page of the Exchange. You see the thing once more, choose any name, and your device makes a passkey: no password and no e-mail address. You look after what you have published on your own page there, under **Exchange → Yours → Open your page**. Make recovery codes there. If you published with a key in this browser before, it goes on working, and can be given a passkey on that page.

Where it has none, a key in your browser says that something is yours. Save a copy under **Exchange → Yours**. Nothing else in Phase ever asks who you are. [How it works, and how to open one](docs/exchange.md).

### Three machines, two musicians

All of it in one session, to try by hand:

1. In **Library**, press **Bring in** and choose a short recording of your own.
2. In **Desk**, put **Caravan**, **Glass Eel** and **Rust** on the table. Drag a cable from Glass Eel to Rust. Under **⋯ → See its modules in Patch**, give a drum of Caravan your recording, and put a **Logic Lab** between the steps and the voice of Glass Eel.
3. Under **⋯ → Open it large, or design it**, change the case and what its screen shows.
4. Put two of them on the panel, keep two scenes under **Live**, press **REC** and play. In **Takes**, save the stems, the MIDI and a film.
5. Cut a bar out under **New sound**, and give it to another drum.
6. **Save & Share → Save to library**, and **Make a package** in Library. Send the file, or publish it if there is an Exchange.
7. In another browser: bring it in, turn off the net, play it, look inside, change a step, and send the whole desk back with **Export → Phase package**.

`node ecosystem-test.mjs` does the same with two empty browsers and an Exchange of its own, except that the desk of the first one is put together beforehand. It needs a build that is served at `URL`; `node checks.mjs ecosystem-test` does both.

### Older projects, and what is not there yet

- Projects, portables and shelves from before are opened as they are. A `.portable.json` or a project file can be brought into the library in the same way as a package. A version of Phase that is older than a package says that it cannot read it, and changes nothing.
- What you keep is in this browser. Clearing its data removes it, so make a package of what matters.
- A package can be at most 300 MB, and 50 MB on an Exchange. Phase asks who made each recording before it lets it out, but it cannot know whether the answer is true.
- No public Exchange has been opened. Files work without one.
- Takes, and what was undone, are not in packages.
- Chromium and WebKit are tested by themselves. A real iPad, Safari on a real Mac, a real MIDI controller and the MIDI files in other music programs are not.

## Projects: which song, which ending, which order

Press the name of the project at the top, or Ctrl / ⌘ + K. There is one field that searches every song, **New project**, **All projects**, what you can do with the one that is open, the ones you have pinned and the last ones you had. It is as short with three hundred songs as with ten. Arrow keys go through the list, Enter opens, Escape goes back. Looking and searching open nothing. Under each name is when you worked on it, its tempo and its folder, and the tracks when two have the same name.

![The list under the name of the project](docs/song-organisation/switcher.png)

**All projects** is the library seen by somebody who wants to go on with a song. Folders, tags and stars are the same ones, so a pin here is a star there. **Library** at the top left takes you back to the library as you left it.

![The projects, with the last ones first](docs/song-organisation/projects.png)

| View | What is in it |
| --- | --- |
| **Continue** | What you have not called finished, the last one you worked on first |
| **Pinned** | The ones you keep at hand |
| **All projects**, **Unfiled** | Everything of yours, and what lies in no folder |
| **Examples** | What came with Phase and that you have not changed. Change one, and it is yours |
| **Archive** | Put away. Sets still have them |
| **Trash** | Stays until you delete it for good |

- **What is worked on.** A song moves up when its music, pictures, scenes, panel or controls change. Opening, naming, pinning, filing, previewing or turning up the volume does not count, and neither does playing its own scenes. Songs from before there were dates say so, and lie last in the order they came.
- **Say how far it has come:** Sketch, In progress, Ready or Finished. Write a note, choose a colour. These are for you, and never go along in a package. A cover does: it is the picture you see when you press **Export**.
- **Narrow it down** by status, tag, folder, tempo and whether it is a patch or code, and **Save this view** to have it again, also in the library. A song that sets its tempo in the code says **Tempo in code**, since there is no one number to compare.
- **Choose several** to file, tag, archive, back up or throw away many at once. The bar says how many, and how many of them are not in the list you see. With a mouse, songs can be dragged to a folder or a set.
- **Preview** plays a song behind glass. The one that is open is not touched. If a sound is missing, or somebody else wrote code in it, it says so.

### Albums and sets

A folder is where a song lies. A set is an order. Make one under **Albums & Sets**, add songs, and drag them by the handle or press the arrows. The same song can be in several sets, and several times in one, each time with a cue of its own. Nothing is copied, and taking a song out of a set never deletes it.

![A set with a song that comes back](docs/song-organisation/set.png)

**Open** one of them there, and the ways to the song before and the next one are beside the name at the top. Opening a song stops the music. Nothing plays until you press Play. Playing a whole set by itself is not here.

### Versions

Phase saves as you go. **Save version** makes a place to come back to in the same song, with a name and a note if you like. All of it is kept: code, patch, Arrange, scenes, pictures, labs, panel, room and controls. **Duplicate** makes a song of its own that goes its own way.

![The versions of a song](docs/song-organisation/versions.png)

Listen to a version, open it as a new project, or **Go back to it**. How the song is now is then kept as a version first, so you can go forward again. Its name, folder and sets stay, and so does what you have recorded in Takes. A version is a few kilobytes. It uses the sounds, pictures and films in your library, and those are not deleted for as long as a version needs them.

### Trash and backup

**Move to trash**, wherever you find it, can be taken back with **Undo** or from the trash. The song that was open before it waits instead, without playing. In a set its place is marked, and is itself again when the song comes back. **Delete for good** says first what goes with it: versions, places in sets, and files that nothing else plays. Files that lie in your library stay.

Everything is in this browser and nowhere else. **Back up** makes one file, `.phase-backup`, with every song, version, note, folder, set and file. **Bring in** or **Import** reads it, tells you what is in it and changes nothing until you say so. A song you have already, just the same, is not added again. One that looks different can be kept beside yours, or take its place while yours is kept as a version. All of it comes in, or none of it.

A way to have a song on several devices is being tried out, and is turned off. [What it does](docs/cloud-sync.md).

A backup is for you, with your private notes in it. To give a song to somebody, use **Export**.

## Panel: the instrument you want to play

Open a project and choose **Panel**. **Make one from this patch** lays out pads, a keyboard, an XY pad, scenes and a picture from what is there. Or begin with one knob.

* Drag a control to move it and pull its corner to size it. Shift or a drawn square chooses several, to align, group, copy or remove together. Every step can be undone. The menu beside **Perform** shows the panel at the size of another screen.
* **What is connected to what.** Every control has a tag in its corner that says what it moves, plays or shows. Press the tag, or double-click the control, to change that. An amber tag means that it is not connected, or that what it had is gone. With nothing chosen, the column on the right lists every connection on the panel.
* **Change** picks something else, the cross disconnects, and **In Patch** shows the module where it is. Search for a value by name, or press **Go to the patch and turn it there** and turn the knob that you want.
* A control can move up to twelve things. Open **Range** on a connection to set where it begins and ends, which way it goes, its curve and its glide. A line on the control shows where the value really is, whoever moved it.
* Pads and keys play an instrument in the patch with its effects, on its own track. **Perform** locks the layout, and every touch plays. Hold **Hold to edit** to change it again. **Panic** silences everything and is always there.
* **Portable** puts a whole [portable](#portables-instruments-in-a-case-of-their-own) on the panel, with its keys, knobs and steps.
* Scenes start on the next cycle. The one that waits says *next bar*. A glide moves between the scene that plays and the one before it.
* **MIDI → Learn** ties a control to a MIDI wheel. The wheel does nothing until it passes the value it is to turn, so that nothing jumps. The same now holds for wheels in the MIDI tab.
* If a module is removed, only the controls that used it are marked with an exclamation mark. Its name says what is gone. Choose something else, or undo.

A value that is on the panel is left open in the code as a slider, so moving it does not rewrite the music. Without a panel the code is exactly as before.

## Space: walk among the sounds

Choose **Space** and **Turn the room on**. Until then nothing in the sound is touched. Each track gets a place. Drag it on the plan, or use the arrow keys. The view from the side sets the height. Circles show where it is heard in full and where it has become half as strong.

* **Headphones** gives each sound a direction all the way round (HRTF). **Speakers** goes from left to right only. **As mixed** is the mix without the room, about as loud, so that you can compare.
* Sounds that share a way to the mixer move as one. **Give each its own** parts them and copies the effects they shared.
* A sound can go in a circle, along a line you draw, or hang on a thing in a World. If the thing is removed the sound stays where it was. The listener can go with the camera of a World, or stay at home whatever moves.
* The room is worked out and not measured: four first echoes and a tail that fit its size and its walls. A wall takes away strength and treble. Sound that bends round its edge is not worked out.
* 16 sounds are placed in full, and 8 on a tablet or phone. The rest go from left to right only, and the list says so.

Mute, solo, volume and the recording work as before. A Strudel export has no room in it. Player keeps it.

## Takes: play it once, keep all of it

Press **REC** and play. Press it again and the WAV is beside it, as always. The button with the list next to REC, or **Takes** at the top, opens what else is in the take: every track by itself, the notes, every movement you made, a film, and new sounds to play. A project keeps its last twelve takes. They are in this browser and in **Export → Project (.json)**. They are not in a package, a link or a Player, because a take also remembers how the piece was when it was played.

What was played is saved with the project. The sound and the film are large, so they stay only until the page is closed. Save the ones you want.

**Stems.** Untick **Every track by itself too** before you record if you only want the mix. Otherwise every track has a file, and all of them begin with the same sample and are equally long.

* **As they were heard** has reverb, delay, ducking and volume in the file of the track they belong to, also when tracks share an orbit. When Space is on, each file has the track where it stood, and the echoes that all of them share are in **Room**. If something is heard that belongs to no track, it is in **Everything else**. Lay all of them on zero and they are the master again. The archive has the master and a note about this in it.
* **Before effects** is the instrument alone, without reverb, delay, ducking, mixer or room. These do not add up to the master.
* At most 24 tracks have files of their own.

**Movements.** Below the take is a timeline in bars, with minutes under them: the sound, the scenes, the notes of every track, and one line for each thing that moved. Notes by hand have the colour of the theme. It writes down controls on Panel, Portables, MIDI and macros, walking in Space, mute and solo, tempo, scenes and glides.

* Press the name of a line to open it. Drag a point to move it, press between two for a new one, and press **Delete** to take one away. With the keyboard, left and right choose a point, up and down turn it, Alt with left and right moves it and Enter adds one. Undo and redo are above.
* **Replay** goes back to where the take began and moves everything again, in time with the music. A control that you touch stays where you put it until its line moves again. **Put back** brings back what was there before. A control that is gone is named, and the rest goes on.
* **Replay and record** makes a new take of that, for instance after bending a line, or to film something you played without the picture. What happens by chance in a World or by a live rule can come out another way.

**MIDI.** The notes that were heard, and not only the written pattern: how hard, how long, by whom, and every change of tempo. One bar in Phase is four beats. Drums are on channel 10, by the usual keys. **Compare with a file** reads a MIDI file and says what differs from the take. A note between two keys is moved to the nearest one, and it says how many there were. Glides in pitch are not written.

**New sound.** Drag over the sound in the timeline to mark a piece, or write where it begins and ends in bars or seconds. Take it from the master or from any tracks, up to a minute. Let a part of it go round while a key is held, find its key, and **Play it in Patch**: it is a Sound Lab instrument that you can turn into anything, and it is among your own sounds. **Listen** goes straight to the speakers. It is never in a recording, and it is silent while you record.

**Film.** Tick **The picture too**, or press **Film** above the picture. The page says plainly what this browser can make:

* **MP4** by the browser itself, or put together here from its encoders when it has no recorder.
* **WebM**, which plays in browsers and not in every other program.
* **Pictures and WAV** in an archive, 24 a second, when there is nothing else. A film program or ffmpeg puts them together, and the archive says how.

If the browser gives up in the middle, or there is no more room, what was filmed until then is kept, the sound and the log of the take too, and the next film is made another way.

In the source, `takes/capture.ts` is the recorder, `scribe.ts` writes the log, `log.ts` cleans what is stored, `replay.ts` plays it, and `stems.ts`, `midi.ts`, `resample.ts` and `mp4.ts` make the files. Whoever wants to hear of every new sound adds a function to `onKeep` in `resample.ts`. `production-test.mjs` holds all of it: `node production-test.mjs maths` needs no browser.

## Player: let others play it

Choose **Export → Player (.zip)**. You see the piece as others will meet it, on a phone, a tablet and a desktop. Nothing is sent anywhere: you get a folder to put on GitHub Pages, Cloudflare Pages or any other web server, also in a folder deep down in a site. Its README.txt says how. When you have an address, the dialog writes the line that puts it in another page.

Everything that leaves the browser is named first. Your own sounds, pictures, films and models need a yes to whether they may be handed on. A file that is missing says which module needs it. Leave a file out, and it says what will be silent or empty. Code written by hand, and every address found in it, is shown and has to be read. An address that code puts together while it runs cannot be found this way.

The folder holds only this piece, never your other projects or your history. Phase and Strudel are AGPL-3.0-or-later, so the licence and the complete source go along. What may be done with the *music* is yours to say, in a field of its own.

Whoever opens it can play, stop, set the volume, begin again, choose headphones or speakers, stay put, make the picture calmer or lighter, and read about it. It keeps nothing in their browser.

`npm run build` builds Player first, into `static/player-kit/`. `node stage-lab-test.mjs` tests the sums without a browser. `node panel-test.mjs [hold keep clock room out] [--webkit]` tests all three in one.

### Night Garden

The first example in Patch. Three lights on black water, a panel, a room and two hours of the night. Hold a light and drag across the garden, and glide from Dusk to Dawn.

## Hum: sing it, and a band comes in

**Hum** is beside **REC**, beside **Stop** on a telephone, and among the ways in after the first minute. Hum, sing or whistle for up to a minute and a half and press **Done**. There is room for a song of 32 bars. **Use a recording** takes a sound file instead, and **Try it with a made-up voice** needs neither.

Every note is there on the screen as you sing it, with its name, and stays where it was sung. The large one beside them is the last that was heard, and it is paler while nobody sings. They are the same notes that the band plays afterwards. A voice that is hardly heard is followed too, and if it is very quiet Phase says so.

**Beatbox a beat** becomes the drums. “b” is a kick, “k” a snare and “ts” a hat, each on a line of its own. Begin with either, and add the other when the band plays. You can also beat between the notes while you hum: when it is clearly a beat, with both a kick and a snare in it, you get a tune and a beat out of one recording, and the strokes are taken out of the voice.

When the band plays, what it heard is drawn as it was sung, on top of the notes it took it for. Below are the bass and the drums, and above are the chords. While it plays:

| | |
| :--- | :--- |
| **The six bands** | Another band takes over at once, with the same tune |
| **Voice**: your voice, both, melody | Who has the tune: you, an instrument, or the two of you |
| **Tempo and key** | If Phase took it for half as fast, or for another key, put it right here. Your voice follows |
| **Other chords** | Four ways to harmonise the same tune |
| **Beat** | Your beat, stroke by stroke in one bar. Touch a square to put a stroke there or take it away. **Your mouth** plays it with your own sounds, **Drum machine** with a kit, and **The band’s own** puts it aside. It is heard from the first bar |
| **Song** | How it goes. **Round**: everybody comes in, and then it goes round. **Song**: intro, verse, lift, chorus, break and an end. **Slow build**: one more at a time, and then only you. Touch a part to hear it from there |
| **Sing a chorus** | A second melody for the same song. It is moved to the key of the first, and sung in every chorus |
| **Sing again**, **Add a beat** | Do one of them over, and keep the other. **Hear the song** plays it meanwhile. Wear headphones then, or the microphone hears it too |
| **Keep it** | Makes an ordinary project of it and opens it in Patch |

The voice is the whole recording with its words, stretched to fit the band. How it sounds is up to you:

| | |
| :--- | :--- |
| **In tune** | On the right notes, and in time |
| **As you sang** | Every slip and slide is left in, also when you choose another key |
| **Three of you** | You sing the harmonies as well, one on each side |
| **Mouse, Giant, Robot** | An octave up from a small throat, an octave down from a large one, or never a wrong note |

With **Melody** nobody sings. The band's own instrument plays the tune, or a music box, a flute, a toy piano, an old game or strings. If you keep it like that, the recording of the voice is thrown away. Only **Choir of you** is still made of you.

Leaving without keeping it puts back the project you came from, and the sounds are thrown away. The sounds of a kept tune are your own sounds like any others, in this browser only. They go along when the project is exported as a package.

It hears one voice at a time. A tune with chords under it, a loud room or a song through a loudspeaker will confuse it. Some Bluetooth headphones sound like a telephone for as long as their microphone is on, and the microphone of the computer or the telephone then does better.

`src/lib/hum/listen.ts` follows the pitch (YIN with several guesses for each moment, and the likeliest way through them), cuts it into notes, finds a tempo that may drift, and weighs the notes against the major and minor keys. `singer.ts` stretches and turns the voice one wave at a time (PSOLA), so that it keeps its own sound on any note. `throat.ts` makes the choir and the drums, `band.ts` writes the patch, and `ear.ts` is the microphone. `hearer` does the same while somebody sings. `formOf` in `band.ts` says who is in each part of the song, and the patch gets other notes in some of its sections for it. `hum-model-test.mjs` sings to it in numbers, too low, late and slower and slower. `hum-test.mjs` does it in a browser.

## Flip: cut it up and make something else

**Flip** is beside **Hum**. Choose a file, drop one on the studio, or record up to a minute and a half. It can be a song, a voice memo or a door that shuts. The first seven minutes are used.

Above is the whole recording, with the loop that Phase chose in a window. Drag the window, or move it a beat at a time. Below is the loop in sixteen pieces, each in a colour of its own.

| | |
| :--- | :--- |
| **1, 2 or 4 bars** | How long the loop is. Short loops give short pieces |
| **×2 and ÷2** | If the beat was heard as half as fast, or twice |
| **Shuffled, Stutter, Backwards, Hook, Holes** | Ways to put it together. Press the same one again for another throw |
| **Play it in** | What you play on the pieces lands where the music is. The keys **1** to **4**, **Q** to **R**, **A** to **F** and **Z** to **V** are the pieces |
| **The steps** | Choose a piece and how it is played, then press or draw where it should be. Press it again for a rest |
| **Tempo** | It is a record, so faster is higher |
| **Keep it** | Makes an ordinary project of it and opens it in Patch |

A recording without a beat is taken for even bars. Only the loop is kept, as one of your own sounds. What other people have recorded belongs to them, so ask before you publish it.

In Patch the loop is played by **Chop**, which can be added by hand as well. Drag a step up or down to choose its piece, tap it for a rest, and open **Edit** to play pieces backwards or in rolls. Pieces that follow on in the recording are played in one go, so an untouched loop has no cuts in it.

`src/lib/flip/find.ts` finds what stands out in the sound, how often it comes back, and the likeliest way through all the beats. It then cuts the bars so that every beat is equally long. `flips.ts` puts the pieces in order and `song.ts` writes the patch. `flip-model-test.mjs` checks them on recordings with a known tempo, and `flip-test.mjs` does the rest in a browser.

## Dub: sing over the song

**Dub** is beside **Flip**. It opens on the song you have open, as long as it is a patch, and what you sing or play is recorded on top of it.

1. Put on headphones. Without them the microphone hears the song as well. Turn **Headphones** off if you have none, and the browser takes the song out of the recording as well as it can.
2. Press **Measure the delay** once and hold the headphones against the microphone. Phase plays six clicks and hears how late they come back, and moves every take by that much. Do it again with other headphones. Those without a cable are much later.
3. Press the numbers at the top to choose where to begin, and then **Record**, or **R**. There is one bar with four clicks before it begins. If the song plays already, it begins at once.

When the song has gone as far as **length** says, it begins again with a new take, so you can try the same eight bars until it is right.

**The best of every take.** All takes lie under each other, and **What is heard** is at the top. Sweep over a take to hear that one there, and double-click for all of it. Pull the lines at the top to move where one gives way to the next. Nothing is thrown away by this, and everything can be undone.

| | |
| :--- | :--- |
| **Shift** | Moves one take earlier or later by thousandths of a second |
| **Sings** | In tune with the key of the patch, three of you, a mouse, a giant or a robot. The recording is kept, so you can go back |
| **Sounds** | Close, twice, radio, room, church or echo, for the whole voice |
| **Words** | The text, beside the takes while you sing |
| **Another voice** | A second Dub with takes of its own, for a harmony, a guitar or a friend |

If the song gets another tempo, Dub says so, and **Let them follow** makes the takes as long as they have to be without moving their pitch. A sound file dropped here becomes a take that begins where the red line is.

A take can be a little over four minutes, and there is room for 24 in each Dub. They are your own sounds and stay in this browser. They go along in a package. In the patch a Dub is a module like any other, so the voice can go through a Space or a Filter.

`src/lib/dub/dub.ts` is the data, where a recording lies in the song, and the code: pieces of a bar at the most, which fade into each other, so that the voice is heard wherever the song is begun. `booth.ts` counts in and measures the delay, and `worker.ts` tunes and stretches beside the page. `dub-model-test.mjs` and `dub-test.mjs` test it. The second one has a microphone that hears the song itself, and checks that the take lies where the song was.

## Play together

**Play together** in the header opens a room round the song that you have open. Others point their camera at the square, or open the link and write the six letters, and take something to play on their telephones. All of it is heard from your computer.

There is something for everybody: the drums, every instrument with notes in the key of the song, the pads of a Sampler, the sound, the mixer and the picture. With **Your voice** you hold a button, sing or say something, and play it on fifteen pads.

**They can also write.** Whoever takes the bass sees the bassline that plays, and changes it with a thumb. It lands in the module in Patch where it has always been, and is heard through the same instrument, the same effects and the same channel the next time round. Then the telephone can be put down, and it goes on playing. A telephone has up to four views:

* **Play** is keys and pads, and nothing of it is written down. **Record on top** and **Record instead** write it into the song, and say so for as long as they are on. All of one recording is undone with one press.
* **Sequence** is what the part plays. In a melody, tap for a note, drag it up or sideways, and pull its end to make it longer. Drums and samplers have a row for each sound, with ghosts, chance and ratchets. Chords, arpeggios and circles have their own. Turn the telephone on its side, and the notes are to the left with everything else beside them.
* **Sound** is what can be turned. **Two at once** is a field for two of them. The wave beside a knob draws a curve that goes round, or writes down how you turn it. Faders and effects can follow a curve as well, and say so on your screen until you take it away. Under **Effects**, hold a throw to send the sound into the echo, and let go to have it back.
* Beside **Hold** in **Play** and under **Effects** are lengths from 1/2 to 1/32. Keep a finger on one, and that much of the sound goes round until you let go. In the picture, hold something that can be struck and it is struck on every beat.
* **Panel** is the front of a Portable as it was drawn, with its knobs, keys, pages and steps.

Below are the sections of the song, with the letter that each of them plays. Press one to work in it. **Only here**, **Every Chorus** and **Wherever A is** say how far a change reaches. Under them are four variations. **+B** copies what you look at to B, and it can be changed while nobody hears it. **Next Chorus only** plays it once, and then the chorus has its own again. **Give it to Chorus** leaves it there. In a song without sections, **Play B next time round** says how long it is until it begins. You can arrange as well: open **Sections** in the panel, choose a letter for each part in each section, or press the copy beside a section to have it once more.

**Listen here** plays a variation in the telephone and nowhere else. It is a plain instrument with the same notes in the same time, and the song is not sent to the telephone. What it cannot play it says, and offers a plain sound in its place.

**Shape** bends a phrase. **Mark steps** chooses what may change, and **Pin** holds on to what has to stay. Then make it busier or calmer, higher or lower, move it in time, change the melody or let chance in, each by itself. There are moves for a bass, for chords, for drums and for samplers, such as **Pickup**, **Half time** and **Stutter**. Nobody hears it before **Use it**, and one Undo takes all of it back.

 **Vary** changes a little, **Fill** plays something more for a bar and goes back, and **Original** is as it was before anybody wrote in it.

**Nothing is saved before you keep it.** What they write is heard and seen in Patch, and the song that is saved and exported stays what it was. In the panel, **On trial** lists the parts that are different. **Keep** makes one of them a part of the song, and **Revert** takes it back. What you have changed yourself in the meantime stays either way. What plays everywhere is kept, and what sections have of their own.

**One by one** shows every single change, with a picture of how it was and how it is, the sections where it is heard, and recordings it needs. **As it was** lets you hear the song without it, and it comes back by itself when somebody writes. Keep or take back just that one. If the page goes away first, the panel offers to put everything back the next time, with the recordings.

**You decide who does what.** One at a time writes in a part, and others can play along. Press a part under **Who may do what** to choose whether it can be played, written in, turned and recorded, to lock single knobs, to give it to somebody else or to have it yourself. **Somebody new** can come right in, wait until you say yes, or stay outside.

* When several instruments play the same notes, writing in them changes all of them. The telephone says so, and asks you for a copy of its own, or for leave to write for both.
* What is made up as it goes, by Logic, Motion or code, has no notes to change. They can play along, or ask you for four bars of it to work with. What made it up stays in the patch, and Revert connects it again.
* A recording of a voice can be put on a pad, or become a rhythm of its own. **Keep** puts it among your own sounds.
* A telephone that goes away lets go of what it holds. What it wrote plays on, and the part is kept for it for a minute.
* **What they press lands on** the next sixteenth while the song plays, so it is in time although it comes over the net. Choose eighths or beats for the smallest hands, or **As they press**.
* Two can have the same thing, and the first of them turns and writes. The other one sees it move.
* The cross beside a name shows somebody out. **Close the room** ends it for everybody.
* If you load the page anew, press **Play together** again and it is the same room.

Those who take a part are sent its notes, its knobs and its panel, and nothing else of the song. [How it works, and how to put up a server](docs/together.md).

### Shared World: one world, and everybody has a role in it

Open **Gravity Garden** in Patch and press **Play together**. Under **Shared World**, open the stage, and let others point their camera at it. One of them tilts what everything falls towards, another draws walls and strings, and others plant, send waves, launch whales and change the air. What moves through the rings is what you hear. Nobody has to come for it to be fun: the large world is an instrument, and your first touch on it starts the music.

* **Play** is where it opens. Choose at the bottom what your finger does, and draw, plant, launch or send a wave right on the world. The pin on a tool puts it beside the world for your other hand. **Stage** is only the world, for a wall. **Conduct** has a few large controls for the whole performance, such as gravity and tempo, and they come home again. Nothing stops when you change. [Play from the stage](docs/play-from-the-stage.md).
* Under **Room**, **Freeze** stops it and says what rang, where and because of whom. **Keep four bars** makes notes of what was just heard, and they lie in the patch where you can change them. **Keep what they made** makes the lines and plants a part of the machine. **Begin again** takes away what people have made, and nothing of yours.
* Each role can be paused and muted, and each person can be given another one. **By itself** is a role that plays alone until somebody takes it.
* **It is an ordinary patch.** A **Player** is a role, and **Open Role** is where you decide what is on the telephone, how it looks, and what several of them become together. Cable what comes out of it to whatever you like: a filter, the gravity of a World, a knob in a shader, or **People** on a Motion Lab, where they can draw and launch. A **Gathering** is what they only can do together, such as a chord that opens when two hold still.
* **One more telephone** in Role Lab lets you try what several do, by yourself. **Follow an event** shows a touch from the finger to the note.
* **Two Tilts**, **Fingertips** and **Drawn Gates** are small ones to take apart. **Constellations** is another whole world, made of the same parts.

[What everything is, one built from nothing in two minutes, and what it costs](docs/shared-world.md).

## Glide

Scenes in **Live** can be glided between as well as launched. Choose a scene at the free end and drag the handle toward it. Let go anywhere and the music stays there, for as long as you like. At the far end the scene has taken over, and the end you left keeps what you came from, so you can go back. **Glide** makes the journey by itself over the number of cycles you choose. The handle can be mapped to a MIDI controller as *Glide between scenes*.

If the two scenes have the same code apart from the values in `slider()`, the knobs, volumes and effects themselves travel, and only one piece plays. If the code differs, both play in time with each other, one gives way to the other, and knobs with the same name and range meet on the way. Tempo and master volume are left alone. `src/lib/glide.ts` holds the arithmetic.

## First minute

A new visitor meets the logo and one instruction. One press starts the patch First Light and Rhizome in fullscreen, and after a while three ways in are offered. It is shown once per browser. **Play the first minute again** is under the keyboard symbol. Existing projects are never replaced.

**Show me how** is there too, with three short ways in: **Play** puts machines on a desk and records them, **Build** makes a patch out of modules, and **Share** makes a package of something of yours. Each one points at the next thing to press and waits until you have done it. Play and Build are done in a project of their own.

When something does not work: [docs/help.md](docs/help.md).

### What keeps your projects

They are saved in this browser with every change. What could not be read is never written over. A project that is damaged is taken from the copy of last time. When there is no room it is said, and tried again. Two windows never write over each other: one saves, and the other says that it does not. `recovery-test.mjs` does all of that on purpose. **Save a copy of everything** at the end of the library makes one file, and **Bring in** takes it back.

## Tablet

On an iPad, choose Share → Add to Home Screen to open Phase without the browser around it. Buttons are larger under a finger, a value you drag is shown above it, and sound returns when you come back from another app. `first-test.mjs` covers the first minute, gliding and a tablet-sized touch screen in both browser engines. That is not the same as an iPad, where sound interruptions and the feel of the gestures still have to be tried by hand.

## Look

The interface is set in [Spline Sans and Spline Sans Mono](https://github.com/SorkinType/SplineSans), served with the app under the SIL Open Font License. Words use the first, code and numbers the second. The Terminal series uses the second for everything.

A theme sets four colours and an accent. Every other grey is mixed from them at the top of `src/style.css`, so use those names and not fixed colours. The logo in `src/lib/Logo.svelte` is one circle cut in two, half a phase apart. It is the same in every theme and takes only the accent. `static/favicon.svg` repeats its shape.
