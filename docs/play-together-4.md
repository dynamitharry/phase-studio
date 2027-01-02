# Play Together 4 · Shared World

## Handoff for the next Phase Studio agent

Let a musician compose both the music and the way people play it together.
A group of people with phones should be able to walk up to a projection,
understand what their hands do, and discover something they can only play
together. The world itself is the instrument.

Start from current main with Play Together v3 (#88). Read docs/together.md,
docs/play-together-3.md, docs/world-lab-3.md, docs/motion-lab.md and
docs/portable-studio-2.md. Inspect the shipped features before adding new
ones. Preserve ordinary rooms, existing songs, trial edits and owner controls.

## The first minute · Gravity Garden

Open Play Together → Shared World. The host chooses Gravity Garden and shows
a QR code on the projector. A few luminous bodies drift across a dark field.
A faint ring lights up exactly where a body crosses a tone gate. The sound
comes from the host. A phone joins without an account or installation.

1. The first player takes Gravity. A small dot on the phone shows neutral.
   Tilting right sends the bodies towards the right edge. A soft trail shows
   the path they actually took. A thumb pad works equally well.
2. A second player takes Architect and draws a spiral on a miniature map.
   The stroke appears under their finger and catches the drifting bodies.
   The rhythm changes as the bodies travel around the spiral.
3. A third player takes Pulse. One tap sends a visible shockwave through the
   spiral. Bodies scatter through pitched gates. Their crossing order makes
   an arpeggio. Repeat the tap after changing gravity and hear the difference.
4. The host freezes the scene, inspects the last crossings and keeps four
   bars as editable notes. The group resets the world and plays again.

A wave must actually move bodies. A crossing must actually generate the note.
Show cause and effect clearly enough that a newcomer can predict the next
sound. Leave room for silence. Avoid camera shake, automatic zoom and rotation.

## Six roles in the example

| Role | Phone surface | Shared consequence |
| --- | --- | --- |
| Gravity | Calibrated tilt or XY pad | Steer a field, bias direction and speed |
| Architect | Map, stroke, undo | Draw paths, walls and tunnels that reroute bodies |
| Gardener | Tap to plant, hold to grow | Branches become new tone gates with a distinct voice |
| Pulse | One tactile circle and a strength control | Emit a shockwave from a chosen point |
| Atmosphere | Two-finger field | Change timbre, space, light and fog together |
| Life | Choose a body and flick to launch | Give it velocity, lifetime and a musical identity |

Make this enjoyable with one phone. The host can simulate missing players,
combine roles or leave them idle. No fixed player count or required order.
Support several players sharing a role when its creator allows it.

## The essential deliverable · a creator tool in Patch

Gravity Garden must be an ordinary editable project. A creator starting
from an empty Patch must be able to build a different multiplayer instrument
without writing code. Use the existing Labs, cables, parameters and Portable
editor. Give each control a small live representation of what it does.
The following are capabilities, not prescribed class or module names.

| Capability | What the creator can work with |
| --- | --- |
| Player | Role, colour, seat, assignment and shared or individual control |
| Gesture | Touch position, velocity, hold, pinch, simultaneous fingers and release |
| Motion | Calibrated orientation, acceleration, smoothing, dead zone and recenter |
| Draw | Points, strokes and closed shapes mapped into a chosen world plane |
| Spawn | Object template, position, impulse, lifetime, budget and removal |
| Ownership | Who may touch, move, erase or share an object and what survives departure |
| Collective | Mean, sum, strongest input, distance, agreement, quorum and empty-group behaviour |
| Presence | Join, leave, reconnect, active count and role availability |

Expose continuous values, discrete events and geometry where appropriate.
Let creators map ranges, clamp values, smooth jitter, choose musical scales,
set thresholds, quantise events or keep them free. Make the current value,
units and receiving target visible. A creator should be able to trace a
single event from phone to collision to note and back to the phone.

### Three wiring tests

- Average two players' tilt into gravity in World Lab. One disconnects.
  Gravity settles smoothly towards the remaining input. With nobody left
  the creator's neutral field returns.
- Connect the distance between two different players' touch points to a
  Sound Lab filter. Logic Lab opens a chord only when both hold still.
  Route the same event to Shader Lab and to a light on each phone.
- Draw a path in Motion Lab, send crossing velocity to note strength and
  map gate height to pitch. Change the mapping live without restarting.
  Test a portrait phone against a landscape stage, including letterboxing.

## Design the phones as part of the instrument

Use Portable surfaces for the role designer. Let creators lay out controls,
labels, states and pages, bind inputs, and drive feedback from the world.
A role can be a single glowing button, a field of stars or an evolving map.
The phone can change when a seed grows, a gate opens or another player joins.
Allow role preview and several simulated phones on the host before opening
a room. Include a useful default surface for every exposed input.

On the phone, show one short invitation to act, immediate local feedback and
a distinct acknowledgement of what happened in the world. Make roles legible
without colour alone. Support touch-only play, reduced motion and left-handed
use. Request sensor permission only after a deliberate action. Handle refusal,
screen rotation, backgrounding and reconnect without leaving a stuck gesture.

## Stage, music and host control

- Give the projection its own clean view. Hide the QR code after entry if
  requested. Keep the editor usable on the host. Show player contributions
  through small signatures in the scene. Offer an optional teaching overlay.
- The host runs the simulation, sound and final graphics. Route events into
  real Strudel instruments through Patch. Use the audio scheduler for musical
  boundaries. A slow render frame must not change tempo or double-trigger notes.
- Let the host assign, reclaim, pause and mute roles, cap density and volume,
  clear one player's objects, freeze, reset to seed, undo and stop immediately.
  Support collision cooldowns, voice limits and bounded feedback loops.
- Separate a temporary performance from the saved instrument. Offer explicit
  Keep or Revert for persistent world edits. Reuse existing capture paths
  for editable notes and automation. Let the host inspect a take before saving.
  Do not require deterministic physics replay to recover a musical performance.
- Save and reopen the world, mappings and phone surfaces together. Export an
  offline project someone else can host. Exclude room codes, device identities,
  credentials and raw sensor history. Document future Exchange packaging.
  Public publishing and account changes are outside this work.

## Further worlds to explore

Build one more playable example from the same tools to prove their range.
Keep the other ideas as starting points for creators.

- **Mycelium.** Players grow separate colonies. Contact between two networks
  makes their voices harmonise. Branch density changes the rhythm.
- **Orbital.** Each player steers a planet. Orbits set pulse, distance shapes
  harmony and eclipses trigger shared accents.
- **Tides.** Fingers disturb a shared fluid surface. Waves excite resonators
  along the shore. Let two opposing waves interfere.
- **Evolution.** Musical organisms inherit, trade and mutate rhythmic or
  melodic traits when they meet. Let players protect a favourite trait.
- **Constellations.** Each player controls a star. Closing a triangle creates
  a chord. Stretching the shape changes its voicing. This is a good test of
  collective control without relying on collisions.

Consider classroom ensembles, museum installations, workshops and live shows.
For unattended use, offer a reset after inactivity and fresh roles for the
next group. Large audience experiments can follow measured room capacity.

## Constraints and evidence

Keep the existing Play Together transport where possible. Negotiate features
with older clients. Send bounded control updates and compact role feedback.
Coalesce continuous movement, preserve discrete events and discard stale
commands. Avoid streaming audio, video or every object's state to each phone.
Validate permissions, ranges and limits on the host. Keep room statistics
limited to existing membership counts. No new telemetry, accounts or tracking.

Measure input-to-feedback and input-to-sound latency separately. Report
network traffic, host frame time, audio glitches and editor responsiveness
against v3 with one player, three players and a full supported room. Test
slow devices, packet delays, simultaneous drawing, role changes, reconnection
and repeated resets. Reduce visual detail before sacrificing audio or input.

## Definition of done

- Demonstrate the full Gravity Garden story with three independent clients.
  Demonstrate all six roles, including sensor denial and touch fallback.
- Rebuild one wiring test from an empty Patch on camera. Change its phone
  layout and destination live. Show the second example using the same tools.
- Prove save, reload, offline export and editable four-bar capture. Verify
  that Revert restores the original and a disconnected phone loses control.
- Run automated regression tests for existing rooms, authority, event timing,
  capture, permissions and performance. Include Chromium and WebKit. Identify
  actual hardware and network tests separately from simulated clients.
- Deliver a short film with original sound showing the stage and phones,
  a two-minute walkthrough, updated GUIDE.md and docs/together.md, measured
  results and one reviewable PR against main. Document any necessary Worker
  rollout separately. Do not deploy production as part of this handoff.

Mark missing evidence and unfinished behaviour explicitly. A polished demo
alone is a milestone. Completion requires that a musician can author, save,
share and perform a different world with the same controls.
