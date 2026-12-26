# Space Lab — Walk through the mix

Phase Studio handoff · 3 of 3 · Connects [Performance Lab](performance-lab.md) and [Phase Player](phase-player.md)

Imagine three instruments suspended in a dark garden. Standing near a bell reveals its attack. Turn around and hear it behind you. Walk back and hear the ensemble come together. A musician should be able to position a sound by ear with the screen closed after setup.

## First playable room

- Start with a top-down stage, draggable sound sources and a listener with a clear facing direction. Add height, a side view and an optional perspective preview. Let each source play solo while placing it.
- Inspect actual Strudel routing first. Show which tracks or buses can be isolated. Where voices share a bus, offer to move the bus or separate the routing explicitly. Keep an unplaced track centred and preserve mute, solo, master analysis and headroom.
- Offer headphone binaural rendering, a stereo fallback and a level-matched bypass. Expose distance falloff, near radius, spread and direction. Draw the audible range and show the actual relative level. Prevent a gain spike at zero distance.
- Save positions and paths. Move sources with beat-synchronised automation or external controls. Let the listener follow a World Lab camera or move independently. Make attaching a source to a moving object reversible. If it disappears, retain the last stable position and flag the broken link.

## Give the room character

Add early reflections and a shared reverb with controls for room size, decay and absorption. Let the author hear the same phrase in a tiled hall and a curtained room. Introduce walls that soften and attenuate an obstructed source, with a visible path explaining the change. Label approximations clearly. Add optional Doppler for passing objects, with bounded pitch shift and a switch to preserve musical tuning.

Keep motion smooth if graphics frames drop. Budget expensive spatial voices and reflections on iPad. Reduce visual detail first and disclose any audio fallback. Keep ordinary projects unchanged until the author enables spatial routing.

## Shared demo · Night Garden

Attach bell, bass and dust to the three floating objects. Map Walk to listener position with a visible home point. Keep Dusk intimate and dry, then glide toward Dawn as the objects spread and reflections grow. Offer a stationary listening mode. Package a headphone version through Player with a usable stereo fallback.

## Listening tests

1. Move one source left to right, then turn the listener 180 degrees. Verify the perceived sides reverse. Check near, far, overhead and coincident positions for discontinuities.
2. Compare dry, spatial and bypass signals for doubled audio, clipping or lost mute and solo. Stop while a source moves and verify a clean restart.
3. Reload the project, detach an object and reopen the exported experience on a clean device. Report routing limits and measured voice counts on desktop and iPad. Explain which spatial settings require Phase when exporting standard Strudel.
