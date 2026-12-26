# World Lab 3 — Living Systems

## Handoff for the next Phase Studio agent

Let a musician play a world, hear the world play back through Patch, then keep the best few bars as editable Strudel. The creative benchmark is a physical instrument whose behaviour you can discover by moving an object, changing a cable or playing a beat.

This is a proposal for discussion. The six areas below are in suggested priority order. Start by proving the first complete musical workflow. The examples describe what a musician should experience and leave the visual design and implementation open.

## Starting point

At main commit d5b3537, World Lab 2 already has liquid metal, threads, solid letters with individual bodies, multiple camera shots, light projected through shapes and sounds on impact. Try **Title Sequence**, **Liquid Chrome** and **Long Exposure**. Read GUIDE.md and docs/world-lab.md before extending existing tools.

Follow one landing from src/lib/world/bodies.ts through engine.ts to the land callback in src/lib/patch/Patch.svelte. Today src/lib/world/chimes.ts voices these hits directly through Web Audio to the master. The sounds can follow the project key and land on the next sixteenth. They are absent from ordinary Strudel export. Preserve the existing sound of saved projects and let users choose whether they hear the built-in chime, the routed instrument or both.

## 1. Let World send music back into Patch

**First playable example — Gravity Keys.** Drop balls through a field of pegs. Connect the kick to Shockwave so it changes the trajectories. Route landings from the balls to a sampler, map impact strength to velocity and horizontal position to pan. Move one peg and hear the rhythm change. Capture four cycles, stop the simulation and keep playing the captured pattern. Change the instrument and edit the rhythm without reopening World.

Keep the picture output. Let the user expose named outputs for individual objects, groups or the whole world. Make it obvious which object fired, where the event went and which values are continuous.

| World output | Example destination | Desired behaviour |
| --- | --- | --- |
| Collision or landing | Drum, sampler or rhythm input | One trigger per qualifying impact |
| Impact strength | Velocity or filter cutoff | Harder hits sound brighter or louder |
| Height | Scale degrees into Synth | Sample height on a trigger, with a selectable range |
| Rotation or horizontal position | Pan | Smooth motion with adjustable depth |
| Distance to a chosen object | Reverb or delay amount | Map near and far, with optional inversion |

Offer thresholds, cooldown, range and smoothing where useful. Keep stable output IDs through renaming, duplication and save/reload. A silent object should still be able to emit a musical event. Start with the landing data the engine actually exposes. Check which contacts and object identities are available before promising arbitrary collision pairs.

**Timing and feedback.** Use the audio clock and Strudel cycle position. Offer immediate and quantized playback, with a clear policy for events that arrive after the scheduler has looked ahead. Consume each impact once, independently of how many previews render or how often a pattern is queried. Keep the simulation running when its musical outputs are in use even if the picture is hidden. Test pause, seek, tab suspension and tempo changes.

A compelling second experiment is a landing that triggers a note which sends a weaker impulse back into the world. Make feedback deliberate, delayed and bounded. Give the performer a way to stop it immediately. Preserve ordinary graph cycle checks. Prove one-way output before opening a feedback path.

**Capture to Strudel.** Let the user arm a source, choose a length and record from a cycle boundary. Keep original event times and offer quantization as an editable choice. Preserve rests, simultaneous impacts, pitch and velocity. Audition the take, retry, or turn it into an independent Patch pattern. Make the live versus recorded source explicit to avoid doubling. Export the take as ordinary Strudel that plays without World, with any external sample requirements explained. A live simulation cannot be reconstructed from a static pattern alone.

## 2. Organic simulations

**Living Mycelium.** Place a moving attractor in the scene. Branches grow towards it, a note starts a new tip and the snare releases spores. Show extension at the tips, irregular thickness, branching, ageing and decay. Keep the camera steady so the viewer can follow the growth. Save the seed and make reset predictable.

Other directions include reaction-diffusion patterns spreading across a mesh, slime mould agents following shared trails, coral growth, dividing and merging cells, and ferrofluid spikes aligned with a magnetic field. Give each simulation a distinctive interaction. Expose useful events such as branch birth or cell division to the musical outputs from section 1.

## 3. Material Lab

Let musicians shape a material on the object while it plays. Preview it under a movable light. Expose separate controls for roughness, emission, colour, transparency, surface displacement and other meaningful properties. A bass line could change the surface while a snare briefly reveals a luminous rim.

Explore iridescent oil films, translucent wax or skin, holographic colour shifts, frosted glass, brushed metal, Fresnel edges and woven fabric. Reuse Shader Lab for procedural surfaces. Distinguish an animated colour texture from a shader that genuinely changes surface normals, depth or lighting. Offer inexpensive approximations on tablets and label their limitations.

## 4. Director

Build on Shot and Next shot. Let performers arrange camera cuts, glides, world changes, lighting and physics on a timeline aligned to Strudel cycles and existing song sections. Include keyframes, hold and easing, live recording of knob moves, looping and undo. Keep the editing camera separate from the performance camera.

**Example cue sheet.** Start wide in near darkness. At cycle 5 move close as gravity falls away. At cycle 9 release a burst of dust and begin an orbit. At cycle 13 bring back gravity, turn the lights white and transition to the next scene. Let the musician move the whole sequence with its section. Define how automation combines with live cables and what scrubbing does to accumulated physics.

## 5. Instancing and modifiers

Extend Copies into an editable chain. Start with a sphere, scatter copies over a sculpture, displace them with noise, scale them by audio, rotate them by position and finish with chrome. Let users reorder, bypass and preview each operation. Make per-instance variation reproducible with a seed.

Aim for thousands of visual instances where measurements permit. Separate visual density from the number of simulated rigid bodies. A dense sculpture should not silently allocate thousands of colliders.

## 6. Physics interacting with physics

Explore anchored ropes and chains, cloth draped over moving objects, breakable joints with impact thresholds, attraction and repulsion between bodies, liquid displaced by moving shapes, spring connections and force fields attached to a moving body.

At the reviewed revision, Passage walls provide visual occlusion without physical collisions, and dust and springs interact with the first 16 solids. Make these limits visible. Start with one clear interaction, such as a moving sphere deforming a membrane and triggering a note. Verify contact and rebound from two camera angles before increasing budgets.

## What to validate and show

- Demonstrate Gravity Keys from an empty patch through a recorded take. Compare the captured event list against official Strudel pattern queries over the same cycles. Check the exported pattern independently with the simulation disabled.
- Verify that a second preview, a hidden tab or a slow frame cannot duplicate notes. Check a dense collision burst, repeated transport starts, muted sources, two independent worlds and an emergency stop.
- Preserve old projects, undo, cable destinations and local assets. Document what survives project export, music-only export and reload.
- Keep audio and editing responsive. Bound simulation catch-up and event rates. Reduce visual cost before dropping musical events. Measure frame times and audio continuity on desktop and landscape iPad. Report physical Safari testing separately from desktop WebKit.
- Extend world-test.mjs and relevant Patch tests. Run the existing check and production build. Share editable examples, screenshots, measurement conditions and remaining limitations.

For the first review, bring back a working musical loop and a captured take. That will tell us more about the next design decisions than six disconnected demonstrations.
