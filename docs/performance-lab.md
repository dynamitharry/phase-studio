# Performance Lab — Build the instrument you want to play

Phase Studio handoff · 1 of 3 · Next [Phase Player](phase-player.md) and [Space Lab](space-lab.md)

A musician finishes a patch, puts the iPad on a stand and builds a surface they can play with both hands. The same project could become a groovebox, a single expressive ribbon or a control desk for a live audiovisual set. Give the author control over what the audience sees.

## First session

Open **Answering Machine**. Choose an exposed Sound Lab knob and place it on an empty panel. Add an XY pad. Map horizontal movement to tone and vertical movement to a World Lab light and delay level. Reverse the light mapping. Add two Live scenes, a glide handle and a small picture monitor. Lock the layout. Play a chord with one hand while steering colour and sound with the other.

## Build in this order

1. **Design and perform.** Place, resize, align, group, label, colour and duplicate controls. Support undo and a preview at the target screen size. In performance mode every touch plays. Keep unlock deliberate and panic immediately reachable.
2. **Make connections readable.** Start with knobs, faders, XY pads, momentary and latching buttons. Pick a target by touching it in Phase or searching by name. Give every destination its own range, direction, curve and smoothing. Show actual values, including changes made by automation or MIDI. Make missing destinations easy to repair after a patch edit.
3. **Play the set.** Add a velocity-sensitive pad grid where supported, a keyboard with octave controls, scene launch and scene glide. Reuse Live timing and glide behaviour. Distinguish queued and active scenes. Support MIDI learn with pickup so a physical fader cannot cause a sudden jump.
4. **Give it a face.** Offer live scopes, meters, visualizations and World camera views. Let a pad reveal its gesture trail and a macro show the different ranges it moves. Keep visuals responsive to real state. Later, allow advanced authors to script custom controls with a clear compatibility boundary for Player.

## Shared demo · Night Garden

Build a landscape panel with three luminous pads for bell, bass and dust, a large XY field called **Walk**, a **Dusk → Dawn** scene glide and a view of three floating objects. Start with Walk controlling tone and light. Save the surface with the project. Player should be able to present it unchanged. Space Lab will later let Walk move the listener.

## Ready when

- Two fingers can hold separate pads while a third moves Walk on iPad Safari. Releasing in any order, leaving the screen or losing focus never leaves a note held or moves the layout.
- Stop, reload and reopen preserve labels, mappings and layout. Renaming a target keeps its connection. Deleting it flags only affected controls.
- A scene change stays on the Strudel clock under visual load. Turning off monitors leaves the music unchanged. Verify desktop Chromium and Safari alongside iPad and report any untested paths.

## What the first version has

Pads, keys, knobs, faders, XY, buttons, scenes, glide, monitors and text on a grid of 24 by 16. Moving, sizing, aligning, grouping, copying and undoing. Preview at other sizes, and an upright layout for phones that nobody has to make. A lock with a deliberate unlock, and Panic. Targets by touch or by name, each with range, direction, curve and glide. Marks for the real value. MIDI learning with pickup, and a MIDI keyboard on a pad or keyboard control. Broken targets named one by one.

## Left for later

Controls written as code. A monitor for each kind of analysis. Pressure and tilt from pens and MPE. MIDI out to light up pads.

## Limits

Notes by hand play now, and are not moved to the grid. Nothing records them yet. Several fingers have been tested with real touch events in Chromium, and with imitated ones in WebKit. **Not tested on a physical iPad, with hardware MIDI or for delay between finger and sound.**
