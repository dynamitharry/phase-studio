# Play Together 5 · Play from the stage

## Brief for the next agent

Make the host a musician from the first touch. In Gravity Garden today, the person with the largest screen can easily spend the entire session managing the room. Playing requires finding **Play it here** inside a role and operating a small simulated phone. Choosing another role closes the first.

The first experience we want is simple. Open Gravity Garden on an iPad. Draw a wall across the world. A friend flicks a particle from a phone, it hits your wall and the music responds. Keep drawing with one hand while the other sends a wave through the garden. A third player steers gravity. Everyone can tell what they contributed.

Start with [Shared World](shared-world.md) and [the original brief](play-together-4.md). Build this for every world authored in Patch, including existing saved projects. Keep the visual design original and consistent with Phase. You own the layout.

## One running world, three views

Keep **Stage · Play · Conduct** easy to find. Open in Play for a first interactive session. A single tap should switch views without restarting transport, resetting physics, losing guests or changing the room link. Keep playback and invitations within reach. Move room administration out of the main playing area.

### Play

- Let the host start alone before anyone scans a code. Show an available action, its role and a tiny gesture hint on entry. Make the first touch produce visible feedback and a musical consequence in the demo. Explain when playback is stopped or a control has no connection.
- Make the large world itself the touch surface. In Gravity Garden expose drawing, planting, launching and sending waves where the finger lands. Preview direction, force or growth before release where useful. Show what happened and who did it through brief marks, shapes and colour.
- Let the host combine roles. One approach is a primary tool on the world plus pinned controls reachable with the other hand. A held tool can temporarily change what the next touch does. Show which hand controls what. Let people save and recall their own combinations locally.
- Support map, pad, tilt, two-finger gestures, sliders and buttons from Role Lab. Provide touch alternatives for motion sensors and mouse or keyboard access on desktop. Keep the existing phone preview available for authors.
- Respect role capacity, pauses, permissions and cooldowns. Show when a role is full and offer another. Never displace a guest, silently claim all seats or let one person satisfy a rule that requires two distinct people. Release unused seats explicitly and reliably.

### Stage

A clean, full-screen view for an audience or projector. Let the host show names, explanations or a join code independently. Make it easy to recover controls by touch. Avoid accidental performance input while presenting. Keep the world moving and phones playing throughout.

### Conduct

Give the host a small set of expressive controls for the whole performance. In Gravity Garden demonstrate gravity, intensity, tempo, musical density and how the world develops over time. Give each a meaningful visual response, a safe range and a way home. Describe what each changes in plain language.

Let authors choose suitable targets, names, ranges and defaults in Patch. Show only controls that work in the current world. Explain how host gestures combine with guest input and automation. Demonstrate a guest steering gravity while the host varies its strength. Let go smoothly without erasing the guest's contribution. Keep live changes temporary unless explicitly saved. Distinguish returning controls to their starting values from clearing the world.

## Interaction and reliability

- Use the existing role definitions, world simulation and musical clock. Inspect Stage.svelte, Surface.svelte, pretend.svelte.ts, crowd.ts and worlds.ts under src/lib/shared. Treat the demo as an example of authoring. A renamed or entirely new role must work without matching any demo names.
- Track each touch from contact to release. Two fingers intended for one gesture must not trigger two independent actions. Test staggered release, pointer cancellation, lost focus, rotation, mode changes and fullscreen exit. No stuck notes, jumps, page scroll or accidental zoom. Keep the 16:9 mapping exact and ignore touches in the margins.
- Preserve undo, capture, Keep four bars, Keep what they made, automatic play and reconnect. Include local actions in the same feedback and recording paths as guest actions. No duplicate events, new account requirement or additional relay dependency.
- Keep audio and the editor responsive under sustained input. Measure on a busy world with several guests. Document any degradation and how input is bounded.

## Done only when all three views work together

1. A first-time host can make music without a phone, tutorial or opening role settings. Show the journey from Together to the first sound.
2. Reproduce the opening scene with a host and two phones. Show concurrent host roles, release fingers in both orders and verify the actual musical events and shared world state.
3. Switch through all three views mid-performance. Verify continuous playback, unchanged guest connections, accurate touch positions and safe control reset.
4. Repeat with Constellations and a new Patch world using custom roles and Conduct mappings. Reopen a saved project and verify previous projects still play.
5. Exercise a full role, a paused guest, disconnect and rejoin, undo and capture. Add regression coverage alongside shared-world-test.mjs and shared-room-test.mjs. Run type checks, production build and relevant browser tests. Check the Workers asset limit.
6. Deliver a short walkthrough, controls reference and test results. Include landscape iPad Safari with real multitouch, phone guests and desktop Chromium. Identify any physical-device checks still outstanding. Keep demo recordings out of the deployed source archive.

Submit one reviewable Studio PR against main. Document any protocol or migration needs before changing the relay. Keep Exchange, signup settings and production configuration untouched.
