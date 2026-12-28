# Portable Studio 2.0 — implementation handoff

A musician who has never opened Patch should be able to create a synth, make it sound different and play it within one minute. An experienced maker should be able to turn an existing signal chain into a reusable instrument without rebuilding it.

Build and test the complete experience in Phase Studio. All sections below are in scope. Use your judgment on visual design and layout. Keep the existing Phase character, English UI, themes and the personality of each instrument. Give the instrument most of the space.

## Start with the problem

Reproduce this in First Light before changing anything. Open Patch → Portables with nothing selected. The shelf offers examples and tells you to choose an instrument. Select Sky alone and make a Portable. Add a knob in Design. The adjacent Filter is absent from the target list. Repeat with Sky and Filter selected together. The target now exists, but searching for “cut” returns nothing because the filter calls it “tone”. Touch users also have to discover the dashed selection icon.

Use this exact journey as a regression test. Preserve what already works, including the designer, factory instruments, individual copies, instrument internals and shelf.

## 1. Give creation a front door

Keep **+ Create Portable** visible in Portables with an empty selection and an empty shelf. Offer the same action from a Patch selection. Open one creation flow with three starting points.

- **From a template** — Synth, Drum machine, Effect, Groovebox. Each has a playable front panel, meaningful controls and a short audition. Give the effect a removable test source. Show what each does before asking for a name.
- **From Patch** — use the selection or let the user pick a source by name and sound. No prior multi-selection required.
- **Blank** — open Build with a clear first action. Explain what is missing as the instrument takes shape.

Allow a factory instrument to be opened as an editable copy. Make renaming optional. Cancelling creation leaves the original project untouched.

## 2. Show what goes into the case

For Sky, show the connected path through Filter and Space in signal order. Offer **Select signal chain** and **Selected only**. Show checkboxes, module names, types and a live audition of the proposed result. Separate audio, modulation and external dependencies visually.

Suggest dedicated downstream effects. Stop at shared routing and the master mixer. Explain any shared effects, branches, external modulators and unsupported connections. Offer valid choices such as copying a dependency or exposing an input. Never silently take another track's modules or discard a connection. Show what creating the instrument will change in Patch before committing. One Undo must restore the original graph and routing.

Let the maker return to Build and add a missed module later while keeping layout, assignments and settings. If a target disappears, identify every affected control and offer repair or undo.

## 3. One instrument, four views

Keep the name, audition controls, save state, undo/redo and **Save & Share** in consistent locations. Preserve the active page, selection, transport phase and sound across view changes. Avoid duplicate voices, retriggers and stuck notes.

| View | What the musician does |
| --- | --- |
| Build | Edit the internal Patch, inspect signal paths, add modules and resolve external inputs. |
| Design | Place, resize, align, group and style panel parts. Retain existing displays, pages, sockets, keys, pads, sequencers and materials. |
| Connect | See the panel and available targets together. Select either end to trace, create, adjust or remove connections. |
| Play | Use the finished instrument with editing handles hidden. Return to the same editing context in one action. |

Generate a useful initial panel from the instrument. Prefer musical controls with sensible names, ranges and current values. Let the maker preview, cancel and undo regeneration without losing custom work. Preserve access to legacy Knobs, Look inside, panel integration and file actions through clear equivalents.

## 4. Make a connection feel obvious

Support all three paths to the same editable mapping.

1. Drag a parameter onto empty panel space to create a suitable control, or onto an existing control to assign it. Offer tap source → tap destination for touch.
2. Select a control, tap **Learn**, then touch or move the intended parameter in Build. Show listening state and Cancel. Ignore playback, automation and unrelated gestures. Confirm the result and provide undo.
3. Search by module, parameter or familiar alias. For the appropriate filter, “cut”, “cutoff”, “frequency”, “LPF” and “tone” must find the relevant destination. Show module identity, current value, units and existing modulation. Empty results should help the user include a missing module.

Show a line between the selected endpoints. Tap it to edit. Highlight both ends during interaction. A control can drive multiple targets, each with its own minimum, maximum, inversion and response curve. Preview actual values while turning the knob. Explain conflicts with existing assignments and modulation before replacing anything. Preserve mappings across renames, reordering, duplication, undo, reload and file round trips. Clearly flag unassigned controls.

## 5. Finish with confidence

**Test standalone** must run a fresh instance using only the packaged instrument and declared inputs. Detect missing samples, broken mappings, unintended project dependencies and missing output. Give actionable links back to the affected parts. Allow intentional external inputs and explain how to audition them. Keep audition sources out of exports.

**Save & Share** groups save to local library, update existing, save as new, export file and Exchange. Explain which copy will change, what stays local and that existing copies in other patches stay independent. Keep draft recovery separate from explicit library updates. Preserve attribution, licensing, existing import formats and Exchange compatibility. Respect existing publishing and signup gates. Keep public publishing closed and make no backend or access changes.

## 6. Touch and accessibility

Complete every core action on landscape iPad without a keyboard, hover, right-click or precision dragging. Use touch-sized targets and visible alternatives to shortcuts. Handle pinch, scroll, drag, pointer cancellation and the software keyboard without jumping or page overflow. Keep the active control visible. Support keyboard navigation, focus indication, descriptive labels and cues beyond colour. Keep audio responsive while editing complex panels.

## Acceptance and delivery

- [ ] Time a fresh user journey from Create Portable to playing an edited synth in under 60 seconds. Record the steps and elapsed time. Check all templates, Blank and editing a factory copy.
  `portable-studio-test/minute`: Create Portable, Synth, Create, play a key, Build, turn the filter down, Play, play it again. Eight steps, 2.8 seconds for a script, and the second key is measurably darker. The same part opens every other template, Blank and a copy of Kettle, and hears each of them. Open: no person has been timed. A script knows where to press.
- [x] Complete the First Light journey above using touch only. Include Filter, exclude Space, connect cutoff and hear the difference. Repeat by adding Filter after creation. Check cancellation, undo and a shared effect feeding two tracks.
  `portable-studio-test/chain`, `later`, `paired`, by touch: the filter goes along, Space stays outside, "cut" finds tone, and the sound gets darker and brighter with the knob. The filter can be taken in afterwards with the panel as it was. Cancel changes nothing, one Undo brings the patch back, and an effect that two tracks share is never taken from the other one. `portable-model-test/shared` does the same on the graph.
- [x] Exercise all three assignment paths, two targets with opposing ranges, curve editing, deletion and repair. Verify the actual parameter values and audio response.
  `portable-studio-test/joined` (drag, tap and tap, search), `learn`, `mend`: two values that go against each other, each in its own range, a curve that is heard halfway, disconnect, and a module that goes and is replaced. The values are read from the patch and the level from what goes to the speakers.
- [x] Switch all views during playback. Verify continuity and no stuck voices. Recover a draft after reload. Save, update and duplicate without modifying unrelated copies.
  `portable-studio-test/views`, `held`, `draft`, `library`: the song goes on, a key held by the pin sounds once through every view until Silence ends it, a draft is there after a reload, and update and save as new leave the other copies alone.
- [x] Export, import into a clean browser profile and play independently. Check a missing asset, an intentional effect input, a legacy Portable and a multi-page groovebox. Verify closed Exchange stays closed.
  `portable-studio-test/sent`, `pedal`, `portable-test`, `portable-design-test`: out as a file, into a clean profile and played, a recording that is missing is named, an effect has its way in on purpose, one from before still opens, and a groovebox has its pages. With Exchange closed there is nothing to press that sends anything. `ecosystem-test` goes the whole way against a local Exchange.
- [x] Run existing Portable, designer, library and package checks plus new browser regressions. Test desktop Chromium, WebKit and landscape iPad Safari. Distinguish real hardware from emulation and flag any unverified checks.
  Every test in Chromium: 195 passed, one more on its second try. The same in WebKit: 174 passed, three more on their second try. Those four compare films or the level of a room on a Panel, and not portables. After the last two changes of style everything about portables, the library and packages ran again: 48 of 50 passed at once, and `portable-test/cold` and `library-test/journey`, which wait for sound, passed three times of three by themselves. Landscape Safari on an iPad Air 11-inch with iOS 27 was a simulator, driven by touch, and Test standalone heard the instrument there.
- [x] Update GUIDE.md and contextual help. Deliver one reviewable PR with before/after screenshots, a short end-to-end demo, test results and outstanding limitations. Report incomplete items explicitly. The handoff is complete only when every required flow works.
  GUIDE.md under Portables, help.md under "A knob on my portable does nothing", ![the journey](portable-studio.gif). Before and after are in the pull request. What is not done is under Open below.

### Open

- No real iPad. Landscape Safari was tried by touch in the simulator: create from Sky, leave Space out, search with the software keyboard, connect by tap and by drag, Build, Design, Play, Test standalone and a reload. Pinch, two fingers at once and how fast the sound answers a finger need a real one.
- No person has been timed on the first minute.
- WebKit was run through Playwright. Safari on a Mac was not opened.
- Undo of the very first visit to Design, while the pin holds a key, lets that key go. Going forward it is kept.
- Test standalone hears the instrument by itself with a phrase or a test sound. It cannot tell whether a part from outside, such as a chord sequence, was meant to come along. It says so and offers a socket.

Start by reading src/lib/portable/PortableView.svelte, Tray.svelte, Designer.svelte, portable.ts and shelf.ts, the selection and encase flow in src/lib/patch/Patch.svelte, portable-test.mjs and portable-design-test.mjs. Extend the existing model and tests wherever possible.
