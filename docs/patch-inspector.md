# Patch + Inspector — implementation handoff

A musician should be able to follow a sound from its source to the mixer, see why a control is moving, and change the connection while the music plays. The same interaction should explain why a snare makes a shape grow. Make these tasks easy to discover with a finger on a landscape iPad.

Implement the full brief in Phase Studio. You own the visual design, interaction details and wording. Preserve the character of Phase, the individual module faces and all themes. Keep the canvas usable in a small workspace. Provide detail on demand.

## Start with the existing product

Review main including Portable Studio 2.0. In a fresh profile, try the two journeys below before editing. Record where a first-time user has to guess. Check existing behavior on touch as well as desktop.

Patch already offers Add and Ready to play, socket hints, cable selection and Insert, Tidy, Values with section editing, and dedicated cable controls. Reuse these paths. Keep one authoritative graph and one editing history. Look in src/lib/patch at Patch.svelte, Palette.svelte, Detail.svelte, Wire.svelte, Readout.svelte, graph.ts, modules.ts, signals.ts and compile.ts. Check the interactions shared with Portable Studio, Arrange, Panel and the Labs before changing them.

### Journey A — Why does the filter keep moving?

Open First Light. Follow Sky through Filter and Space. Select the moving filter parameter. Identify its source by name, see the stored setting and what is currently being applied, and follow the connection upstream. Temporarily bypass the influence, hear the difference, restore it, and return to the same parameter. Insert a compatible effect along the audio path during playback. Undo once to restore the previous route.

### Journey B — Make only the snare move a shape

Start with a drum pattern containing kick and snare. Connect the drum source to a shape's size using the supported audio-reactive route. Select just the snare, reduce its effect, and lengthen the decay. While it plays, verify which strikes reach the shape. Navigate away, select size again and edit the same connection without rewiring. Repeat from the cable itself. Confirm that kick hits alone do not animate size.

## 1. Make connections easy to discover

- Open Add from a visible action, a socket or a cable dropped on empty canvas. Support tap socket → choose compatible module or destination without dragging. Preserve direct socket-to-socket wiring.
- Show a short, contextual list of compatible choices, the relevant input/output names and a plain-language explanation of what will happen. Let the user search all modules, including common aliases such as cutoff, LPF and frequency where appropriate. Explain invalid matches and suggest a valid next step.
- Keep the intended endpoint and canvas position when opening the chooser. If several sockets match, make the choice explicit. Show replacements before committing. Cancel, Escape and interrupted touch must leave existing wiring intact.
- Make Insert apparent on cable selection. Support dropping a compatible module on a cable with a clear preview. Check both ends, respect graph rules and preserve existing mappings where meaningful. Explain ambiguity or loss before applying. One Undo must restore the exact previous graph and layout.
- Make rhythm, notes, movement, sound and pictures distinguishable through labels or symbols as well as colour. Highlight compatible targets and trace the selected path. Keep unrelated branches legible and avoid animating the entire canvas.

## 2. Give every selection a coherent Inspector

Make the Inspector discoverable from a module, parameter, socket or cable. Keep direct manipulation on the module face. Provide an obvious way to inspect a value without changing or resetting it. Allow pinning, closing and returning to the previous selection. Preserve pan and zoom when travelling between endpoints.

| Selection | Questions the Inspector should answer |
| --- | --- |
| Module | What does this do? What comes in and goes out? Which controls can I edit? Where do I open its deeper editor? |
| Parameter | What does this affect? What value did I set? What is driving it now? What will changing it do? |
| Socket | What can I connect? What is already connected? Where does it lead? |
| Cable | Which source and destination? What passes through? How can I change, bypass, insert or disconnect it? |

For a parameter, show the full name, short musical or visual explanation, units, range and reset where meaningful. Distinguish the base value, section automation, modulation and effective value. Show active, overridden and inactive sources using actual engine precedence. For example, when a cable takes over from section automation, explain why editing the section has no audible effect and offer a way to inspect the cable. Respect existing lock semantics. Link applicable Panel, Portable and Logic controls back to their owners.

Offer exact entry, fine adjustments and reset for numeric controls. Preserve suitable editors for choices, sequences and other non-numeric values. Make it clear whether an edit affects one section, an entire curve or a mapping. Never silently flatten automation. Keep selection synchronized between the canvas, Inspector and existing editors.

For cables, expose the existing source filters and mapping controls where supported. Include range, inversion, response, attack and release when applicable. Allow temporary bypass and restore without losing settings. Make removal reversible. Where a signal is event-based, show events. Where a current value is available, show the measured value with a compact recent history. Clearly indicate idle, missing or unavailable data. Use the actual scheduler and engine signals. Never fabricate meter activity or imply an exact measurement from an estimate.

## 3. Make large patches manageable

- Extend Tidy with selection-only and whole-patch scope. Preserve intentional positions through layout pinning. Preview the scope and make the operation undoable. Moving modules must leave sound and routing unchanged.
- Add lightweight named groups, colour accents and editable comments. Move a group together, temporarily collapse it, keep external connections traceable and ungroup without losing its contents. Keep visual grouping distinct from creating an instrument or Portable.
- Provide a hideable minimap with viewport indicator, tap to navigate, fit selection and a quick return to the previous view. Add search by module name, type or parameter. Reveal results inside collapsed groups.
- Preserve layout metadata across reload, project export and import. Support older projects. Verify copying, duplicating, deleting and undoing groups with internal and external wires. Keep generated Strudel unchanged for purely visual edits.

## 4. Protect performance and touch interactions

- Keep Inspector controls reachable at 1024 × 768 and 1180 × 820 landscape, including with the software keyboard open. Avoid document overflow, clipped menus and obscured targets. Provide touch alternatives for hover, modifiers, precision drag and shortcuts. Support keyboard navigation, visible focus, accessible names and reduced motion.
- Maintain canvas position on finger release, pointer cancellation and transitions between pinch, pan, cable dragging and parameter editing. A second finger must never commit a stray edit. Keep existing double-tap reset and multi-selection usable.
- Subscribe only to needed live data, bound history and stop offscreen updates. Opening, inspecting and navigating must not restart transport, retrigger voices, dirty a project or continuously recompile the graph. Keep one undo step per completed gesture.
- Compare before and after on the same dense audio + visual patch. Report device, browser, patch size, frame times and any audio glitches with Inspector closed, open and tracing. Include a sustained playback run.

## Acceptance and delivery

Every item is required. Report any unverified behavior explicitly.

- [x] Complete both journeys with mouse and touch only, including bypass, return navigation, snare isolation and undo. Capture a short walkthrough showing how a new user discovers each action.
- [x] Test empty-space creation, multiple valid sockets, occupied targets, invalid routes, cancellation, insertion, undo and redo. Assert graph contents and effective routing.
- [x] Verify parameter readouts against actual signals during playback, pause, stop, section changes and source removal. Exercise automation with an overriding cable and confirm restoration after removal. Verify silence produces no false activity.
- [x] Verify grouping, layout pins, Tidy, search, minimap, copy/paste and round trips. Check older projects, themes and Portable Studio editing. Confirm identical generated code for layout-only changes.
- [ ] Add automated regression coverage and run relevant existing suites. Test Chromium, WebKit and physical iPad Safari. Distinguish emulation from hardware and document any remaining gaps. *Everything but the physical iPad, see below.*
- [x] Update GUIDE.md and contextual help. Deliver one reviewable PR against main with screenshots, walkthrough, performance comparison and test evidence. Keep backend, Exchange permissions and publishing settings untouched.

## What was built, and how it was tried

This is the state of the branch that carries the work, for whoever reviews it.

### Where a first-time user had to guess before

Both journeys were tried in a fresh profile, by touch at 1180 × 820, on main as it was.

**Journey A.** First Light opened at 44 %, where the values under a module are too small to be shown, so there was nothing to press. **Values** said that tone was "moved by a cable", and not by which module, what the value was right now or how to let go of it for a moment. The sheet covered the next modules. Pressing a value with choices changed it, so there was no way to ask without changing.

**Journey B.** Pressing the drums and choosing Shape connected them to **strikes** without saying so. Nothing said that size could be moved by a drum, or how. **Values** listed size as 55 % and had no way to connect anything to it. What the shape was struck by could only be seen as a cable.

### What there is now

| The brief | Where it is |
| --- | --- |
| Connections | Press a socket, or let go over nothing: what is in the patch already, then what is new, with the reason when something does not fit. A question when there are several places. What goes is said before it goes. Drop a module on a cable, or **Insert**. |
| Inspector | **Inspect**, or I. Modules, values, sockets, cables and groups, with back, pin and close. What decides a value, in the order the engine goes by. Pause and let through. |
| Large patches | Groups with a name, colour and note that fold. Tidy that shows first, for all of it or a part. Pins. Find. An overview that can be hidden, and the way back to the view before. |
| Touch | A second finger, or a call, takes back what the first had begun. Hold on a value to ask about it. |

`wiring.ts` knows what fits where, `explain.ts` what decides a value and what it is called, `layout.ts` tidies, `Inspector.svelte` shows it and `Find.svelte` finds.

![A group in First Light, with its name, note and colour in the Inspector](patch-groups.png)

### Tried

* **Chromium 160 and WebKit** (Playwright, on a Mac): every part of `patch-inspector-test.mjs`, `patch-test.mjs` and `pinch-test.mjs`. Touch there is emulated. Both journeys run with a mouse and with touch only, with pause, return, snare alone and undo.
* **Without a browser**: `inspector-model-test.mjs` runs the code that is written in Strudel itself: ranges, paused cables, an Arrange curve that waits under a cable and comes back after it, drums that are let through, and the same code for what is only layout.
* **iPad Air 11-inch in the iOS 27 simulator, Safari, landscape**: the first half of journey A by touch, up to what decides tone while it plays, and an exact number written with the keyboard on the screen. The field stays in sight above the keyboard and the page goes back to where it was.
* **Older projects** without groups or pins open as before. A package with groups and pins opens the same in another browser.

**Not tried.** A real iPad. The simulator uses the processor and the sound of the Mac, so it says nothing about speed, about sound that breaks up, or about how a real finger, two fingers at once or a call during a drag behave there. Journey B was not walked in the simulator. A screen reader has not been listened to: names, roles and the order of the keys are there and are tested.

### Speed, before and after

The same patch in both: Rose Window four times over, 53 modules, 12 sounds into the mixer, with moving pictures. Apple M1 Max, macOS 26, Chrome 160 without a window, 1180 × 820 at double density. Runs of 12 seconds, after four seconds of playing: two before, and three now, the last of them on the finished code. The three minutes were measured before the last small corrections.

| | Middle frame | 99 of 100 | Longest | Main thread busy | Sound that broke up |
| --- | --- | --- | --- | --- | --- |
| Before | 16.7 ms | 16.8 ms | 16.8 ms | 23.2 to 23.3 % | 0 |
| Now, Inspector closed | 16.7 ms | 16.8 ms | 16.8 ms | 23.2 to 23.5 % | 0 |
| Now, a module in the Inspector | 16.7 ms | 16.8 ms | 16.8 ms | 24.0 to 24.3 % | 0 |
| Now, a cable traced | 16.7 ms | 16.8 ms | 16.8 ms | 24.1 to 24.2 % | 0 |
| A cable traced for three minutes | 16.7 ms | 16.8 ms | 16.8 ms | 24.0 % | 0 |

Sound that broke up is what Chrome counts itself (`playbackStats`). Frames cannot come faster than 60 a second there, so what is left over does not show in them, and the busy share is the better measure. It is a fast computer: these numbers compare the two, and do not promise anything for a slower one.
