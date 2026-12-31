# Motion Lab — build your own sequencer

Implementation handoff for Phase Studio

**The user invents the sequencing mechanism.** Give musicians a blank surface where they can draw, set things moving, decide what counts as an event and turn those events into music. Make experimentation possible by touch alone, without writing code. The geometry and rules the musician edits must actually determine what they hear.

The decisive test is what someone can invent after they have exhausted every example. A menu of simulations with adjustable parameters fails this brief, however beautiful the simulations are.

## First minute

Open Motion Lab from Patch. Choose **Blank**, draw a crooked loop with a finger, place a moving dot and draw a line across its path. Tap the line and choose “Play a note when crossed”. Offer an immediate, clearly labelled audition voice. Move the line while listening. The timing should change with the drawing. Add another dot travelling backwards. Map height at the crossing to pitch. Do this without a tutorial, keyboard, code editor or prior knowledge of Patch.

Let the musician see where the next event will happen, pause, step through a crossing and replay the result. Keep the canvas central. You own the visual design. Aim for the precision of a scientific instrument, fine luminous paths, legible direction, restrained trails and tactile handles. Make a performance view worthy of projection. Every cue should help explain the machine.

## The construction kit

Expose these capabilities as freely composable parts. Choose the simplest vocabulary and interaction model that works. A single canvas must support different kinds of motion, several clocks, shared rules and cross-connections at once.

| Part | What the musician can invent |
| --- | --- |
| Bodies and emitters | Place one object or emit a population. Set direction, velocity, mass, lifetime and tags. Spawn, split, merge, recycle and remove objects through rules. |
| Paths and joints | Draw and reshape open or closed curves, join branches, reverse, wrap, bounce and switch tracks. Attach objects to anchors, springs and pendulums. Release them into free motion and capture them again. |
| Fields and boundaries | Paint local gravity, attraction, repulsion, flow and drag. Make a stroke a wall, a sensor or both. Move a field with another object. |
| Zones and sensors | Detect entry, exit, crossing direction, collision, proximity, dwell, turning points and thresholds. Filter by object or tag. Define retrigger behavior and avoid repeated firing at rest. |
| Cells and growth | Define neighbourhoods, birth and survival rules, branching conditions, growth and pruning. Let particles write cells and cells change paths or fields. |
| Clocks | Combine transport divisions, ratios, phase offsets and event-driven stepping. Start, stop, reset or reverse local motion independently of global playback. |
| Rules and memory | Combine events, conditions, probability, counters, stored values, delays and actions. Share state across parts. Expose reset scope and execution order. |
| Readers and outputs | Read position, speed, angle, distance, density, age, direction and remembered values. Turn them into notes, chords, rests, gates, duration, velocity, triggers and continuous controls. |

### The most important freedom

Any compatible event can drive multiple actions. Actions can change the machine itself. A collision can play a drum, flip gravity and open a railway switch. A note from Patch can plant a seed. Every fourth branch can change the scale used by a different reader. Let users choose the source, target and action independently.

- Provide a visual event → conditions → actions editor. Start with one natural-language rule. Reveal compound conditions, state, arithmetic, ranges, seeded chance and delayed actions as needed. Allow multiple rules per object, group or machine.
- Make compatible targets discoverable from either end. Allow static and live values for parameters, explain units and invalid links, and let users tap a connection to edit it. Support curves, inversion, clamping, smoothing and sample-on-event.
- Allow users to select a mechanism, expose named inputs, outputs and macro controls, save it as a reusable part, then combine independent instances in another machine. Allow reopening and editing its internal construction. Preserve internal relationships when copying or transforming a selection.
- Make exploration reversible. Duplicate, mute, solo, bypass, undo, redo, snapshot and compare variations. Distinguish resetting moving objects, resetting rule memory and clearing the design. Protect work from accidental clearing. Keep a reproducible starting state and an explicit way to capture the current state as a new start.
- Show a short event history. Tap a note to highlight the body, sensor, rule, sampled values and output that produced it. Explain missed events too, including a failed condition, a muted output or a waiting quantizer. Borrow the clarity of Logic Lab's explanation of a decision.

## Six editable studies

Ship all six as ordinary machine documents using the same parts, editor, save format and runtime available on Blank. No hidden per-demo behavior. Every part can be inspected, removed, rewired or copied to another machine. Include a short “try changing this” prompt for each.

1. **Orbit** — bodies cross a moving radial gate. Change the field and hear the rhythm move.
2. **Pinball** — draw bumpers and assign different instruments to impacts. Use impact speed for velocity.
3. **Railway** — send pulses through a branching track. Let a probability rule and an incoming drum compete for a switch.
4. **Organism** — grow a branching structure with memory. Sonify growth and prune it live.
5. **Pendulum** — couple unequal pendulums. Read directional crossings and changing phase relationships.
6. **Cellular** — paint cells, change their local rules and read successive generations as chords or percussion.

These studies are teaching material. The editor must remain fully functional if all six documents are removed.

## Musical contract

- Keep timing, harmony and repeatability independent. Allow free event timing on one output and quantized timing on another, with independent subdivisions, swing, scale, root and register. Support chromatic output. Specify how simultaneous triggers, rests, note lengths and overlapping gates behave.
- Use Phase's existing Strudel integration, transport and audio clock. Keep musical decisions independent of display refresh, camera zoom and whether the Lab is open. Handle crossings between frames. Painting a trail must never schedule a note.
- Respect Strudel lookahead. Repeated, overlapping or out-of-order pattern queries must not advance shared state twice or emit duplicate hits. Separate prediction from committed history. Document latency and the earliest audible boundary for live gestures. Keep the timeline and playhead consistent with the events actually scheduled.
- Given the same seed, initial state, transport changes and recorded inputs, deterministic playback must reproduce event times and values within documented tolerances. Provide seed lock, reroll and input recording for repeatable experiments. Explain when live inputs prevent exact replay.
- Define pause, resume, stop, seek, loop, tempo changes and Arrange section transitions. Handle note-offs when objects disappear, mappings change or a machine is muted. Keep transport running through edits. Provide an immediate panic action.

## Make it part of Phase

Review current main, including src/lib/engine.ts, timeline.ts, motion.ts, patch/graph.ts, patch/compile.ts, patch/signals.ts, patch/logic, world, portable and stock under src/lib. Check the existing visual particle code for reuse and keep existing visualizations compatible. Coordinate with any pending Library work.

- **Patch and Inspector** — expose named inputs and outputs on the closed module. Route actual strikes, notes and control signals in both directions. Allow multiple machines. Show live values, signal provenance and broken references. Make a generated rhythm playable through an existing instrument.
- **World Lab and shaders** — route motion events to effects such as a shockwave and continuous values to shader parameters. Make exposed sockets discoverable in Patch. Keep composition running with visuals disabled.
- **Timeline and Arrange** — show real generated events. Let sections enable, reset or vary a machine. Capture a passage into an editable pattern and compare playback against the source. Export compatible captured material as standard Strudel. Clearly identify behavior that needs Phase.
- **Portable Studio, Library and Exchange** — expose playable macros, save whole machines and reusable parts locally, reopen and remix them, and package a working Portable for another browser. Preserve seed, rules, mappings, assets and credits. Validate imported data and bound its execution. Respect existing preview isolation and publication gates. No live publication, signup or backend changes.

## Make experiments safe to run

Support pointer, pencil and touch. Provide tap alternatives to precision dragging and modifiers. Keep pinch and pan distinct from drawing. Releasing fingers at different times must never add a point or jump the camera. Include keyboard navigation, accessible labels, reduced motion and legible contrast across themes. Test 1024 × 768 and 1180 × 820 landscape.

Bound spawning, recursion, feedback, queued events, polyphony and history. Show which rule hit a limit and let the user repair it. Contain runaway machines without freezing the editor, losing a draft or stopping unrelated audio. Reduce rendering cost before compromising musical timing. Measure dense scenes with the Lab open, closed and alongside active visuals. Release resources on close or project change.

## Proof of completion

All items are required. Deliver one reviewable PR against main. Include before-and-after evidence where applicable, short recordings, tests, performance results, updated GUIDE.md and an honest list of any unmet checks.

- [ ] **Blank test.** Complete the first-minute journey with touch alone. Record time to first sound. Rebuild a study from Blank using only public editor tools.
- [ ] **Spiral test.** Draw a spiral, add five bodies at different rates, map X to pitch, Y to filter, speed to velocity, collisions to kick and pair distance to reverb. Change the spiral shape from a rule every eighth cycle. Verify that reshaping it changes the sound.
- [ ] **Crossbreeding test.** Copy a Railway switch and a Cellular neighbourhood into a blank machine. Let cell births reroute pulses and returning pulses write cells. Save the mechanism as a part and run two independent copies with different clocks.
- [ ] **Invention test.** After the editor is complete, have a tester invent a seventh mechanism unrelated to the six studies or the two tests above. Begin on Blank. Document its rules, show its construction and share the resulting file. No source changes, private flags or extra primitives for that mechanism. If it requires a workaround, extend the general tools and repeat.
- [ ] **Timing test.** Compare event logs for repeated seeds and recorded inputs across refresh rates, hidden views, overlapping queries, transport changes and section boundaries. Verify free and quantized outputs together, actual audio, matching timeline events and clean note release.
- [ ] **Round trip.** Save, reload, duplicate, undo and reopen offline. Test Patch → Motion → instrument and Motion → World/shader. Import a packaged Portable into a clean profile and play its macros. Check older projects still open.
- [ ] **Stress and usability.** Test runaway feedback, dense drawing, a slow device, repeated opening and closing, cancellation and draft recovery. Report Chromium, WebKit and physical iPad Safari separately. Clearly mark untested hardware.

The strongest evidence is a musician showing a machine the implementer never anticipated and explaining exactly why it makes that sound.

---

# What was built

[How to use it is in the guide](../GUIDE.md#motion-lab-build-your-own-sequencer). There was no Motion Lab before, so there is no picture from before.

![The first minute, with one finger](motion-lab/first-minute.gif)

## The seventh mechanism: rain and bamboo

Drops fall on a line of bamboo and fill it. When it is full it knocks and is emptied, and the rain gets quicker each time, until it leaks. It was built from Blank with a finger and the menus, after the editor was finished, and nothing in the source knows about it. These are its rules, as the lab says them:

- When Drip ticks, and the dice say yes, 70 times in a hundred, send out from Rain.
- When Bamboo is crossed by a dot, add 1 to Water, and play Drops, pitch by Water.
- When Water passes 9 on the way up, strike Knock, and set Water to 0 after 0.13 bars, and multiply the time between the ticks of Drip by 0.8, and add 1 to Leak.
- When Leak passes 3 on the way up, set the time between the ticks of Drip to 0.25, and set Leak to 0.

[The file](motion-lab/rain-and-bamboo.phase) can be brought in under **Library**. `node motionlab-ui-test.mjs invention` builds it again.

![Rain and bamboo, with the reason for each note](motion-lab/invention.gif)

It was invented by the same hands that made the editor. The brief asks for a tester who did not, and that is still to be done.

## The checks

| | Chromium | WebKit | iPad Safari, on the device |
| --- | --- | --- | --- |
| Blank: first sound, by touch | 3.8 to 4.6 s | 3.2 to 3.3 s | Not tried |
| Blank: Orbit built again with the public tools | Yes | Yes | Not tried |
| Spiral, five dots, another shape every eighth bar | Yes | Yes | Not tried |
| Crossbreeding, two copies with clocks of their own | Yes | Yes | Not tried |
| A seventh mechanism | Yes | Yes | Not tried |
| Free and on the grid at once, in the sound that comes out | 16 hits, 4.2 ms from the log at most | Not measured | Not tried |
| Plays with the song, kept as notes, silent after Stop | Yes | Yes | Not tried |
| Saved, closed, opened, copied, undone to nothing and back | Yes | Yes | Not tried |
| Machine in a package, into a browser that never saw it | Yes | Yes | Not tried |
| Portable with a macro, opened again without a net | Yes | Yes, but with a net | Not tried |
| Rules that never end, 12 times open and closed | Yes | Yes | Not tried |
| Two fingers move and never draw, a stroke taken away | Yes | Cannot be played from a test | Not tried |
| Only the keyboard, less movement | Yes | Yes | Not tried |
| Handles, points, copies between machines, Undo in the message, back in time | Yes | Yes | Not tried |
| A dot whose place is the note, by hand and in a machine that plays | Yes | Yes | Not tried |
| Upright at 390 and 768 wide, everything within reach | Yes | Yes | Not tried |
| On its side at 844 by 390 and 667 by 375, everything within reach | Yes | Yes | Not tried |
| Held arrows undone in one step, a comparison left halfway, a ninth snapshot, one Esc too many | Yes | Yes | Not tried |
| Words against their background in three themes, 4.5 or more | Yes | Not run | Not tried |

The first-sound times are those of a script that knows where to press. A person takes longer.

`motionlab-test.mjs` has the rest, without a browser: every kind of part, seeds, written touches, questions that overlap or come in the wrong order, slices of any size, changes and touches while it plays, sections, limits, broken files, notes kept against notes played, and packages.

## What it costs

One bar worked out, on a Mac with an M1 Max while other tests ran beside it: Organism 0.7 ms, Cellular 0.9, Orbit 1.2, Railway 1.8, Pendulum 2.3 and Pinball 4.1. A bar is 2 to 4 seconds long. With the lab open on Pinball, 95 of 100 pictures came within 17 ms in Chromium and 18 in WebKit. A machine out of hand is held under 400 ms a bar, and gives up its turn so that the page answers.

## What is not there

- No physical iPad has been tried, and no pencil. No slow device has been measured.
- Nobody but the makers has invented a mechanism with it.
- The six studies were not played side by side with heavy pictures to find where it begins to drop notes.
- A closed group with a machine in it shows one socket for the machine, also when the machine has several outputs.
- **Cue** in the timeline cannot call a rule. A **Signal** from a drum, or a section that starts the machine over, can.
- To the Exchange a machine goes as a pattern with one module in it, since the service does not know the word machine. It becomes a machine again when it arrives.
